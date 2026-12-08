import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { LIMITS, TOKEN_RE, clientIp, sniffImage } from "@/lib/public-review";

// POST /api/r/:token  (multipart/form-data)
// Orden deliberado: rate limit -> forma del token -> campos -> estado del enlace -> archivos -> RPC atómica.
const json = (body: Record<string, unknown>, status: number, headers?: HeadersInit) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

const txt = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function POST(req: NextRequest, ctx: RouteContext<"/api/r/[token]">) {
  const { token } = await ctx.params;
  const db = createServiceClient();

  // 1) Rate limit por IP (cuenta TODOS los intentos, válidos o no).
  const ip = clientIp(req.headers);
  const { data: rl, error: rlErr } = await db.rpc("check_rate_limit", {
    p_bucket: "submit_testimonial", p_key: ip, p_limit: LIMITS.rateLimit, p_window: LIMITS.rateWindow,
  });
  if (rlErr || !rl?.[0]) return json({ error: "server_error", message: "No se pudo procesar tu solicitud." }, 500);
  if (!rl[0].allowed) {
    const wait = rl[0].retry_after_seconds as number;
    return json(
      { error: "rate_limited", message: `Demasiados envíos. Inténtalo de nuevo en ${Math.ceil(wait / 60)} min.`, retry_after: wait },
      429, { "Retry-After": String(wait) },
    );
  }

  // 2) Tamaño total (Content-Length declarado; el límite real se vuelve a comprobar por archivo).
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > LIMITS.maxBodyBytes) return json({ error: "too_large", message: "Los archivos son demasiado grandes." }, 413);

  if (!TOKEN_RE.test(token)) return json({ error: "invalid_link", message: "Este enlace no es válido." }, 404);

  let fd: FormData;
  try { fd = await req.formData(); } catch { return json({ error: "bad_request", message: "Formulario no válido." }, 400); }

  // 3) Campos de texto
  const author_name = txt(fd.get("author_name"));
  const author_role = txt(fd.get("author_role")) || null;
  const author_company = txt(fd.get("author_company")) || null;
  const content = txt(fd.get("content"));
  const rating = Number(txt(fd.get("rating")));
  if (author_name.length < 1 || author_name.length > 120) return json({ error: "validation", message: "Escribe tu nombre (máx. 120 caracteres)." }, 400);
  if ((author_role?.length ?? 0) > 120 || (author_company?.length ?? 0) > 120) return json({ error: "validation", message: "Cargo y empresa: máx. 120 caracteres." }, 400);
  if (content.length < 1 || content.length > 2000) return json({ error: "validation", message: "Escribe tu reseña (máx. 2000 caracteres)." }, 400);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return json({ error: "validation", message: "Elige entre 1 y 5 estrellas." }, 400);

  // 4) Estado del enlace ANTES de subir nada
  const { data: status } = await db.rpc("get_review_request_status", { p_token: token });
  if (status !== "valid") {
    const code = status === "not_found" ? "invalid_link" : (status as string);
    return json({ error: code, message: "Este enlace ya no se puede usar." }, status === "not_found" ? 404 : 410);
  }

  // 5) Archivos: validar TODO antes de subir
  const avatarEntry = fd.get("avatar");
  const imageEntries = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0);
  const avatarFile = avatarEntry instanceof File && avatarEntry.size > 0 ? avatarEntry : null;
  if (imageEntries.length > LIMITS.maxImages) return json({ error: "validation", message: `Máximo ${LIMITS.maxImages} imágenes.` }, 400);

  type Prepared = { bucket: "avatars" | "evidence"; path: string; bytes: Uint8Array; mime: string };
  const prepared: Prepared[] = [];
  const prep = async (f: File, bucket: Prepared["bucket"], max: number, label: string): Promise<string | null> => {
    if (f.size > max) return `${label}: máximo ${max / 1024 / 1024} MB.`;
    const bytes = new Uint8Array(await f.arrayBuffer());
    const kind = sniffImage(bytes);
    if (!kind) return `${label}: solo JPG, PNG o WebP.`;
    prepared.push({ bucket, path: `submissions/${randomUUID()}.${kind.ext}`, bytes, mime: kind.mime });
    return null;
  };
  if (avatarFile) { const e = await prep(avatarFile, "avatars", LIMITS.avatarBytes, "Foto de perfil"); if (e) return json({ error: "validation", message: e }, 400); }
  for (const [i, f] of imageEntries.entries()) { const e = await prep(f, "evidence", LIMITS.imageBytes, `Imagen ${i + 1}`); if (e) return json({ error: "validation", message: e }, 400); }

  // 6) Subir
  const uploaded: Prepared[] = [];
  const cleanup = async () => {
    for (const bucket of ["avatars", "evidence"] as const) {
      const paths = uploaded.filter((u) => u.bucket === bucket).map((u) => u.path);
      if (paths.length) await db.storage.from(bucket).remove(paths);
    }
  };
  for (const p of prepared) {
    const { error } = await db.storage.from(p.bucket).upload(p.path, p.bytes, { contentType: p.mime, upsert: false });
    if (error) { await cleanup(); return json({ error: "upload_failed", message: "No se pudieron subir las imágenes. Inténtalo de nuevo." }, 502); }
    uploaded.push(p);
  }
  const url = (p: Prepared) => db.storage.from(p.bucket).getPublicUrl(p.path).data.publicUrl;
  const avatarUp = uploaded.find((u) => u.bucket === "avatars");

  // 7) Envío atómico: consume el token y crea la reseña
  const { error } = await db.rpc("submit_testimonial", {
    p_token: token,
    p_author_name: author_name,
    p_author_role: author_role,
    p_author_company: author_company,
    p_author_avatar_url: avatarUp ? url(avatarUp) : null,
    p_rating: rating,
    p_content: content,
    p_answers: [],
    p_media: uploaded.filter((u) => u.bucket === "evidence").map((u) => ({ kind: "image", url: url(u) })),
  });
  if (error) {
    await cleanup(); // no dejar archivos huérfanos
    if (error.code === "P0001") return json({ error: "used", message: "Este enlace ya fue usado." }, 410);
    return json({ error: "server_error", message: "No se pudo guardar tu reseña." }, 500);
  }
  return json({ ok: true }, 201);
}
