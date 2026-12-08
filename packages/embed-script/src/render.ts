// Pintado con la API del DOM (textContent): el contenido de usuario nunca se interpreta como HTML.
import { initials, safeUrl } from "./options.ts";
import type { Options } from "./options.ts";

export interface Testimonial {
  id: string;
  author_name: string;
  author_role: string | null;
  author_company: string | null;
  author_avatar_url: string | null;
  rating: number;
  content: string;
  is_featured: boolean;
  verified: boolean;
  media: { kind: string; url: string }[];
}
export interface WidgetResponse {
  stats: { total: number; average_rating: number; count: number };
  testimonials: Testimonial[];
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

export function card(t: Testimonial): HTMLElement {
  const c = el("figure", t.is_featured ? "c f" : "c");
  const st = el("div", "stars", stars(Math.max(0, Math.min(5, t.rating | 0))));
  st.setAttribute("aria-label", `${t.rating} de 5 estrellas`);
  c.append(st, el("blockquote", "t", t.content));

  const imgs = (t.media ?? []).map((m) => safeUrl(m.url)).filter((u): u is string => !!u);
  if (imgs.length) {
    const m = el("div", "m");
    for (const u of imgs.slice(0, 3)) {
      const a = el("a");
      a.href = u;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      const i = el("img");
      i.src = u;
      i.alt = "Evidencia";
      i.loading = "lazy";
      a.append(i);
      m.append(a);
    }
    c.append(m);
  }

  const who = el("figcaption", "who");
  const avUrl = safeUrl(t.author_avatar_url);
  if (avUrl) {
    const i = el("img", "av");
    i.src = avUrl;
    i.alt = "";
    i.loading = "lazy";
    who.append(i);
  } else who.append(el("span", "av", initials(t.author_name)));
  const meta = el("div");
  const name = el("div", "n", t.author_name);
  if (t.verified) name.append(el("span", "v", "✓ Verificada"));
  meta.append(name);
  const sub = [t.author_role, t.author_company].filter(Boolean).join(" · ");
  if (sub) meta.append(el("div", "s", sub));
  who.append(meta);
  c.append(who);
  return c;
}

export function wall(res: WidgetResponse): HTMLElement {
  const w = el("div", "w");
  if (res.stats.total > 0) {
    const h = el("div", "head");
    h.append(el("b", "", res.stats.average_rating.toFixed(1)), el("span", "stars", stars(Math.round(res.stats.average_rating))),
      el("span", "", `${res.stats.total} ${res.stats.total === 1 ? "reseña" : "reseñas"}`));
    w.append(h);
  }
  if (!res.testimonials.length) {
    w.append(el("div", "msg", "Todavía no hay reseñas para mostrar."));
    return w;
  }
  const g = el("div", "grid");
  g.setAttribute("role", "list");
  for (const t of res.testimonials) {
    const c = card(t);
    c.setAttribute("role", "listitem");
    g.append(c);
  }
  w.append(g);
  return w;
}

export function message(text: string): HTMLElement {
  const w = el("div", "w");
  w.append(el("div", "msg", text));
  return w;
}

export const applyVars = (host: HTMLElement, o: Options) => {
  host.style.setProperty("--a", o.color);
  host.style.setProperty("--r", `${o.radius}px`);
};
