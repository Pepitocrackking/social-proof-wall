"use client";
import { useEffect, useRef, useState } from "react";

type Handle = { destroy(): void };
type Mount = { mount(el: HTMLElement, o: Record<string, unknown>): Handle };

/** Muestra el widget REAL (embed.js) para el space de la demo. */
export function DemoWidget({ space, apiUrl, color }: { space: string; apiUrl: string; color: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let dead = false;
    let handle: Handle | null = null;
    const w = window as unknown as { SocialProofWall?: Mount };
    const start = () => {
      if (dead || !box.current || !w.SocialProofWall) return;
      handle = w.SocialProofWall.mount(box.current, { space, api: apiUrl, theme: "auto", radius: 12, color, limit: 9 });
    };
    if (w.SocialProofWall) start();
    else {
      const s = document.createElement("script");
      s.src = "/embed.js";
      s.onload = start;
      s.onerror = () => setFailed(true);
      document.head.append(s);
    }
    return () => {
      dead = true;
      handle?.destroy();
    };
  }, [space, apiUrl, color]);

  return (
    <div>
      <div ref={box} data-testid="demo-widget" />
      {failed && <p className="text-sm text-red-600">No se pudo cargar el widget.</p>}
    </div>
  );
}
