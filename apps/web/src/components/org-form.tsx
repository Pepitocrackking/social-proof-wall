"use client";
import { useState } from "react";
import { ActionForm, Field, SubmitButton, inputCls } from "@/components/ui";
import { createOrganization } from "@/app/auth-actions";
import { slugify } from "@/lib/validation";

export function OrgForm() {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  return (
    <ActionForm action={createOrganization}>
      <Field label="Nombre de tu negocio">
        <input name="name" required minLength={2} maxLength={80} value={name} className={inputCls}
          onChange={(e) => { setName(e.target.value); if (!touched) setSlug(slugify(e.target.value)); }} />
      </Field>
      <Field label="Identificador" hint="Minúsculas, números y guiones.">
        <input name="slug" required pattern="[a-z0-9][a-z0-9\-]{1,38}" value={slug} className={inputCls}
          onChange={(e) => { setTouched(true); setSlug(e.target.value); }} />
      </Field>
      <SubmitButton className="w-full">Crear organización</SubmitButton>
    </ActionForm>
  );
}
