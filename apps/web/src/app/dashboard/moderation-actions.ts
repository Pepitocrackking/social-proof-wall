"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { str, type ActionState } from "@/lib/validation";

const STATUSES = ["pending", "approved", "archived"] as const;
const ORIGINS = ["whatsapp", "google_maps", "email", "other"] as const;

/** "Envío, calidad ,ENVÍO" -> ["envío","calidad"] (máx. 10, 30 caracteres). */
function parseTags(raw: string): string[] | null {
  const tags = [...new Set(raw.split(/[,\n]/).map((t) => t.trim().toLowerCase()).filter(Boolean))];
  if (tags.length > 10 || tags.some((t) => t.length > 30)) return null;
  return tags;
}

function refresh(spaceId: string) {
  revalidatePath(`/dashboard/spaces/${spaceId}/inbox`);
  revalidatePath(`/wall`, "layout");
}

// RLS: solo admin+ puede escribir en testimonials; si no hay filas afectadas, no hubo permiso.
const DENIED = { error: "No se pudo guardar el cambio. ¿Tienes permiso de administrador?" };

async function update(fd: FormData, patch: Record<string, unknown>, done: ActionState): Promise<ActionState> {
  await requireUser();
  const id = str(fd.get("id"));
  const spaceId = str(fd.get("space_id"));
  const supabase = await createClient();
  const { data } = await supabase.from("testimonials").update(patch).eq("id", id).eq("space_id", spaceId).select("id");
  if (!data?.length) return DENIED;
  refresh(spaceId);
  return done;
}

const STATUS_ALERT: Record<(typeof STATUSES)[number], ActionState> = {
  approved: { ok: "¡Reseña aprobada! Ya es pública." },
  archived: { info: "Reseña archivada." },
  pending: { info: "La reseña volvió a Pendientes." },
};

export async function setTestimonialStatus(fd: FormData): Promise<ActionState> {
  const status = str(fd.get("status")) as (typeof STATUSES)[number];
  if (!STATUSES.includes(status)) return { error: "Estado no válido." };
  // al sacar una reseña de "aprobadas" deja de estar destacada
  return update(fd, status === "approved" ? { status } : { status, is_featured: false }, STATUS_ALERT[status]);
}

export async function toggleFeatured(fd: FormData): Promise<ActionState> {
  const value = str(fd.get("value")) === "true";
  return update(fd, { is_featured: value }, value ? { ok: "⭐ Reseña destacada." } : { info: "Ya no está destacada." });
}

export async function setVerified(fd: FormData): Promise<ActionState> {
  const value = str(fd.get("value")) === "true";
  return update(fd, { verified: value }, value ? { ok: "Cliente verificado ✓" } : { warn: "Verificación retirada." });
}

export async function saveTags(fd: FormData): Promise<ActionState> {
  const tags = parseTags(str(fd.get("tags")));
  if (!tags) return { error: "Máximo 10 etiquetas de hasta 30 caracteres." };
  return update(fd, { tags }, { ok: "Etiquetas guardadas." });
}

export async function deleteTestimonial(fd: FormData): Promise<ActionState> {
  await requireUser();
  const spaceId = str(fd.get("space_id"));
  const supabase = await createClient();
  const { data } = await supabase.from("testimonials").delete().eq("id", str(fd.get("id"))).eq("space_id", spaceId).select("id");
  if (!data?.length) return DENIED;
  refresh(spaceId);
  return { ok: "Reseña eliminada." };
}

/** Importación manual (WhatsApp / Google Maps / email / otro): nace pendiente y sin verificar. */
export async function importTestimonial(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const spaceId = str(fd.get("space_id"));
  const author_name = str(fd.get("author_name"));
  const content = str(fd.get("content"));
  const imported_from = str(fd.get("imported_from"));
  const rating = Number(str(fd.get("rating")) || 5);
  const tags = parseTags(str(fd.get("tags")));
  if (author_name.length < 1 || author_name.length > 120) return { error: "El nombre es obligatorio (máx. 120 caracteres)." };
  if (content.length < 1 || content.length > 2000) return { error: "El texto es obligatorio (máx. 2000 caracteres)." };
  if (!(ORIGINS as readonly string[]).includes(imported_from)) return { error: "Elige el origen de la reseña." };
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "La puntuación debe ser de 1 a 5." };
  if (!tags) return { error: "Máximo 10 etiquetas de hasta 30 caracteres." };
  const supabase = await createClient();
  const { data: space } = await supabase.from("spaces").select("id, org_id").eq("id", spaceId).maybeSingle();
  if (!space) return { error: "Space no encontrado." };
  const { error } = await supabase.from("testimonials").insert({
    org_id: space.org_id, space_id: space.id, source: "imported", imported_from, verified: false,
    author_name, author_role: str(fd.get("author_role")) || null, author_company: str(fd.get("author_company")) || null,
    rating, content, tags, status: "pending",
  });
  if (error) return { error: error.code === "42501" ? "Solo owners y admins pueden importar reseñas." : "No se pudo importar la reseña." };
  refresh(spaceId);
  return { ok: "Reseña importada: está en «Pendientes» para que la apruebes." };
}
