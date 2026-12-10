import Link from "next/link";
import { notFound } from "next/navigation";
import { canAdmin, requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ImportForm } from "@/components/import-form";
import { ActionButtonForm, PendingButton } from "@/components/action-button";
import { deleteTestimonial, saveTags, setTestimonialStatus, setVerified, toggleFeatured } from "../../../moderation-actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TABS = [
  { key: "pending", label: "Pendientes" },
  { key: "approved", label: "Aprobadas" },
  { key: "archived", label: "Archivadas" },
] as const;
type Tab = (typeof TABS)[number]["key"];
const ORIGIN: Record<string, string> = { whatsapp: "WhatsApp", google_maps: "Google Maps", email: "Email", other: "Otro" };
const btn = "btn-soft rounded-md px-2.5 py-1 text-xs font-medium";

export default async function InboxPage({ params, searchParams }: PageProps<"/dashboard/spaces/[id]/inbox">) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const tab: Tab = TABS.some((t) => t.key === sp.tab) ? (sp.tab as Tab) : "pending";
  const org = await requireOrg();
  const supabase = await createClient();
  const { data: space } = await supabase.from("spaces").select("id, name, slug").eq("id", id).maybeSingle();
  if (!space) notFound();

  const { data: all } = await supabase
    .from("testimonials")
    .select("id, status, is_featured, verified, source, imported_from, author_name, author_role, author_company, author_avatar_url, rating, content, tags, created_at, testimonial_media(kind, url)")
    .eq("space_id", id)
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false });
  const rows = all ?? [];
  const counts = Object.fromEntries(TABS.map((t) => [t.key, rows.filter((r) => r.status === t.key).length]));
  const items = rows.filter((r) => r.status === tab);
  const admin = canAdmin(org);

  const Hidden = ({ t }: { t: { id: string } }) => (
    <>
      <input type="hidden" name="id" value={t.id} />
      <input type="hidden" name="space_id" value={space.id} />
    </>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link href={`/dashboard/spaces/${space.id}`} className="text-sm text-zinc-500 hover:underline">← {space.name}</Link>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Moderación</h1>
          <Link href={`/wall/${space.slug}`} target="_blank" className="text-sm text-violet-600 hover:underline">Ver muro público ↗</Link>
        </div>
      </div>

      <nav className="flex gap-1 border-b border-zinc-200 dark:border-zinc-800" aria-label="Estado">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/dashboard/spaces/${space.id}/inbox?tab=${t.key}`}
            aria-current={t.key === tab ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${t.key === tab ? "border-violet-500 text-violet-700 dark:text-violet-300" : "border-transparent text-zinc-600 hover:border-violet-300 hover:text-violet-700 dark:text-zinc-400 dark:hover:text-violet-200"}`}
          >
            {t.label} <span className="ml-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">{counts[t.key]}</span>
          </Link>
        ))}
      </nav>

      {!items.length ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500 dark:border-zinc-700">No hay reseñas en esta bandeja.</p>
      ) : (
        <ul className="stagger space-y-4">
          {items.map((t) => (
            <li key={t.id} data-testid="testimonial" className="space-y-3 rounded-2xl card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{t.author_name}
                    <span className="ml-2 text-sm text-amber-500" aria-label={`${t.rating} estrellas`}>{"★".repeat(t.rating)}{"☆".repeat(5 - t.rating)}</span>
                  </p>
                  <p className="text-xs text-zinc-500">
                    {[t.author_role, t.author_company].filter(Boolean).join(" · ")}{(t.author_role || t.author_company) && " · "}
                    {new Date(t.created_at).toLocaleDateString("es")}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {t.verified
                    ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-medium text-emerald-800">Verificada</span>
                    : <span className="rounded-full bg-zinc-200 px-2 py-0.5 font-medium text-zinc-700">No verificada</span>}
                  {t.source === "imported" && <span className="rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-800">Importada · {ORIGIN[t.imported_from ?? "other"]}</span>}
                  {t.is_featured && <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">Destacada</span>}
                </div>
              </div>
              <p className="whitespace-pre-wrap text-sm">{t.content}</p>
              {!!t.testimonial_media?.length && (
                <div className="flex gap-2">
                  {t.testimonial_media.map((m) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={m.url} href={m.url} target="_blank"><img src={m.url} alt="Evidencia" className="h-16 w-16 rounded-lg object-cover" /></a>
                  ))}
                </div>
              )}
              {admin && (
                <div className="space-y-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
                  <ActionButtonForm action={saveTags} className="flex items-center gap-2">
                    <Hidden t={t} />
                    <input name="tags" defaultValue={t.tags.join(", ")} placeholder="Etiquetas: envío, calidad…" aria-label="Etiquetas"
                      className="w-full max-w-sm rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-900" />
                    <PendingButton className={btn}>Guardar etiquetas</PendingButton>
                  </ActionButtonForm>
                  <div className="flex flex-wrap gap-2">
                    {t.status !== "approved" && (
                      <ActionButtonForm action={setTestimonialStatus}><Hidden t={t} /><input type="hidden" name="status" value="approved" />
                        <PendingButton className={`${btn} tone-green`}>Aprobar</PendingButton></ActionButtonForm>
                    )}
                    {t.status !== "archived" && (
                      <ActionButtonForm action={setTestimonialStatus}><Hidden t={t} /><input type="hidden" name="status" value="archived" />
                        <PendingButton className={btn}>Archivar</PendingButton></ActionButtonForm>
                    )}
                    {t.status !== "pending" && (
                      <ActionButtonForm action={setTestimonialStatus}><Hidden t={t} /><input type="hidden" name="status" value="pending" />
                        <PendingButton className={btn}>Volver a pendiente</PendingButton></ActionButtonForm>
                    )}
                    {t.status === "approved" && (
                      <ActionButtonForm action={toggleFeatured}><Hidden t={t} /><input type="hidden" name="value" value={String(!t.is_featured)} />
                        <PendingButton className={`${btn} tone-amber`}>{t.is_featured ? "Quitar destacada" : "Destacar"}</PendingButton></ActionButtonForm>
                    )}
                    {t.source === "imported" && (
                      <ActionButtonForm action={setVerified}><Hidden t={t} /><input type="hidden" name="value" value={String(!t.verified)} />
                        <PendingButton className={`${btn} tone-sky`}>{t.verified ? "Quitar verificación" : "Marcar verificada"}</PendingButton></ActionButtonForm>
                    )}
                    <ActionButtonForm action={deleteTestimonial} className="ml-auto"
                      confirm={{ title: "¿Eliminar esta reseña?", text: "Se borra para siempre y desaparece del muro.", label: "Sí, eliminar" }}><Hidden t={t} />
                      <PendingButton className={`${btn} tone-red`}>Eliminar</PendingButton></ActionButtonForm>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {admin && (
        <section className="space-y-4 rounded-2xl card p-6">
          <h2 className="text-lg font-semibold">Importar reseña manualmente</h2>
          <p className="text-sm text-zinc-500">Para opiniones que llegaron por WhatsApp, Google Maps o email. Entra como pendiente y sin verificar.</p>
          <ImportForm spaceId={space.id} />
        </section>
      )}
    </div>
  );
}
