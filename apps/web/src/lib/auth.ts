import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Org = { id: string; name: string; slug: string; role: "owner" | "admin" | "member" };

/** Usuario autenticado (validado contra Supabase Auth) o redirige a /login. */
export const requireUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return data.user;
});

/** Organización activa: la primera membresía del usuario. Sin org => /onboarding. */
export const requireOrg = cache(async (): Promise<Org> => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("role, organizations(id, name, slug)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  const org = Array.isArray(data?.organizations) ? data.organizations[0] : data?.organizations;
  if (!data || !org) redirect("/onboarding");
  return { ...org, role: data.role as Org["role"] };
});

export const canAdmin = (org: Org) => org.role === "owner" || org.role === "admin";
