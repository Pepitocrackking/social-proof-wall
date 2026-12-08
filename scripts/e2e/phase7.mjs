// E2E Fase 7: flujo de la demo pública (enviar -> aprobar en el panel -> ver en el widget).
// Requiere: Supabase local + seed, web (:3000), widget-api (:8080, CACHE_TTL corto recomendado), Chrome y playwright-core.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";

const WEB = "http://localhost:3000";
const sql = (q) => execFileSync("docker", ["exec", "supabase_db_social-proof-wall", "psql", "-U", "postgres", "-d", "postgres", "-tAc", q], { encoding: "utf8" }).trim();
const ok = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; throw new Error(m); } console.log("OK ", m); };
const NAME = `E2E7 ${Date.now() % 100000}`;
const IP = `192.0.2.${(Date.now() % 200) + 1}`;

sql("delete from rate_limit_hits where bucket in ('demo_link','submit_testimonial')");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext();
// IP simulada solo hacia la web (si se pusiera en todas las peticiones rompería el CORS del widget-api)
await ctx.route(`${WEB}/**`, (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": IP } }));
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
try {
  // Paso 1: enlace nuevo desde /demo y envío
  await page.goto(`${WEB}/demo`);
  ok(await page.locator("[data-testid=demo-email]").innerText() === "demo@socialproofwall.dev", "la demo muestra las credenciales");
  await page.getByRole("button", { name: /Generar mi enlace/ }).click();
  await page.waitForURL(/\/r\/[^/]+$/);
  const token = new URL(page.url()).pathname.split("/").pop();
  ok(sql(`select status || '|' || (expires_at is not null) from review_requests where token='${token}'`) === "pending|true", "se creó un enlace pending con caducidad");
  await page.fill("input[name=author_name]", NAME);
  await page.fill("textarea[name=content]", "Reseña de la demo, enviada por el E2E de la fase 7.");
  await page.getByRole("button", { name: /Enviar/ }).click();
  await page.waitForSelector("text=/Gracias/i");
  ok(sql(`select status from review_requests where token='${token}'`) === "used", "el enlace quedó usado tras enviar");
  ok(sql(`select status from testimonials where author_name='${NAME}'`) === "pending", "la reseña llega como pendiente");
  await page.goto(`${WEB}/r/${token}`);
  ok(await page.getByText(/ya (fue|se) us/i).count() > 0 || (await page.content()).includes("usado"), "reabrir el enlace muestra 'usado'");

  // Paso 2: aprobar desde el panel real con la cuenta demo
  await page.goto(`${WEB}/login`);
  await page.fill("input[name=email]", "demo@socialproofwall.dev");
  await page.fill("input[name=password]", "demo-password-123");
  await page.getByRole("button", { name: /Iniciar sesi|Entrar/ }).click();
  await page.waitForURL(/\/dashboard/);
  await page.goto(`${WEB}/dashboard/spaces/20000000-0000-0000-0000-00000000d3a0/inbox`);
  const card = page.locator("li, article").filter({ hasText: NAME }).first();
  await card.waitFor();
  await card.getByRole("button", { name: /Aprobar/ }).click();
  await page.waitForFunction((n) => !document.body.innerText.includes(n), NAME);
  ok(sql(`select status from testimonials where author_name='${NAME}'`) === "approved", "el admin aprobó la reseña desde el panel");

  // Paso 3: aparece en el widget de /demo (caché del widget-api: reintentar)
  let seen = false;
  for (let i = 0; i < 16 && !seen; i++) {
    await page.goto(`${WEB}/demo`);
    await page.waitForSelector("[data-spw] >> figure", { timeout: 15000 });
    seen = (await page.locator("[data-spw] >> .grid").innerText()).includes(NAME);
    if (!seen) await page.waitForTimeout(2500);
  }
  ok(seen, "la reseña aprobada aparece en el widget embebido de /demo");
  await page.goto(`${WEB}/wall/aurora`);
  ok((await page.content()).includes(NAME), "y en la página pública del muro");

  // Límite de enlaces por IP: 5 por ventana (ya se usó 1)
  const codes = [];
  for (let i = 0; i < 5; i++) {
    await page.goto(`${WEB}/demo`);
    await page.getByRole("button", { name: /Generar mi enlace/ }).click();
    await page.waitForTimeout(1500);
    codes.push(/\/r\//.test(page.url()) ? "ok" : "limit");
  }
  ok(codes.slice(0, 4).every((c) => c === "ok") && codes[4] === "limit", "el 6º enlace desde la misma IP se rechaza: " + codes.join(","));
  ok(await page.locator("p[role=alert]").innerText().then((t) => /demasiados/i.test(t)), "se muestra el aviso de límite");
  ok(errors.length === 0, "sin errores de JS en la página (" + errors.join("; ") + ")");
} catch (e) { console.error(e.message); await page.screenshot({ path: "fail-phase7.png" }); process.exitCode = 1; }
await browser.close();
sql("delete from rate_limit_hits where bucket in ('demo_link','submit_testimonial')");
sql("delete from testimonials where author_name like 'E2E7 %'");
sql("delete from review_requests where purchase_ref='DEMO'");
