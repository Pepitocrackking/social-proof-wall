import Link from "next/link";
import { redirect } from "next/navigation";
import { SpaceForm } from "@/components/space-form";
import { canAdmin, requireOrg } from "@/lib/auth";
import { createSpace } from "../../space-actions";

export const metadata = { title: "Nuevo space · Social Proof Wall" };

export default async function NewSpacePage() {
  const org = await requireOrg();
  if (!canAdmin(org)) redirect("/dashboard");
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/dashboard" className="text-sm text-zinc-500 hover:underline">← Volver</Link>
      <h1 className="text-2xl font-semibold tracking-tight">Nuevo space</h1>
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <SpaceForm action={createSpace} submitLabel="Crear space" />
      </div>
    </div>
  );
}
