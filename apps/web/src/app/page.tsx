import Link from "next/link";
import { AnimatedText, RotatingWord } from "@/components/animated-text";

const STEPS = [
  { icon: "🔗", title: "Envía el enlace", text: "Un enlace único por compra: una sola reseña por cliente.", bar: "from-violet-500 to-fuchsia-500" },
  { icon: "✅", title: "Modera", text: "Aprueba, destaca y etiqueta lo que escriben tus clientes.", bar: "from-fuchsia-500 to-amber-400" },
  { icon: "✨", title: "Muestra tu muro", text: "Pega una línea de código y aparece en cualquier web.", bar: "from-cyan-400 to-violet-500" },
];

const EXAMPLES = [
  "Llegó antes de lo esperado y muy bien empacado.",
  "La atención fue rápida y amable. Repetiré.",
  "La calidad superó lo que esperaba.",
  "Me explicaron todo con paciencia.",
  "Fácil de pedir y sin sorpresas.",
  "El detalle de la nota me encantó.",
];

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-10 px-6 py-14 text-center">
      <div className="stagger flex flex-col items-center gap-6">
        <span className="rise rounded-full bg-violet-100 px-3 py-1 text-xs font-medium text-violet-700">Social Proof Wall</span>
        <h1 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-6xl">
          <AnimatedText text="Reseñas verificadas, un enlace por compra." />
        </h1>
        <p className="rise text-xl">Muéstralas en tu <RotatingWord words={["tienda online", "página web", "landing", "portafolio"]} /></p>
        <p className="rise max-w-xl text-zinc-700 dark:text-zinc-300">
          Envía un enlace único a cada cliente, modera lo que escribe y muestra tu muro de reseñas en cualquier web.
        </p>
        <div className="rise flex flex-wrap justify-center gap-3">
          <Link href="/register" className="btn-primary rounded-lg px-5 py-2.5 text-sm font-semibold">Empezar gratis</Link>
          <Link href="/demo" className="btn-soft rounded-lg px-5 py-2.5 text-sm font-semibold">Ver demo</Link>
          <Link href="/login" className="btn-soft tone-sky rounded-lg px-5 py-2.5 text-sm font-semibold">Iniciar sesión</Link>
        </div>
      </div>

      <ul className="stagger grid w-full max-w-4xl gap-4 sm:grid-cols-3">
        {STEPS.map((s) => (
          <li key={s.title} className="card card-hover overflow-hidden rounded-2xl text-left">
            <div className={`h-1.5 bg-gradient-to-r ${s.bar}`} />
            <div className="space-y-1 p-5">
              <p className="text-2xl" aria-hidden>{s.icon}</p>
              <h2 className="font-semibold">{s.title}</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">{s.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="w-full max-w-4xl space-y-3" aria-label="Ejemplo de muro">
        <p className="text-xs uppercase tracking-widest text-zinc-600 dark:text-zinc-400">Así puede verse tu muro (textos de ejemplo)</p>
        <div className="marquee">
          <div>
            {[...EXAMPLES, ...EXAMPLES].map((text, i) => (
              <figure key={i} aria-hidden={i >= EXAMPLES.length} className="card mr-4 w-60 shrink-0 rounded-2xl p-4 text-left">
                <p className="text-amber-500" aria-label="5 estrellas">★★★★★</p>
                <p className="text-sm">{text}</p>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
