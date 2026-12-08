import { Suspense } from "react";
import type { Metadata } from "next";
import { createServiceClient } from "@/lib/supabase/server";
import { ReviewForm, type FormSpace } from "@/components/review-form";
import { TOKEN_RE } from "@/lib/public-review";

export const metadata: Metadata = {
  title: "Deja tu reseña",
  robots: { index: false, follow: false }, // los enlaces son privados
};

export default function ReviewPage({ params }: PageProps<"/r/[token]">) {
  return (
    <main className="flex flex-1 items-start justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-xl">
        <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />}>
          <Content params={params} />
        </Suspense>
      </div>
    </main>
  );
}

const MESSAGES: Record<string, { title: string; text: string }> = {
  used: { title: "Este enlace ya fue usado", text: "Cada enlace admite una sola reseña y ya se envió. ¡Gracias por tu opinión!" },
  expired: { title: "Este enlace expiró", text: "Pídele al negocio que te envíe uno nuevo." },
  revoked: { title: "Este enlace fue cancelado", text: "Pídele al negocio que te envíe uno nuevo." },
  not_found: { title: "Enlace no válido", text: "Revisa que hayas copiado la dirección completa." },
};

async function Content({ params }: { params: PageProps<"/r/[token]">["params"] }) {
  const { token } = await params;
  const db = createServiceClient();
  const status = TOKEN_RE.test(token) ? ((await db.rpc("get_review_request_status", { p_token: token })).data as string) : "not_found";

  if (status === "valid") {
    const { data } = await db.rpc("get_review_request", { p_token: token });
    const s = data?.[0];
    if (s) {
      const space: FormSpace = {
        name: s.space_name, logoUrl: s.logo_url, headline: s.headline,
        questions: Array.isArray(s.questions) ? (s.questions as string[]) : [],
        brandColor: s.brand_color, customerName: s.customer_name,
      };
      return <ReviewForm token={token} space={space} />;
    }
  }
  const m = MESSAGES[status] ?? MESSAGES.not_found;
  return (
    <div className="space-y-2 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900" data-state={status}>
      <h1 className="text-xl font-semibold">{m.title}</h1>
      <p className="text-sm text-zinc-500">{m.text}</p>
    </div>
  );
}
