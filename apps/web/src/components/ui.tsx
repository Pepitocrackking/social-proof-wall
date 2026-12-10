"use client";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";
import type { ComponentProps, ReactNode } from "react";
import type { ActionState } from "@/lib/validation";
import { notify } from "./notify";

export const inputCls =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{label}</span>
      {children}
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export function SubmitButton({ children, className = "", ...p }: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return (
    <button
      {...p}
      type="submit"
      disabled={pending || p.disabled}
      data-pending={pending || undefined}
      className={`btn-primary rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-60 ${className}`}
    >
      {pending ? "Un momento…" : children}
    </button>
  );
}

export function Message({ state }: { state: ActionState }) {
  if (state?.error) return <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{state.error}</p>;
  if (state?.ok) return <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{state.ok}</p>;
  return null;
}

/** Formulario con Server Action: muestra errores y estado de envío. */
export function ActionForm({
  action,
  children,
  className = "space-y-4",
  encType,
}: {
  action: (s: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  encType?: string;
}) {
  const [state, formAction] = useActionState(action, undefined);
  useEffect(() => notify(state), [state]);
  return (
    <form action={formAction} className={className} encType={encType}>
      {children}
      <Message state={state} />
    </form>
  );
}
