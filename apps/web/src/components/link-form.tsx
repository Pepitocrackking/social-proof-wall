"use client";
import { ActionForm, Field, SubmitButton, inputCls } from "@/components/ui";
import { createReviewRequest } from "@/app/dashboard/space-actions";

export function LinkForm({ spaceId }: { spaceId: string }) {
  return (
    <ActionForm action={createReviewRequest} className="space-y-4">
      <input type="hidden" name="space_id" value={spaceId} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nombre del cliente" hint="Opcional. Se muestra en su formulario."><input name="customer_name" maxLength={120} className={inputCls} /></Field>
        <Field label="Email del cliente" hint="Opcional. Solo para tu referencia."><input name="customer_email" type="email" className={inputCls} /></Field>
        <Field label="Ref. de compra / proyecto" hint="Opcional."><input name="purchase_ref" maxLength={120} className={inputCls} /></Field>
        <Field label="Expira en">
          <select name="expiry" defaultValue="30" className={inputCls}>
            <option value="7">7 días</option>
            <option value="30">30 días</option>
            <option value="90">90 días</option>
            <option value="never">Sin expiración</option>
          </select>
        </Field>
      </div>
      <SubmitButton>Generar enlace</SubmitButton>
    </ActionForm>
  );
}
