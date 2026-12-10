"use client";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { confirmDialog, notify, type Confirm } from "./notify";
import type { ActionState } from "@/lib/validation";

/** Formulario de un clic: pide confirmación si hace falta y muestra la alerta con el resultado. */
export function ActionButtonForm({ action, confirm, className, children }: {
  action: (fd: FormData) => Promise<ActionState>;
  confirm?: Confirm;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form
      className={className}
      action={async (fd) => {
        if (confirm && !(await confirmDialog(confirm))) return;
        notify(await action(fd));
      }}
    >
      {children}
    </form>
  );
}

export function PendingButton(props: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button {...props} disabled={pending} data-pending={pending || undefined} />;
}
