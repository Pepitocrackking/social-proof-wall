import "server-only";

export const LIMITS = {
  avatarBytes: 2 * 1024 * 1024,
  imageBytes: 5 * 1024 * 1024,
  maxImages: 3,
  rateLimit: 10,
  rateWindow: "10 minutes",
  // avatar + 3 imágenes + campos de texto + overhead multipart
  maxBodyBytes: 2 * 1024 * 1024 + 3 * 5 * 1024 * 1024 + 256 * 1024,
} as const;

export const TOKEN_RE = /^[0-9a-zA-Z_-]{8,128}$/;

export type ImageKind = { ext: "jpg" | "png" | "webp"; mime: string };

/** Detecta el tipo REAL por magic bytes (no confía en file.type ni en la extensión). */
export function sniffImage(b: Uint8Array): ImageKind | null {
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a)
    return { ext: "png", mime: "image/png" };
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP")
    return { ext: "webp", mime: "image/webp" };
  return null;
}

/**
 * IP del cliente. Detrás de un proxy/CDN que ESCRIBE x-forwarded-for (Vercel, Cloudflare, nginx)
 * se toma la primera dirección. Sin cabeceras => bucket compartido "unknown" (falla cerrado).
 * IMPORTANTE en producción: no exponer la app directamente a Internet sin un proxy que
 * sobrescriba x-forwarded-for, o la cabecera sería falsificable.
 */
export function clientIp(h: Headers): string {
  const xff = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (xff || h.get("x-real-ip") || "unknown").slice(0, 64);
}
