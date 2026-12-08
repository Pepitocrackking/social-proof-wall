"use client";
import { ActionForm, Field, SubmitButton, inputCls } from "@/components/ui";
import type { ActionState } from "@/lib/validation";

type Space = { id?: string; name?: string; slug?: string; headline?: string; brand_color?: string; questions?: string[]; logo_url?: string | null };

export function SpaceForm({ action, space, submitLabel }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; space?: Space; submitLabel: string }) {
  return (
    <ActionForm action={action} className="space-y-4">
      {space?.id && <input type="hidden" name="id" value={space.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre"><input name="name" required minLength={2} maxLength={80} defaultValue={space?.name} className={inputCls} /></Field>
        <Field label="Identificador" hint="Se usa en el widget. Déjalo vacío para generarlo del nombre.">
          <input name="slug" pattern="[a-z0-9][a-z0-9\-]{1,38}" defaultValue={space?.slug} className={inputCls} />
        </Field>
      </div>
      <Field label="Título del formulario" hint="Lo ve el cliente al abrir su enlace.">
        <input name="headline" required maxLength={160} defaultValue={space?.headline ?? "Cuéntanos tu experiencia trabajando con nosotros"} className={inputCls} />
      </Field>
      <Field label="Preguntas guía" hint="Una por línea (máx. 3).">
        <textarea name="questions" rows={3} defaultValue={(space?.questions ?? ["¿Qué problema te ayudamos a resolver?", "¿Recomendarías nuestro servicio?"]).join("\n")} className={inputCls} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Color de marca"><input name="brand_color" type="color" defaultValue={space?.brand_color ?? "#6d28d9"} className="h-10 w-full cursor-pointer rounded-lg border border-zinc-300 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-900" /></Field>
        <Field label="Logo" hint="JPG, PNG o WebP, máx. 2 MB.">
          <input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-2 dark:file:bg-zinc-800" />
        </Field>
      </div>
      {space?.logo_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={space.logo_url} alt="Logo actual" className="h-12 w-12 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700" />
      )}
      <SubmitButton>{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
