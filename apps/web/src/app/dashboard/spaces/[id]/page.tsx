import Link from "next/link";
import { notFound } from "next/navigation";
import { canAdmin, requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SpaceForm } from "@/components/space-form";
import { LinkForm } from "@/components/link-form";
import { CopyButton } from "@/components/copy-button";
import { ActionButtonForm, PendingButton } from "@/components/action-button";
import { revokeReviewRequest, updateSpace } from "../../space-actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isPast = (iso: string | null) => !!iso && new Date(iso).getTime() < Date.now();
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export default async function SpacePage({ params }: PageProps<"/dashboard/spaces/[id]">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const org = await requireOrg();
  const supabase = await createClient();
  const { data: space } = await supabase.from("spaces").select("*").eq("id", id).maybeSingle();
  if (!space) notFound();
  const { data: requests } = await supabase
    .from("review_requests")
    .select("id, token, customer_name, purchase_ref, status, expires_at, used_at, created_at")
    .eq("space_id", id)
    .order("created_at", { ascending: false })
    .limit(50);
  const statusOf = (r: NonNullable<typeof requests>[number]): keyof typeof label =>
    r.status === "pending" && isPast(r.expires_at) ? "expired" : (r.status as keyof typeof label);
  const label = { pending: "Pendiente", used: "Usado", revoked: "Revocado", expired: "Expirado" } as const;
  const color = {
    pending: "bg-amber-100 text-amber-800", used: "bg-emerald-100 text-emerald-800",
    revoked: "bg-zinc-200 text-zinc-700", expired: "bg-red-100 text-red-800",
  } as const;

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <Link href="/dashboard" className="text-sm text-zinc-500 hover:underline">← Spaces</Link>
        <h1 className="text-2xl font-semibold tracking-tight">{space.name}</h1>
        <p className="text-sm text-zinc-500">/{space.slug}</p>
      </div>

      <Link href={`/dashboard/spaces/${space.id}/inbox`} className="btn-soft flex items-center justify-between rounded-2xl p-4 text-sm font-medium">
        <span>Moderar reseñas (aprobar, archivar, destacar, etiquetar, importar)</span><span>→</span>
      </Link>
      <Link href={`/dashboard/spaces/${space.id}/widget`} className="btn-soft flex items-center justify-between rounded-2xl p-4 text-sm font-medium">
        <span>Widget embebible: personalizar y copiar el código</span><span>→</span>
      </Link>

      <section className="space-y-4 rounded-2xl card p-6">
        <h2 className="text-lg font-semibold">Generar enlace de reseña</h2>
        <p className="text-sm text-zinc-500">Un enlace = una compra = una reseña. Tras enviarse, el enlace queda usado.</p>
        <LinkForm spaceId={space.id} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Enlaces</h2>
        {!requests?.length ? (
          <p className="text-sm text-zinc-500">Todavía no has generado enlaces.</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl card">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-zinc-500">
                <tr><th className="p-3">Cliente / ref.</th><th className="p-3">Estado</th><th className="p-3">Expira</th><th className="p-3" /></tr>
              </thead>
              <tbody>
                {requests.map((r) => {
                  const st = statusOf(r);
                  const url = `${SITE}/r/${r.token}`;
                  return (
                    <tr key={r.id} className="border-t border-zinc-100 dark:border-zinc-800">
                      <td className="p-3">{r.customer_name ?? "—"}{r.purchase_ref && <span className="ml-2 text-xs text-zinc-500">{r.purchase_ref}</span>}</td>
                      <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${color[st]}`}>{label[st]}</span></td>
                      <td className="p-3 text-zinc-500">{r.expires_at ? new Date(r.expires_at).toLocaleDateString("es") : "Nunca"}</td>
                      <td className="flex justify-end gap-2 p-3">
                        {st === "pending" && <CopyButton text={url} label="Copiar enlace" message="Enlace copiado. ¡Envíaselo a tu cliente!" />}
                        {st === "pending" && canAdmin(org) && (
                          <ActionButtonForm action={revokeReviewRequest}
                            confirm={{ title: "¿Revocar este enlace?", text: "Tu cliente ya no podrá dejar su reseña con él.", label: "Sí, revocar" }}>
                            <input type="hidden" name="id" value={r.id} />
                            <PendingButton className="btn-soft tone-red rounded-md px-2 py-1 text-xs">Revocar</PendingButton>
                          </ActionButtonForm>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canAdmin(org) && (
        <section className="space-y-4 rounded-2xl card p-6">
          <h2 className="text-lg font-semibold">Ajustes del space</h2>
          <SpaceForm
            action={updateSpace}
            submitLabel="Guardar cambios"
            space={{ ...space, questions: Array.isArray(space.questions) ? (space.questions as string[]) : [] }}
          />
        </section>
      )}
    </div>
  );
}
