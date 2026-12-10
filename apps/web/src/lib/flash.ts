import { cookies } from "next/headers";
import type { FlashKey } from "./flash-messages";

/** Llamar en una Server Action justo antes de redirect(). */
export async function flash(key: FlashKey) {
  (await cookies()).set("flash", key, { maxAge: 30, path: "/", sameSite: "lax" });
}
