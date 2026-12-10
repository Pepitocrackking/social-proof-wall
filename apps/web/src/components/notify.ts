"use client";
import { toast } from "sonner";
import type { ActionState } from "@/lib/validation";

export function notify(state: ActionState) {
  if (state?.error) toast.error(state.error);
  else if (state?.warn) toast.warning(state.warn);
  else if (state?.info) toast.info(state.info);
  else if (state?.ok) toast.success(state.ok);
}

export type Confirm = { title: string; text: string; label: string };

/** Ventana de confirmación con <dialog> nativo (foco atrapado y Escape = cancelar). */
export function confirmDialog({ title, text, label }: Confirm): Promise<boolean> {
  const el = (tag: string, className: string, content = "") => Object.assign(document.createElement(tag), { className, textContent: content });
  const dialog = el("dialog", "confirm") as HTMLDialogElement;
  const form = el("form", "space-y-4") as HTMLFormElement;
  form.method = "dialog";
  const actions = el("div", "flex justify-end gap-2");
  const cancel = Object.assign(el("button", "btn-soft rounded-lg px-4 py-2 text-sm font-semibold", "Cancelar"), { value: "no" });
  const accept = Object.assign(el("button", "btn-soft tone-red rounded-lg px-4 py-2 text-sm font-semibold", label), { value: "yes" });
  actions.append(cancel, accept);
  form.append(el("h2", "text-lg font-semibold", title), el("p", "text-sm opacity-80", text), actions);
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => {
      resolve(dialog.returnValue === "yes");
      dialog.remove();
    });
  });
}
