"use client";
import { ActionForm, Field, SubmitButton, inputCls } from "@/components/ui";
import { importTestimonial } from "@/app/dashboard/moderation-actions";

export function ImportForm({ spaceId }: { spaceId: string }) {
  return (
    <ActionForm action={importTestimonial}>
      <input type="hidden" name="space_id" value={spaceId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre del autor"><input name="author_name" required maxLength={120} className={inputCls} /></Field>
        <Field label="Origen">
          <select name="imported_from" required defaultValue="whatsapp" className={inputCls}>
            <option value="whatsapp">WhatsApp</option>
            <option value="google_maps">Google Maps</option>
            <option value="email">Email</option>
            <option value="other">Otro</option>
          </select>
        </Field>
        <Field label="Cargo (opcional)"><input name="author_role" maxLength={120} className={inputCls} /></Field>
        <Field label="Empresa (opcional)"><input name="author_company" maxLength={120} className={inputCls} /></Field>
        <Field label="Puntuación">
          <select name="rating" defaultValue="5" className={inputCls}>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{"★".repeat(n)}</option>)}
          </select>
        </Field>
        <Field label="Etiquetas (separadas por comas)"><input name="tags" placeholder="envío, calidad" className={inputCls} /></Field>
      </div>
      <Field label="Texto de la reseña" hint="Se importa como no verificada: nadie usó un enlace para escribirla.">
        <textarea name="content" required maxLength={2000} rows={4} className={inputCls} />
      </Field>
      <SubmitButton>Importar reseña</SubmitButton>
    </ActionForm>
  );
}
