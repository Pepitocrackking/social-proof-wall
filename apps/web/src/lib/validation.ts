export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}$/;
export const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function slugify(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 39);
}

export const str = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export type ActionState = { error?: string; ok?: string; info?: string; warn?: string } | undefined;
