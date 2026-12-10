import Link from "next/link";
import { requireOrg, canAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Panel · Social Proof Wall" };

export default async function DashboardPage() {
  const org = await requireOrg();
  const supabase = await createClient();
  const { data: spaces } = await supabase.from("spaces").select("id, name, slug, brand_color, logo_url").order("created_at");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-gradient text-2xl font-bold tracking-tight">Spaces</h1>
          <p className="text-sm text-zinc-500">Cada space es un muro de reseñas con su propio formulario y widget.</p>
        </div>
        {canAdmin(org) && (
          <Link href="/dashboard/spaces/new" className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold">Nuevo space</Link>
        )}
      </div>
      {!spaces?.length ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-10 text-center text-sm text-zinc-500 dark:border-zinc-700">
          Aún no tienes spaces. Crea el primero para generar enlaces de reseña.
        </div>
      ) : (
        <ul className="stagger grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {spaces.map((s) => (
            <li key={s.id}>
              <Link href={`/dashboard/spaces/${s.id}`} className="card card-hover flex items-center gap-3 rounded-2xl p-4">
                {s.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={s.logo_url} alt="" className="h-10 w-10 rounded-lg object-cover" />
                ) : (
                  <span className="h-10 w-10 rounded-lg" style={{ background: s.brand_color }} />
                )}
                <span>
                  <span className="block font-medium">{s.name}</span>
                  <span className="block text-xs text-zinc-500">/{s.slug}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
