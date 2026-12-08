import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 text-center dark:bg-zinc-950">
      <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-medium text-violet-700">Social Proof Wall</span>
      <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Reseñas verificadas, un enlace por compra.</h1>
      <p className="max-w-xl text-zinc-600 dark:text-zinc-400">
        Envía un enlace único a cada cliente, modera lo que escribe y muestra tu muro de reseñas en cualquier web.
      </p>
      <div className="flex gap-3">
        <Link href="/register" className="rounded-lg bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-700">Empezar gratis</Link>
        <Link href="/demo" className="rounded-lg border border-violet-300 px-5 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950">Ver demo</Link>
        <Link href="/login" className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold hover:bg-white dark:border-zinc-700 dark:hover:bg-zinc-900">Iniciar sesión</Link>
      </div>
    </main>
  );
}
