"use client";
import { useEffect, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { inputCls } from "@/components/ui";

type Handle = { update(o: Record<string, unknown>): void; destroy(): void };
declare global {
  interface Window {
    SocialProofWall?: { mount(el: HTMLElement, o: Record<string, unknown>): Handle };
  }
}

type Props = { space: string; defaultColor: string; tags: string[]; apiUrl: string; siteUrl: string };

function loadEmbed(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.SocialProofWall) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("embed.js"));
    document.head.append(s);
  });
}

export function WidgetCustomizer({ space, defaultColor, tags, apiUrl, siteUrl }: Props) {
  const [theme, setTheme] = useState<"auto" | "light" | "dark">("auto");
  const [radius, setRadius] = useState(12);
  const [color, setColor] = useState(defaultColor);
  const [limit, setLimit] = useState(12);
  const [tag, setTag] = useState("");
  const [featured, setFeatured] = useState(false);
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const handle = useRef<Handle | null>(null);
  const opts = { space, api: apiUrl, theme, radius, color, limit, tag, featured };
  const latest = useRef(opts);

  // Monta el widget real una vez cargado embed.js
  useEffect(() => {
    let dead = false;
    loadEmbed(`${siteUrl}/embed.js`)
      .then(() => {
        if (dead || !box.current || !window.SocialProofWall) return;
        handle.current = window.SocialProofWall.mount(box.current, latest.current);
      })
      .catch(() => setFailed(true));
    return () => {
      dead = true;
      handle.current?.destroy();
      handle.current = null;
    };
  }, [siteUrl]);

  // Vista previa en vivo: cada cambio actualiza el widget montado
  useEffect(() => {
    latest.current = { space, api: apiUrl, theme, radius, color, limit, tag, featured };
    handle.current?.update(latest.current);
  }, [space, apiUrl, theme, radius, color, limit, tag, featured]);

  const attrs = [
    `src="${siteUrl}/embed.js"`,
    `data-space="${space}"`,
    `data-api="${apiUrl}"`,
    `data-theme="${theme}"`,
    `data-radius="${radius}"`,
    `data-color="${color}"`,
    `data-limit="${limit}"`,
    ...(tag ? [`data-tag="${tag}"`] : []),
    ...(featured ? [`data-featured="true"`] : []),
    "async",
  ];
  const code = `<script ${attrs.join(" ")}></script>`;

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
        <label className="block space-y-1 text-sm font-medium">Tema
          <select value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)} className={inputCls} name="theme">
            <option value="auto">Automático (según el visitante)</option>
            <option value="light">Claro</option>
            <option value="dark">Oscuro</option>
          </select>
        </label>
        <label className="block space-y-1 text-sm font-medium">Radio de bordes: {radius}px
          <input type="range" min={0} max={32} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full" name="radius" />
        </label>
        <label className="block space-y-1 text-sm font-medium">Color de acento
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-full cursor-pointer rounded-lg border border-zinc-300" name="color" />
        </label>
        <label className="block space-y-1 text-sm font-medium">Máximo de reseñas: {limit}
          <input type="range" min={1} max={50} value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="w-full" name="limit" />
        </label>
        <label className="block space-y-1 text-sm font-medium">Filtrar por etiqueta
          <select value={tag} onChange={(e) => setTag(e.target.value)} className={inputCls} name="tag">
            <option value="">Todas</option>
            {tags.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} name="featured" /> Solo destacadas
        </label>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="rounded-2xl border border-dashed border-zinc-300 p-3 dark:border-zinc-700" data-testid="preview">
          {failed && <p className="p-4 text-sm text-red-600">No se pudo cargar /embed.js. Ejecuta <code>pnpm build:embed</code>.</p>}
          <div ref={box} />
        </div>
        <div className="space-y-2 rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Código para tu web</h2>
            <CopyButton text={code} label="Copiar código" />
          </div>
          <pre data-testid="snippet" className="overflow-x-auto whitespace-pre-wrap break-all rounded-lg bg-zinc-100 p-3 text-xs dark:bg-zinc-800">{code}</pre>
          <p className="text-xs text-zinc-500">Pégalo donde quieras que aparezca el muro. Los cambios de moderación tardan hasta ~1 minuto en verse (caché).</p>
        </div>
      </div>
    </div>
  );
}
