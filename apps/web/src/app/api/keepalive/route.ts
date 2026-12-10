import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

/**
 * La llama el cron diario de Vercel (vercel.json). Supabase gratis pausa los proyectos
 * con poca actividad durante 7 días; estas lecturas cuentan como actividad.
 * Solo lee la vista pública con la anon key.
 */
export async function GET() {
  await connection(); // nunca prerenderizar: cada llamada debe llegar a la base de datos
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  });
  for (let i = 0; i < 5; i++) {
    const { error } = await supabase.from("widget_testimonials").select("id").limit(1);
    if (error) return Response.json({ ok: false }, { status: 503 });
  }
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
