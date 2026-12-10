import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AnimatedText } from "@/components/animated-text";
import { createClient } from "@supabase/supabase-js";

/** Vista pública del muro: lee SOLO la vista `widget_testimonials` (aprobadas) con la anon key. */
export default function WallPage(props: PageProps<"/wall/[slug]">) {
  return (
    <Suspense fallback={<p className="p-10 text-sm text-zinc-500">Cargando reseñas…</p>}>
      <Wall {...props} />
    </Suspense>
  );
}

async function Wall({ params, searchParams }: PageProps<"/wall/[slug]">) {
  const { slug } = await params;
  const { tag } = await searchParams;
  if (!/^[a-z0-9][a-z0-9-]{1,38}$/.test(slug)) notFound();
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  const { data } = await supabase
    .from("widget_testimonials").select("*").eq("space_slug", slug)
    .order("is_featured", { ascending: false }).order("created_at", { ascending: false });
  const rows = data ?? [];
  const tags = [...new Set(rows.flatMap((r) => r.tags as string[]))].sort();
  const activeTag = typeof tag === "string" ? tag : null;
  const shown = activeTag ? rows.filter((r) => (r.tags as string[]).includes(activeTag)) : rows;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight"><AnimatedText text="Lo que dicen nuestros clientes" /></h1>
      {!!tags.length && (
        <nav className="flex flex-wrap gap-2" aria-label="Etiquetas">
          <a href={`/wall/${slug}`} className={`${!activeTag ? "btn-primary" : "btn-soft"} rounded-full px-3 py-1 text-xs`}>Todas</a>
          {tags.map((t) => (
            <a key={t} href={`/wall/${slug}?tag=${encodeURIComponent(t)}`} className={`${activeTag === t ? "btn-primary" : "btn-soft"} rounded-full px-3 py-1 text-xs`}>{t}</a>
          ))}
        </nav>
      )}
      {!shown.length ? (
        <p className="text-sm text-zinc-500">Todavía no hay reseñas aprobadas.</p>
      ) : (
        <ul className="stagger columns-1 gap-4 sm:columns-2 lg:columns-3">
          {shown.map((r) => (
            <li key={r.id} data-testid="wall-item" className="card card-hover mb-4 break-inside-avoid space-y-2 rounded-2xl p-4">
              <p className="text-amber-500" aria-label={`${r.rating} estrellas`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</p>
              <p className="text-sm">{r.content}</p>
              <p className="text-sm font-medium">
                {r.author_name}
                {r.verified && <span className="ml-2 text-xs font-normal text-emerald-700">✓ Verificada</span>}
                {r.is_featured && <span className="ml-2 text-xs font-normal text-amber-700">★ Destacada</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
