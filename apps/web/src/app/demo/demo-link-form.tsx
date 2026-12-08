"use client";
import { useActionState } from "react";
import { createDemoLink, type DemoState } from "./actions";

export function DemoLinkForm() {
  const [state, action, pending] = useActionState<DemoState, FormData>(() => createDemoLink(), undefined);
  return (
    <form action={action} className="space-y-2">
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
      >
        {pending ? "Generando…" : "Generar mi enlace de reseña"}
      </button>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
