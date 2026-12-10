"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createServiceClient } from "@/lib/supabase/server";
import { clientIp } from "@/lib/public-review";
import { flash } from "@/lib/flash";

export type DemoState = { error?: string } | undefined;

/**
 * Crea un enlace de reseña NUEVO (1 enlace = 1 reseña) en el space de la demo y lleva al visitante a /r/:token.
 * Límite por IP independiente del de envío: 5 enlaces / 10 min. El enlace caduca en 1 día.
 */
export async function createDemoLink(): Promise<DemoState> {
  const slug = process.env.DEMO_SPACE_SLUG ?? "aurora";
  const db = createServiceClient();

  const ip = clientIp(await headers());
  const { data: rl, error: rlErr } = await db.rpc("check_rate_limit", {
    p_bucket: "demo_link", p_key: ip, p_limit: 5, p_window: "10 minutes",
  });
  if (rlErr || !rl?.[0]) return { error: "No se pudo generar el enlace. Inténtalo de nuevo." };
  if (!rl[0].allowed) return { error: `Has pedido demasiados enlaces. Espera ${Math.ceil(rl[0].retry_after_seconds / 60)} min.` };

  const { data: space } = await db.from("spaces").select("id, org_id").eq("slug", slug).maybeSingle();
  if (!space) return { error: "La demo no está disponible ahora mismo." };

  const { data: req, error } = await db
    .from("review_requests")
    .insert({
      org_id: space.org_id,
      space_id: space.id,
      customer_name: "Visitante de la demo",
      purchase_ref: "DEMO",
      expires_at: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    })
    .select("token")
    .single();
  if (error || !req) return { error: "No se pudo generar el enlace. Inténtalo de nuevo." };
  await flash("demo");
  redirect(`/r/${req.token}`);
}
