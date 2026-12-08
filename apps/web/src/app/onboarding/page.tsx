import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { OrgForm } from "@/components/org-form";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Crea tu organización · Social Proof Wall" };

export default function OnboardingPage() {
  return (
    <AuthCard title="Crea tu organización" subtitle="Tu negocio, tu muro. Podrás cambiarlo después.">
      <Suspense fallback={<p className="text-sm text-zinc-500">Cargando…</p>}>
        <Gate />
      </Suspense>
    </AuthCard>
  );
}

// Si el usuario ya tiene organización, no repite el onboarding.
async function Gate() {
  const user = await requireUser();
  const supabase = await createClient();
  const { count } = await supabase.from("memberships").select("org_id", { count: "exact", head: true }).eq("user_id", user.id);
  if (count) redirect("/dashboard");
  return <OrgForm />;
}
