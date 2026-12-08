import { Suspense } from "react";
import Link from "next/link";
import { DemoWidget } from "@/components/demo-widget";
import { DemoLinkForm } from "./demo-link-form";

export const metadata = { title: "Demo — Social Proof Wall" };

const SPACE = process.env.DEMO_SPACE_SLUG ?? "aurora";
const API = process.env.NEXT_PUBLIC_WIDGET_API_URL ?? "http://localhost:8080";
const DEMO_EMAIL = process.env.NEXT_PUBLIC_DEMO_EMAIL ?? "demo@socialproofwall.dev";
const DEMO_PASSWORD = process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? "demo-password-123";

export default function DemoPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-10 px-4 py-12">
      <header className="space-y-3 text-center">
        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-medium text-violet-700">Demo interactiva</span>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Pruébalo en 3 pasos</h1>
        <p className="mx-auto max-w-2xl text-zinc-600 dark:text-zinc-400">
          Envía una reseña con un enlace de un solo uso, apruébala desde el panel y mira cómo aparece en el muro embebible.
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">1 · Envía una reseña</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Generamos un enlace nuevo para ti. Cada enlace sirve para <strong>una sola reseña</strong>: al enviarla queda usado.
        </p>
        <DemoLinkForm />
      </section>

      <section className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">2 · Apruébala en el panel</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Entra con la cuenta de demo, abre <em>Estudio Aurora → Bandeja</em> y aprueba tu reseña. Las reseñas nuevas llegan como <em>pendientes</em>.
        </p>
        <dl className="grid gap-1 text-sm sm:grid-cols-[100px_1fr]">
          <dt className="text-zinc-500">Email</dt>
          <dd><code data-testid="demo-email">{DEMO_EMAIL}</code></dd>
          <dt className="text-zinc-500">Contraseña</dt>
          <dd><code data-testid="demo-password">{DEMO_PASSWORD}</code></dd>
        </dl>
        <Link href="/login" className="inline-block rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800">Ir al panel</Link>
        <p className="text-xs text-zinc-500">Cuenta pública compartida: no escribas datos personales reales.</p>
      </section>

      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
        <h2 className="text-lg font-semibold">3 · Míralo en el muro</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Este es el widget real (<code>embed.js</code>, Shadow DOM) que pegarías en cualquier web. Tras aprobar, tarda hasta ~1 min en refrescarse por la caché.
          También puedes verlo en <Link href={`/wall/${SPACE}`} className="underline">la página pública del muro</Link>.
        </p>
        <Suspense fallback={<p className="text-sm text-zinc-500">Cargando widget…</p>}>
          <DemoWidget space={SPACE} apiUrl={API} color="#6d28d9" />
        </Suspense>
      </section>
    </main>
  );
}
