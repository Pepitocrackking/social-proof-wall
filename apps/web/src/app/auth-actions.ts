"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { flash } from "@/lib/flash";
import { SLUG_RE, slugify, str, type ActionState } from "@/lib/validation";

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd.get("email"));
  const password = str(fd.get("password"));
  if (!email || !password) return { error: "Escribe tu email y contraseña." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email o contraseña incorrectos." };
  await flash("login");
  redirect("/dashboard");
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  const email = str(fd.get("email"));
  const password = str(fd.get("password"));
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Email no válido." };
  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: error.message };
  if (!data.session) return { ok: "Revisa tu correo para confirmar la cuenta y luego inicia sesión." };
  await flash("signup");
  redirect("/onboarding");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await flash("logout");
  redirect("/login");
}

export async function createOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd.get("name"));
  const slug = str(fd.get("slug")) || slugify(name);
  if (name.length < 2 || name.length > 80) return { error: "El nombre debe tener entre 2 y 80 caracteres." };
  if (!SLUG_RE.test(slug)) return { error: "El identificador solo admite minúsculas, números y guiones (2-39)." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization", { p_name: name, p_slug: slug });
  if (error) {
    return { error: error.code === "23505" ? "Ese identificador ya está en uso." : "No se pudo crear la organización." };
  }
  await flash("org");
  redirect("/dashboard");
}
