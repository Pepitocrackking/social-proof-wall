"use client";
import { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Toaster, toast } from "sonner";
import { FLASH, type FlashKey } from "@/lib/flash-messages";

function Flash() {
  const pathname = usePathname();
  useEffect(() => {
    const key = document.cookie.match(/(?:^|; )flash=([a-z]+)/)?.[1];
    if (!key || !(key in FLASH)) return;
    document.cookie = "flash=; max-age=0; path=/";
    const [type, message] = FLASH[key as FlashKey];
    toast[type](message, { id: key });
  }, [pathname]);
  return null;
}

/** Onda que nace donde se hace clic, en todos los botones. */
function useRipple() {
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const btn = (e.target as Element).closest?.<HTMLElement>(".btn-primary, .btn-soft");
      if (!btn || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const box = btn.getBoundingClientRect();
      const size = Math.max(box.width, box.height) * 2;
      const dot = document.createElement("span");
      dot.className = "ripple";
      dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - box.left - size / 2}px;top:${e.clientY - box.top - size / 2}px`;
      btn.append(dot);
      dot.addEventListener("animationend", () => dot.remove());
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, []);
}

/** Alertas globales. El <Toaster> va antes de <Flash> para estar suscrito cuando llegue el aviso. */
export function Feedback() {
  useRipple();
  return (
    <>
      <Toaster position="bottom-right" theme="system" richColors closeButton />
      <Suspense fallback={null}>
        <Flash />
      </Suspense>
    </>
  );
}
