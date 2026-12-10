import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { ActionForm, Field, SubmitButton, inputCls } from "@/components/ui";
import { signUp } from "../auth-actions";

export const metadata = { title: "Crear cuenta · Social Proof Wall" };

export default function RegisterPage() {
  return (
    <AuthCard title="Crea tu cuenta" subtitle="Empieza a recoger reseñas verificadas.">
      <ActionForm action={signUp}>
        <Field label="Email"><input name="email" type="email" autoComplete="email" required className={inputCls} /></Field>
        <Field label="Contraseña" hint="Mínimo 8 caracteres."><input name="password" type="password" autoComplete="new-password" minLength={8} required className={inputCls} /></Field>
        <SubmitButton className="w-full">Crear cuenta</SubmitButton>
      </ActionForm>
      <p className="text-center text-sm text-zinc-500">
        ¿Ya tienes cuenta? <Link href="/login" className="font-medium text-violet-700 hover:underline dark:text-violet-300">Inicia sesión</Link>
      </p>
    </AuthCard>
  );
}
