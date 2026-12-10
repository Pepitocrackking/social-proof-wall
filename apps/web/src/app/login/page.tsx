import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { ActionForm, Field, SubmitButton, inputCls } from "@/components/ui";
import { signIn } from "../auth-actions";

export const metadata = { title: "Iniciar sesión · Social Proof Wall" };

export default function LoginPage() {
  return (
    <AuthCard title="Iniciar sesión" subtitle="Accede al panel de tu muro de reseñas.">
      <ActionForm action={signIn}>
        <Field label="Email"><input name="email" type="email" autoComplete="email" required className={inputCls} /></Field>
        <Field label="Contraseña"><input name="password" type="password" autoComplete="current-password" required className={inputCls} /></Field>
        <SubmitButton className="w-full">Entrar</SubmitButton>
      </ActionForm>
      <p className="text-center text-sm text-zinc-500">
        ¿No tienes cuenta? <Link href="/register" className="font-medium text-violet-700 hover:underline dark:text-violet-300">Regístrate</Link>
      </p>
    </AuthCard>
  );
}
