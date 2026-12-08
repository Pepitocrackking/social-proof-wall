// Opciones del widget: parseo y validación sin tocar el DOM (testeable en Node).
export type Theme = "light" | "dark" | "auto";

export interface Options {
  space: string;
  api: string;
  theme: Theme;
  radius: number; // px, 0-32
  color: string; // #rrggbb (acento: estrellas, avatar, destacadas)
  limit: number; // 1-100
  tag: string;
  featured: boolean;
}

export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}$/;
const COLOR_RE = /^#[0-9a-f]{6}$/i;

export const DEFAULTS = { theme: "auto", radius: 12, color: "#6d28d9", limit: 12, tag: "", featured: false } as const;

/** Entrada sin validar (data-attributes del <script> u objeto de `mount`). */
export type RawOptions = Partial<Record<keyof Options, unknown>>;

const num = (v: unknown, def: number, min: number, max: number) => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def;
};

/** Devuelve opciones saneadas o `null` si falta/está mal el space o la API. */
export function normalize(raw: RawOptions, defaultApi: string): Options | null {
  const space = String(raw.space ?? "").trim().toLowerCase();
  if (!SLUG_RE.test(space)) return null;
  let api = String(raw.api ?? "").trim() || defaultApi;
  if (!/^https?:\/\//i.test(api)) return null;
  api = api.replace(/\/+$/, "");
  const theme = raw.theme === "light" || raw.theme === "dark" ? raw.theme : DEFAULTS.theme;
  const color = typeof raw.color === "string" && COLOR_RE.test(raw.color.trim()) ? raw.color.trim() : DEFAULTS.color;
  return {
    space,
    api,
    theme,
    radius: num(raw.radius, DEFAULTS.radius, 0, 32),
    color,
    limit: num(raw.limit, DEFAULTS.limit, 1, 100),
    tag: String(raw.tag ?? "").trim().toLowerCase().slice(0, 30),
    featured: raw.featured === true || raw.featured === "true" || raw.featured === "",
  };
}

/** URL del endpoint del widget-api para estas opciones. */
export function endpoint(o: Options): string {
  const q = new URLSearchParams({ limit: String(o.limit) });
  if (o.tag) q.set("tag", o.tag);
  if (o.featured) q.set("featured", "true");
  return `${o.api}/v1/widgets/${o.space}?${q}`;
}

/** Solo se aceptan imágenes http(s): evita `javascript:` y similares. */
export const safeUrl = (u: unknown): string | null => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : null);

export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
