// embed.js — widget Masonry de reseñas en Shadow DOM.
//   <script src="https://TU-WEB/embed.js" data-space="mi-space" async></script>
// data-*: space (obligatorio), theme=light|dark|auto, radius=0-32, color=#rrggbb, limit=1-100,
//         tag, featured, api (URL del widget-api), target (selector CSS donde montar).
// API programática: SocialProofWall.mount(elemento, opciones) → { update(opciones), destroy() }
import { endpoint, normalize } from "./options.ts";
import type { Options, RawOptions } from "./options.ts";
import { applyVars, message, wall } from "./render.ts";
import type { WidgetResponse } from "./render.ts";
import { CSS } from "./styles.ts";

declare const __API_URL__: string;

export interface Handle {
  update(opts: RawOptions): void;
  destroy(): void;
}

export function mount(target: HTMLElement, raw: RawOptions): Handle {
  const host = document.createElement("div");
  host.setAttribute("data-spw", "");
  target.append(host);
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = CSS;
  const body = document.createElement("div");
  root.append(style, body);

  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  let opts: Options | null = null;
  let ctrl: AbortController | null = null;
  let seq = 0;

  const mode = () => (opts?.theme === "auto" ? (mq?.matches ? "dark" : "light") : (opts?.theme ?? "light"));
  const paintMode = () => host.setAttribute("data-mode", mode());
  mq?.addEventListener?.("change", paintMode);

  const show = (node: HTMLElement) => body.replaceChildren(node);

  async function load() {
    if (!opts) return;
    const mine = ++seq;
    ctrl?.abort();
    ctrl = new AbortController();
    try {
      const res = await fetch(endpoint(opts), { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error(String(res.status));
      const json = (await res.json()) as WidgetResponse;
      if (mine === seq) show(wall(json));
    } catch (e) {
      if (mine === seq && (e as Error).name !== "AbortError") show(message("No se pudieron cargar las reseñas."));
    }
  }

  function update(next: RawOptions) {
    opts = normalize(next, __API_URL__);
    if (!opts) {
      ctrl?.abort();
      show(message("Configuración del widget no válida (revisa data-space)."));
      return;
    }
    applyVars(host, opts);
    paintMode();
    void load();
  }
  update(raw);
  return {
    update,
    destroy() {
      ctrl?.abort();
      mq?.removeEventListener?.("change", paintMode);
      host.remove();
    },
  };
}

function autoInit() {
  const s = document.currentScript as HTMLScriptElement | null;
  if (!s || !s.dataset.space) return;
  const d = s.dataset;
  const where = d.target ? document.querySelector<HTMLElement>(d.target) : null;
  const opts: RawOptions = {
    space: d.space, api: d.api, theme: d.theme, radius: d.radius, color: d.color, limit: d.limit, tag: d.tag,
    featured: d.featured === undefined ? false : d.featured,
  };
  if (where) mount(where, opts);
  else {
    const slot = document.createElement("div");
    s.parentNode?.insertBefore(slot, s.nextSibling);
    mount(slot, opts);
  }
}

(window as unknown as { SocialProofWall: { mount: typeof mount } }).SocialProofWall = { mount };
autoInit();
