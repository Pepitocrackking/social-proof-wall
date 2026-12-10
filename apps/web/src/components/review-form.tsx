"use client";
/* eslint-disable @next/next/no-img-element -- previews de blob: y logos externos */
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { motion } from "motion/react";

export type FormSpace = {
  name: string; logoUrl: string | null; headline: string; questions: string[]; brandColor: string; customerName: string | null;
};

const MAX_AVATAR = 2 * 1024 * 1024;
const MAX_IMAGE = 5 * 1024 * 1024;
const OK_TYPES = ["image/jpeg", "image/png", "image/webp"];
const inp = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[var(--brand)]/30 focus:border-[var(--brand)] dark:border-zinc-700 dark:bg-zinc-900";

function useObjectUrls(files: File[]) {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach(URL.revokeObjectURL), [urls]);
  return urls;
}

export function ReviewForm({ token, space }: { token: string; space: FormSpace }) {
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const avatarUrls = useObjectUrls(useMemo(() => (avatar ? [avatar] : []), [avatar]));
  const imageUrls = useObjectUrls(images);
  const style = { "--brand": space.brandColor } as React.CSSProperties;
  const fail = (message: string) => { setError(message); toast.error(message); };

  function pick(files: FileList | null, max: number, label: string): File[] | null {
    const list = Array.from(files ?? []);
    for (const f of list) {
      if (!OK_TYPES.includes(f.type)) { fail(`${label}: solo JPG, PNG o WebP.`); return null; }
      if (f.size > max) { fail(`${label}: máximo ${max / 1024 / 1024} MB.`); return null; }
    }
    setError(null);
    return list;
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("rating", String(rating));
    fd.delete("avatar"); fd.delete("images");
    if (avatar) fd.set("avatar", avatar);
    images.forEach((f) => fd.append("images", f));
    try {
      const res = await fetch(`/api/r/${token}`, { method: "POST", body: fd });
      const body = await res.json().catch(() => ({}));
      if (res.ok) { setDone(true); toast.success("¡Reseña enviada! Gracias por tu opinión."); return; }
      if (res.status === 410 || res.status === 404) { window.location.reload(); return; } // la página mostrará el estado real
      fail(body.message ?? "No se pudo enviar. Inténtalo de nuevo.");
    } catch {
      fail("Sin conexión. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div style={style} className="space-y-3 rounded-2xl card p-10 text-center" data-state="done">
        <motion.div initial={{ scale: 0, rotate: -180 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full text-2xl text-white" style={{ background: "var(--brand)" }}>✓</motion.div>
        <h1 className="text-xl font-semibold">¡Gracias por tu reseña!</h1>
        <p className="text-sm text-zinc-500">La recibimos y {space.name} la revisará antes de publicarla.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} style={style} className="space-y-5 rounded-2xl card p-6 sm:p-8">
      <div className="flex items-center gap-3">
        {space.logoUrl ? (
          
          <img src={space.logoUrl} alt="" className="h-12 w-12 rounded-xl object-cover" />
        ) : (
          <span className="h-12 w-12 rounded-xl" style={{ background: "var(--brand)" }} />
        )}
        <div>
          <p className="text-sm text-zinc-500">{space.name}</p>
          <h1 className="text-lg font-semibold leading-tight">{space.headline}</h1>
        </div>
      </div>

      <fieldset className="space-y-1">
        <legend className="text-sm font-medium">Tu valoración</legend>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Valoración">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} estrellas`}
              onClick={() => setRating(n)} onMouseEnter={() => setHover(n)}
              className="text-3xl leading-none transition hover:scale-125 hover:-rotate-6"
              style={{ color: n <= (hover || rating) ? "var(--brand)" : "#d4d4d8" }}>★</button>
          ))}
        </div>
      </fieldset>

      <label className="block space-y-1">
        <span className="text-sm font-medium">Tu reseña</span>
        {space.questions.length > 0 && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-zinc-500">{space.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        )}
        <textarea name="content" required maxLength={2000} rows={5} className={inp} placeholder="Escribe aquí…" />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1">
          <span className="text-sm font-medium">Tu nombre</span>
          <input name="author_name" required maxLength={120} defaultValue={space.customerName ?? ""} autoComplete="name" className={inp} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">Cargo <span className="font-normal text-zinc-400">(opcional)</span></span>
          <input name="author_role" maxLength={120} className={inp} />
        </label>
        <label className="block space-y-1 sm:col-span-2">
          <span className="text-sm font-medium">Empresa <span className="font-normal text-zinc-400">(opcional)</span></span>
          <input name="author_company" maxLength={120} autoComplete="organization" className={inp} />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1">
          <span className="text-sm font-medium">Foto de perfil <span className="font-normal text-zinc-400">(opcional)</span></span>
          <div className="flex items-center gap-3">
            {avatarUrls[0] && <img src={avatarUrls[0]} alt="Vista previa" className="h-12 w-12 rounded-full object-cover" />}
            <input type="file" accept={OK_TYPES.join(",")} aria-label="Foto de perfil" className="block w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-zinc-100 file:px-2 file:py-1.5 dark:file:bg-zinc-800"
              onChange={(e) => { const l = pick(e.target.files, MAX_AVATAR, "Foto de perfil"); if (l) setAvatar(l[0] ?? null); else e.target.value = ""; }} />
          </div>
        </div>
        <div className="space-y-1">
          <span className="text-sm font-medium">Imágenes <span className="font-normal text-zinc-400">(hasta 3, opcional)</span></span>
          <input type="file" multiple accept={OK_TYPES.join(",")} aria-label="Imágenes" className="block w-full text-xs file:mr-2 file:rounded-md file:border-0 file:bg-zinc-100 file:px-2 file:py-1.5 dark:file:bg-zinc-800"
            onChange={(e) => {
              const l = pick(e.target.files, MAX_IMAGE, "Imagen");
              if (!l) { e.target.value = ""; return; }
              if (l.length > 3) { fail("Máximo 3 imágenes."); e.target.value = ""; return; }
              setImages(l);
            }} />
          {imageUrls.length > 0 && (
            <div className="flex gap-2 pt-1">
              {imageUrls.map((u) => <img key={u} src={u} alt="Vista previa" className="h-14 w-14 rounded-md object-cover" />)}
            </div>
          )}
        </div>
      </div>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={busy}
        className="w-full rounded-lg px-4 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:shadow-lg hover:brightness-110 active:translate-y-0 disabled:opacity-60" style={{ background: "var(--brand)" }}>
        {busy ? "Enviando…" : "Enviar reseña"}
      </button>
      <p className="text-center text-xs text-zinc-400">Tu reseña se publicará tras ser revisada. Este enlace es de un solo uso.</p>
    </form>
  );
}
