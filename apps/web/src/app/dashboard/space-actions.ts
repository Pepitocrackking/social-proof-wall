"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireOrg, requireUser, canAdmin } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { COLOR_RE, SLUG_RE, slugify, str, type ActionState } from "@/lib/validation";

const MAX_LOGO = 2 * 1024 * 1024; // 2 MB
const LOGO_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

type Parsed = { error: string } | { data: { name: string; slug: string; headline: string; brand_color: string; questions: string[] }; logo: File | null };

function parseSpace(fd: FormData): Parsed {
  const name = str(fd.get("name"));
  const slug = str(fd.get("slug")) || slugify(name);
  const headline = str(fd.get("headline"));
  const brand_color = str(fd.get("brand_color")) || "#0f172a";
  const questions = str(fd.get("questions")).split("\n").map((q) => q.trim()).filter(Boolean);
  if (name.length < 2 || name.length > 80) return { error: "El nombre debe tener entre 2 y 80 caracteres." };
  if (!SLUG_RE.test(slug)) return { error: "El identificador solo admite minúsculas, números y guiones (2-39)." };
  if (!headline || headline.length > 160) return { error: "El título del formulario es obligatorio (máx. 160 caracteres)." };
  if (!COLOR_RE.test(brand_color)) return { error: "El color debe tener formato #rrggbb." };
  if (questions.length > 3 || questions.some((q) => q.length > 200)) return { error: "Máximo 3 preguntas de hasta 200 caracteres." };
  const file = fd.get("logo");
  let logo: File | null = null;
  if (file instanceof File && file.size > 0) {
    if (!LOGO_TYPES[file.type]) return { error: "El logo debe ser JPG, PNG o WebP." };
    if (file.size > MAX_LOGO) return { error: "El logo no puede superar 2 MB." };
    logo = file;
  }
  return { data: { name, slug, headline, brand_color, questions }, logo };
}

async function uploadLogo(spaceId: string, logo: File): Promise<string | null> {
  const path = `logos/${spaceId}/${Date.now()}.${LOGO_TYPES[logo.type]}`;
  const admin = createServiceClient(); // permiso ya validado: el usuario acaba de escribir en el space (RLS admin)
  const { error } = await admin.storage.from("avatars").upload(path, await logo.arrayBuffer(), { contentType: logo.type });
  if (error) return null;
  return admin.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}

const dupMsg = "Ese identificador ya está en uso por otro space.";

export async function createSpace(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const org = await requireOrg();
  if (!canAdmin(org)) return { error: "Solo owners y admins pueden crear spaces." };
  const p = parseSpace(fd);
  if ("error" in p) return p;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("spaces").insert({ ...p.data, org_id: org.id, created_by: user.id }).select("id").single();
  if (error) return { error: error.code === "23505" ? dupMsg : "No se pudo crear el space." };
  if (p.logo) {
    const url = await uploadLogo(data.id, p.logo);
    if (url) await supabase.from("spaces").update({ logo_url: url }).eq("id", data.id);
  }
  revalidatePath("/dashboard", "layout");
  await flash("space");
  redirect(`/dashboard/spaces/${data.id}`);
}

export async function updateSpace(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const id = str(fd.get("id"));
  const p = parseSpace(fd);
  if ("error" in p) return p;
  const supabase = await createClient();
  const { data, error } = await supabase.from("spaces").update(p.data).eq("id", id).select("id");
  if (error) return { error: error.code === "23505" ? dupMsg : "No se pudo guardar." };
  if (!data?.length) return { error: "No tienes permiso para editar este space." };
  if (p.logo) {
    const url = await uploadLogo(id, p.logo);
    if (!url) return { error: "Se guardó el space pero falló la subida del logo." };
    await supabase.from("spaces").update({ logo_url: url }).eq("id", id);
  }
  revalidatePath("/dashboard", "layout");
  return { ok: "Cambios guardados." };
}

const EXPIRY_DAYS: Record<string, number | null> = { "7": 7, "30": 30, "90": 90, never: null };

export async function createReviewRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const spaceId = str(fd.get("space_id"));
  const customer_name = str(fd.get("customer_name")) || null;
  const customer_email = str(fd.get("customer_email")) || null;
  const purchase_ref = str(fd.get("purchase_ref")) || null;
  const expiry = str(fd.get("expiry")) || "30";
  if (!(expiry in EXPIRY_DAYS)) return { error: "Expiración no válida." };
  if (customer_email && !/^\S+@\S+\.\S+$/.test(customer_email)) return { error: "Email del cliente no válido." };
  if ((customer_name?.length ?? 0) > 120 || (purchase_ref?.length ?? 0) > 120) return { error: "Texto demasiado largo (máx. 120)." };
  const supabase = await createClient();
  const { data: space } = await supabase.from("spaces").select("id, org_id").eq("id", spaceId).maybeSingle();
  if (!space) return { error: "Space no encontrado." };
  const days = EXPIRY_DAYS[expiry];
  const { error } = await supabase.from("review_requests").insert({
    org_id: space.org_id, space_id: space.id, customer_name, customer_email, purchase_ref, created_by: user.id,
    expires_at: days === null ? null : new Date(Date.now() + days * 86_400_000).toISOString(),
  });
  if (error) return { error: "No se pudo generar el enlace." };
  revalidatePath(`/dashboard/spaces/${spaceId}`);
  return { ok: "Enlace generado. Cópialo de la lista de abajo." };
}

export async function revokeReviewRequest(fd: FormData): Promise<ActionState> {
  await requireUser();
  const id = str(fd.get("id"));
  const supabase = await createClient();
  const { data } = await supabase.from("review_requests").update({ status: "revoked" }).eq("id", id).eq("status", "pending").select("id");
  revalidatePath("/dashboard", "layout");
  return data?.length ? { warn: "Enlace revocado: ya no admite reseñas." } : { error: "No se pudo revocar el enlace." };
}
