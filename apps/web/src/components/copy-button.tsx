"use client";
import { useState } from "react";
import { toast } from "sonner";

export function CopyButton({ text, label = "Copiar", message = "Copiado al portapapeles." }: { text: string; label?: string; message?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          toast.error("No se pudo copiar. Selecciona el texto y cópialo a mano.");
          return;
        }
        toast.success(message);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="btn-soft rounded-md px-2 py-1 text-xs font-medium"
    >
      {done ? "¡Copiado!" : label}
    </button>
  );
}
