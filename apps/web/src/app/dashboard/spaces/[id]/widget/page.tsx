import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { WidgetCustomizer } from "@/components/widget-customizer";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function WidgetPage({ params }: PageProps<"/dashboard/spaces/[id]/widget">) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  await requireOrg();
  const supabase = await createClient();
  const { data: space } = await supabase.from("spaces").select("id, name, slug, brand_color").eq("id", id).maybeSingle();
  if (!space) notFound();
  const { data: rows } = await supabase.from("testimonials").select("tags").eq("space_id", id).eq("status", "approved");
  const tags = [...new Set((rows ?? []).flatMap((r) => r.tags as string[]))].sort();

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link href={`/dashboard/spaces/${space.id}`} className="text-sm text-zinc-500 hover:underline">← {space.name}</Link>
        <h1 className="text-2xl font-semibold tracking-tight">Widget embebible</h1>
        <p className="text-sm text-zinc-500">Personaliza el muro de reseñas aprobadas y copia el código para pegarlo en cualquier web.</p>
      </div>
      <WidgetCustomizer
        space={space.slug}
        defaultColor={space.brand_color}
        tags={tags}
        apiUrl={process.env.NEXT_PUBLIC_WIDGET_API_URL ?? "http://localhost:8080"}
        siteUrl={process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}
      />
    </div>
  );
}
