"use client";
import { useActionState, useEffect } from "react";
import { notify } from "@/components/notify";
import { createDemoLink, type DemoState } from "./actions";

export function DemoLinkForm() {
  const [state, action, pending] = useActionState<DemoState, FormData>(() => createDemoLink(), undefined);
  useEffect(() => notify(state), [state]);
  return (
    <form action={action} className="space-y-2">
      <button
        type="submit"
        disabled={pending}
        data-pending={pending || undefined}
        className="btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
      >
        {pending ? "Generando…" : "Generar mi enlace de reseña"}
      </button>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  );
}
