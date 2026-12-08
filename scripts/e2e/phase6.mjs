// E2E Fase 6. Requiere: Supabase local + seed, web (:3000, `pnpm build:web && pnpm --filter web start`),
// widget-api (:8080, con SUPABASE_ANON_KEY), Chrome y playwright-core.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { statSync } from "node:fs";

const WEB = "http://localhost:3000", API = "http://localhost:8080";
const ORG = "10000000-0000-0000-0000-00000000d3a0", SPACE = "20000000-0000-0000-0000-00000000d3a0";
const sql = (q) => execFileSync("docker", ["exec", "supabase_db_social-proof-wall", "psql", "-U", "postgres", "-d", "postgres", "-tAc", q], { encoding: "utf8" }).trim();
const ok = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; throw new Error(m); } console.log("OK ", m); };

// Web "externa" en otro origen (127.0.0.1:4000) que embebe el script con el snippet que se le pase
let snippet = "";
const ext = createServer((_, res) => { res.setHeader("content-type", "text/html; charset=utf-8"); res.end(`<!doctype html><html><body style="background:#fff;font-family:serif"><h1>Mi web externa</h1>${snippet}</body></html>`); }).listen(4000);
const tag = (attrs) => `<script src="${WEB}/embed.js" data-api="${API}" ${attrs} async></script>`;

sql("delete from testimonials where author_name like 'E2E6 %'");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"], colorScheme: "light" });
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(e.message));
const open = async (s) => { snippet = s; await page.goto("http://127.0.0.1:4000/"); };
const cards = () => page.locator("[data-spw] >> figure");
const bg = () => page.locator("[data-spw] >> .w").evaluate((e) => getComputedStyle(e).backgroundColor);
try {
  ok(statSync("packages/embed-script/dist/embed.js").size < 15 * 1024, "embed.js < 15 KB (" + (statSync("packages/embed-script/dist/embed.js").size / 1024).toFixed(1) + " KB)");

  // 1) Embed cross-origin con todas las opciones
  await open(tag(`data-space="aurora" data-theme="dark" data-radius="20" data-color="#ff0000" data-limit="3"`));
  await page.waitForSelector("[data-spw] >> figure");
  ok(await cards().count() === 3, "data-limit=3 → 3 tarjetas");
  ok(await bg() === "rgb(9, 9, 11)", "tema oscuro aplicado (" + await bg() + ")");
  ok(await page.locator("[data-spw] >> .c").first().evaluate((e) => getComputedStyle(e).borderRadius) === "20px", "data-radius=20 → borde 20px");
  ok(await page.locator("[data-spw] >> .stars").first().evaluate((e) => getComputedStyle(e).color) === "rgb(255, 0, 0)", "data-color=#ff0000 → estrellas rojas");
  ok(/\d\.\d\s*★+.*\d+ reseñas/s.test(await page.locator("[data-spw] >> .head").innerText()), "cabecera con media y total");
  ok(await page.locator("[data-spw] >> .c.f").count() >= 1, "las destacadas llevan borde de acento");
  const colW = await page.evaluate(() => getComputedStyle(document.querySelector("[data-spw]").shadowRoot.querySelector(".grid")).columnWidth);
  ok(colW === "260px", "layout Masonry por columnas CSS");
  ok(await page.locator("h1").evaluate((e) => getComputedStyle(e).fontFamily.includes("serif")), "la web anfitriona no se ve afectada por el widget");

  // 2) Tema claro y automático
  await open(tag(`data-space="aurora" data-theme="light"`)); await page.waitForSelector("[data-spw] >> figure");
  ok(await bg() === "rgb(255, 255, 255)", "tema claro");
  await open(tag(`data-space="aurora" data-theme="auto"`)); await page.waitForSelector("[data-spw] >> figure");
  ok(await bg() === "rgb(255, 255, 255)", "auto + sistema claro → claro");
  await page.emulateMedia({ colorScheme: "dark" }); await page.waitForTimeout(200);
  ok(await bg() === "rgb(9, 9, 11)", "auto reacciona al cambio del sistema a oscuro (en vivo)");
  await page.emulateMedia({ colorScheme: "light" });

  // 3) Filtros: tag y featured
  const total = Number(sql("select count(*) from widget_testimonials where space_slug='aurora'"));
  const tagged = Number(sql("select count(*) from widget_testimonials where space_slug='aurora' and 'web' = any(tags)"));
  await open(tag(`data-space="aurora" data-tag="web" data-limit="50"`)); await page.waitForSelector("[data-spw] >> figure");
  ok(await cards().count() === tagged && tagged > 0 && tagged < total, `data-tag=web → ${tagged} de ${total}`);
  const feat = Number(sql("select count(*) from widget_testimonials where space_slug='aurora' and is_featured"));
  await open(tag(`data-space="aurora" data-featured="true" data-limit="50"`)); await page.waitForSelector("[data-spw] >> figure");
  ok(await cards().count() === feat, `data-featured → ${feat} destacadas`);

  // 4) Seguridad: contenido hostil no se interpreta como HTML ni como URL
  // space propio con slug nuevo: evita la caché de 30 s del widget-api
  const xssSlug = "e2e6-" + Date.now().toString(36);
  const xssSpace = sql(`insert into spaces(org_id,name,slug) values ('${ORG}','E2E6 xss','${xssSlug}') returning id`).match(/[0-9a-f-]{36}/)[0];
  sql(`insert into testimonials(org_id,space_id,author_name,author_avatar_url,content,status,rating) values ('${ORG}','${xssSpace}','E2E6 <b>Mal</b>','javascript:window.__xss=1','<img src=x onerror=window.__xss=1><script>window.__xss=1</script>','approved',5)`);
  await open(tag(`data-space="${xssSlug}" data-limit="100"`));
  await page.waitForSelector("[data-spw] >> figure"); await page.waitForTimeout(500);
  ok(await page.evaluate(() => window.__xss === undefined), "XSS: ningún script/handler del contenido se ejecutó");
  ok(await page.locator("[data-spw] >> .t", { hasText: "<img src=x onerror" }).count() === 1, "el HTML se muestra como texto literal");
  ok(await page.locator("[data-spw] >> .n", { hasText: "E2E6 <b>Mal</b>" }).count() === 1, "nombre con etiquetas se muestra literal");
  ok(await page.locator("[data-spw] >> img[src^='javascript']").count() === 0, "avatar javascript: descartado (se usan iniciales)");
  sql(`delete from spaces where id='${xssSpace}'`);

  // 5) Errores
  await open(tag(`data-space="NO VALIDO!"`)); await page.waitForSelector("[data-spw] >> .msg");
  ok((await page.locator("[data-spw] >> .msg").innerText()).includes("no válida"), "space inválido → mensaje de configuración");
  await open(`<script src="${WEB}/embed.js" data-space="aurora" data-api="http://127.0.0.1:9" async></script>`); await page.waitForSelector("[data-spw] >> .msg");
  ok((await page.locator("[data-spw] >> .msg").innerText()).includes("No se pudieron cargar"), "API caída → mensaje, sin romper la página");
  await open(tag(`data-space="space-sin-resenas"`)); await page.waitForSelector("[data-spw] >> .msg");
  ok((await page.locator("[data-spw] >> .msg").innerText()).includes("Todavía no hay reseñas"), "space sin reseñas → mensaje vacío");
  await open(`<div id="aqui" style="border:1px solid red"></div>${tag(`data-space="aurora" data-target="#aqui" data-limit="2"`)}`); await page.waitForSelector("#aqui [data-spw]");
  ok(await page.locator("#aqui [data-spw]").count() === 1, "data-target monta dentro del contenedor indicado");
  ok(errors.length === 0, "sin errores JS en la página anfitriona " + errors.join("|"));

  // 6) Personalizador en el panel
  await page.goto(WEB + "/login");
  await page.fill("input[name=email]", "demo@socialproofwall.dev"); await page.fill("input[name=password]", "demo-password-123");
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard");
  await page.click(`a[href="/dashboard/spaces/${SPACE}"]`); await page.waitForURL(/spaces\/[0-9a-f-]{36}$/);
  await page.click("text=Widget embebible"); await page.waitForURL(/\/widget$/);
  await page.waitForSelector("[data-testid=preview] >> [data-spw] >> figure");
  ok(true, "vista previa en vivo: el widget real se monta en el panel");
  const pv = () => page.locator("[data-testid=preview] >> [data-spw]");
  const snip = () => page.locator("[data-testid=snippet]").innerText();
  ok((await snip()).includes('data-space="aurora"') && (await snip()).includes('data-theme="auto"'), "el código generado refleja la configuración");
  await page.selectOption("select[name=theme]", "dark"); await page.waitForTimeout(300);
  ok(await pv().getAttribute("data-mode") === "dark" && (await snip()).includes('data-theme="dark"'), "cambiar tema → vista previa y código al instante");
  await page.locator("input[name=radius]").fill("30"); await page.waitForTimeout(300);
  ok(await page.locator("[data-testid=preview] >> .c").first().evaluate((e) => getComputedStyle(e).borderRadius) === "30px" && (await snip()).includes('data-radius="30"'), "radio de bordes en vivo");
  await page.locator("input[name=color]").fill("#00aa55"); await page.waitForTimeout(300);
  ok(await page.locator("[data-testid=preview] >> .stars").first().evaluate((e) => getComputedStyle(e).color) === "rgb(0, 170, 85)", "color de acento en vivo");
  await page.locator("input[name=limit]").fill("2"); await page.waitForTimeout(800);
  ok(await page.locator("[data-testid=preview] >> figure").count() === 2, "límite de reseñas en vivo");
  await page.selectOption("select[name=tag]", "web"); await page.waitForTimeout(800);
  ok(await page.locator("[data-testid=preview] >> figure").count() === Math.min(2, tagged), "filtro por etiqueta en vivo");
  await page.click("text=Copiar código");
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok(/^<script src="http:\/\/localhost:3000\/embed\.js"/.test(clip) && clip.includes('data-color="#00aa55"') && clip.includes('data-tag="web"') && clip.endsWith("</script>"), "copiar código al portapapeles");

  // 7) El código copiado funciona pegado en una web externa
  await open(clip); await page.waitForSelector("[data-spw] >> figure");
  ok(await bg() === "rgb(9, 9, 11)" && await cards().count() === Math.min(2, tagged), "el snippet copiado funciona tal cual en la web externa");
} catch (e) { console.error(e.message); await page.screenshot({ path: "fail.png" }); process.exitCode = 1; }
finally {
  sql("delete from spaces where name='E2E6 xss'");
  await browser.close(); ext.close();
}
