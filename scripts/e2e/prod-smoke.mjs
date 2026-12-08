// Smoke E2E sobre la URL pública (demo completa: enviar -> aprobar -> ver en el widget).
// Uso: WEB=https://... SUPABASE_URL=https://<ref>.supabase.co SUPABASE_SERVICE_ROLE_KEY=... node scripts/e2e/prod-smoke.mjs
// (la service role solo se usa para limpiar los datos de prueba al final)
import { chromium } from "playwright-core";

const WEB = process.env.WEB ?? "https://social-proof-wall.vercel.app";
const SB = process.env.SUPABASE_URL, SRK = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SPACE = "20000000-0000-0000-0000-00000000d3a0";
const NAME = `E2E7 ${Date.now() % 100000}`;
const ok = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; throw new Error(m); } console.log("OK ", m); };

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await (await browser.newContext()).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.goto(`${WEB}/demo`);
  await page.waitForSelector("[data-spw] >> figure", { timeout: 30000 });
  ok(true, "/demo carga y el widget real pinta reseñas desde la API pública");
  await page.getByRole("button", { name: /Generar mi enlace/ }).click();
  await page.waitForURL(/\/r\/[^/]+$/, { timeout: 30000 });
  const url = page.url();
  await page.fill("input[name=author_name]", NAME);
  await page.fill("textarea[name=content]", "Reseña de prueba del smoke E2E en producción.");
  await page.getByRole("button", { name: /Enviar/ }).click();
  await page.waitForSelector("text=/Gracias/i", { timeout: 30000 });
  ok(true, "enlace nuevo → reseña enviada");
  await page.goto(url);
  ok((await page.content()).includes("usado"), "el mismo enlace ya no sirve");

  await page.goto(`${WEB}/login`);
  await page.fill("input[name=email]", "demo@socialproofwall.dev");
  await page.fill("input[name=password]", "demo-password-123");
  await page.getByRole("button", { name: /Iniciar sesi|Entrar/ }).click();
  await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  await page.goto(`${WEB}/dashboard/spaces/${SPACE}/inbox`);
  const card = page.locator("li, article").filter({ hasText: NAME }).first();
  await card.waitFor({ timeout: 30000 });
  await card.getByRole("button", { name: /Aprobar/ }).click();
  await page.waitForFunction((n) => !document.body.innerText.includes(n), NAME, { timeout: 30000 });
  ok(true, "aprobada desde el panel");

  let seen = false;
  for (let i = 0; i < 20 && !seen; i++) {
    await page.goto(`${WEB}/demo`);
    await page.waitForSelector("[data-spw] >> figure", { timeout: 30000 });
    seen = (await page.locator("[data-spw] >> .grid").innerText()).includes(NAME);
    if (!seen) await page.waitForTimeout(5000);
  }
  ok(seen, "la reseña aparece en el widget (caché ≤30 s + max-age 60 s)");
  await page.goto(`${WEB}/wall/aurora`);
  ok((await page.content()).includes(NAME), "y en /wall/aurora");
  ok(errors.length === 0, "sin errores de JS (" + errors.join("; ") + ")");
} catch (e) { console.error(e.message); await page.screenshot({ path: "fail-prod.png" }); process.exitCode = 1; }
await browser.close();
if (SB && SRK) {
  const h = { apikey: SRK, Authorization: `Bearer ${SRK}` };
  await fetch(`${SB}/rest/v1/testimonials?author_name=like.E2E7%25`, { method: "DELETE", headers: h });
  await fetch(`${SB}/rest/v1/review_requests?purchase_ref=eq.DEMO`, { method: "DELETE", headers: h });
  console.log("limpieza de datos de prueba hecha");
}
