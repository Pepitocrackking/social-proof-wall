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
async function update(fd: FormData, patch: Record<string, unknown>) {
  await requireUser();
  const id = str(fd.get("id"));
  const spaceId = str(fd.get("space_id"));
  const supabase = await createClient();
  await supabase.from("testimonials").update(patch).eq("id", id).eq("space_id", spaceId).select("id");
  refresh(spaceId);
}

export async function setTestimonialStatus(fd: FormData) {
  const status = str(fd.get("status"));
  if (!(STATUSES as readonly string[]).includes(status)) return;
  // al sacar una reseña de "aprobadas" deja de estar destacada
  await update(fd, status === "approved" ? { status } : { status, is_featured: false });
}

export async function toggleFeatured(fd: FormData) {
  await update(fd, { is_featured: str(fd.get("value")) === "true" });
}

export async function setVerified(fd: FormData) {
  await update(fd, { verified: str(fd.get("value")) === "true" });
}

export async function saveTags(fd: FormData) {
  const tags = parseTags(str(fd.get("tags")));
  if (!tags) return;
  await update(fd, { tags });
}

export async function deleteTestimonial(fd: FormData) {
  await requireUser();
  const spaceId = str(fd.get("space_id"));
  const supabase = await createClient();
  await supabase.from("testimonials").delete().eq("id", str(fd.get("id"))).eq("space_id", spaceId);
  refresh(spaceId);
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
