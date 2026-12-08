// E2E Fase 3. Requiere: Supabase local, seed, `pnpm build:web && pnpm --filter web start` (:3000), Chrome y playwright-core.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

const B = "http://localhost:3000";
const SB = "http://127.0.0.1:54421";
const env = Object.fromEntries(readFileSync(new URL("../../apps/web/.env.local", import.meta.url), "utf8").split(/\r?\n/).filter(Boolean).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const sql = (q) => execFileSync("docker", ["exec", "supabase_db_social-proof-wall", "psql", "-U", "postgres", "-d", "postgres", "-tAc", q], { encoding: "utf8" }).trim();
const ok = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; throw new Error(m); } console.log("OK ", m); };

const START = sql("select now()");
const ORG = "10000000-0000-0000-0000-00000000d3a0", SPACE = "20000000-0000-0000-0000-00000000d3a0";
sql("delete from rate_limit_hits where bucket='submit_testimonial'");
sql("delete from testimonials where author_name like 'E2E %'");
const mk = (tok, extra = "") => sql(`insert into review_requests(org_id,space_id,token,customer_name ${extra ? "," + extra.split("|")[0] : ""}) values ('${ORG}','${SPACE}','${tok}','Cliente E2E' ${extra ? "," + extra.split("|")[1] : ""})`);
const run = Date.now().toString(36);
const T = { main: `e2e-main-${run}`, api: `e2e-api-${run}`, exp: `e2e-exp-${run}`, rev: `e2e-rev-${run}`, files: `e2e-files-${run}` };
mk(T.main); mk(T.api); mk(T.files);
mk(T.exp, "expires_at|now() - interval '1 hour'"); mk(T.rev, "status|'revoked'");

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), randomBytes(64)]);
const form = (o = {}, files = []) => { const f = new FormData(); const d = { author_name: "E2E API", content: "Muy bien", rating: "5", ...o }; for (const k in d) if (d[k] !== undefined) f.append(k, d[k]); for (const [k, buf, name] of files) f.append(k, new Blob([buf]), name); return f; };
let n = 0;
const post = (tok, f, ip = `10.${(Date.now() >> 8) % 250}.${Math.floor(++n / 250)}.${n % 250}`) => fetch(`${B}/api/r/${tok}`, { method: "POST", body: f, headers: { "x-forwarded-for": ip } });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
try {
  // --- Formulario en el navegador ---
  await page.goto(`${B}/r/${T.main}`);
  await page.waitForSelector("text=Cuéntanos cómo fue trabajar con Estudio Aurora"); ok(true, "formulario con el headline del space");
  ok((await page.inputValue('input[name=author_name]')) === "Cliente E2E", "nombre del cliente precargado");
  ok(await page.locator("text=¿Qué problema te ayudamos a resolver?").count() > 0, "muestra las preguntas guía");
  await page.click('button[aria-label="4 estrellas"]');
  await page.fill('input[name=author_name]', "E2E Browser"); await page.fill('input[name=author_role]', "CEO");
  await page.fill('textarea[name=content]', "Excelente trabajo, muy recomendables.");
  await page.setInputFiles('input[aria-label="Foto de perfil"]', { name: "a.png", mimeType: "image/png", buffer: PNG });
  await page.setInputFiles('input[aria-label="Imágenes"]', [{ name: "1.png", mimeType: "image/png", buffer: PNG }, { name: "2.jpg", mimeType: "image/jpeg", buffer: JPG }]);
  const t0 = Date.now();
  await page.click("button[type=submit]"); await page.waitForSelector("text=¡Gracias por tu reseña!"); ok(true, `reseña enviada (${Date.now() - t0} ms)`);
  const row = sql(`select status||'|'||verified||'|'||rating||'|'||author_role||'|'||(author_avatar_url is not null)||'|'||(select count(*) from testimonial_media m where m.testimonial_id=t.id) from testimonials t where author_name='E2E Browser'`);
  ok(row === "pending|true|4|CEO|true|2", "BD: pending, verified, 4★, avatar y 2 imágenes → " + row);
  const avatarUrl = sql(`select author_avatar_url from testimonials where author_name='E2E Browser'`);
  ok((await fetch(avatarUrl)).status === 200, "el avatar subido es público en Storage");
  ok(sql(`select status from review_requests where token='${T.main}'`) === "used", "el enlace quedó 'used'");
  await page.goto(`${B}/r/${T.main}`); await page.waitForSelector("text=Este enlace ya fue usado"); ok(true, "reabrir el enlace muestra 'ya fue usado'");
  await page.goto(`${B}/r/${T.exp}`); await page.waitForSelector("text=Este enlace expiró"); ok(true, "enlace expirado");
  await page.goto(`${B}/r/${T.rev}`); await page.waitForSelector("text=Este enlace fue cancelado"); ok(true, "enlace revocado");
  await page.goto(`${B}/r/no-existe-12345`); await page.waitForSelector("text=Enlace no válido"); ok(true, "enlace inexistente");

  // --- API: un solo uso ---
  let r = await post(T.main, form()); ok(r.status === 410, "POST con token ya usado → 410");
  r = await post(T.exp, form()); ok(r.status === 410, "POST con token expirado → 410");
  r = await post("no-existe-12345", form()); ok(r.status === 404, "POST con token inexistente → 404");

  // --- API: validaciones ---
  r = await post(T.api, form({ rating: "9" })); ok(r.status === 400, "rating 9 → 400");
  r = await post(T.api, form({ content: "" })); ok(r.status === 400, "contenido vacío → 400");
  r = await post(T.api, form({ author_name: "x".repeat(121) })); ok(r.status === 400, "nombre >120 → 400");
  r = await post(T.api, form({}, [["images", Buffer.from("<?php echo 1;"), "evil.png"]])); ok(r.status === 400, "archivo no-imagen disfrazado de .png → 400 (magic bytes)");
  r = await post(T.api, form({}, [["avatar", Buffer.concat([PNG, Buffer.alloc(2 * 1024 * 1024)]), "big.png"]])); ok(r.status === 400, "avatar >2 MB → 400");
  r = await post(T.api, form({}, [["images", Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]), "big.png"]])); ok(r.status === 400, "imagen >5 MB → 400");
  r = await post(T.api, form({}, [1, 2, 3, 4].map((i) => ["images", PNG, `${i}.png`]))); ok(r.status === 400, "4 imágenes → 400");
  ok(sql(`select status from review_requests where token='${T.api}'`) === "pending", "las validaciones fallidas NO consumen el token");
  r = await post(T.api, form({ author_name: "E2E API" }, [["images", PNG, "ok.png"]])); ok(r.status === 201, "envío válido por API → 201");
  r = await post(T.api, form()); ok(r.status === 410, "segundo envío con el mismo token → 410");
  // Carrera: dos envíos simultáneos con el mismo token -> exactamente 1 reseña
  mk(`e2e-race-${run}`);
  const rs = await Promise.all([1, 2, 3].map(() => post(`e2e-race-${run}`, form({ author_name: "E2E Race" }, [["images", PNG, "r.png"]]))));
  const codes = rs.map((x) => x.status).sort().join(",");
  ok(codes === "201,410,410", "3 envíos simultáneos con el mismo token → 1×201 + 2×410 (" + codes + ")");
  ok(sql(`select count(*) from testimonials where author_name='E2E Race'`) === "1", "BD: solo 1 reseña creada en la carrera");

  ok(sql(`select count(*) from storage.objects o where bucket_id='evidence' and name like 'submissions/%' and created_at > '${START}' and not exists (select 1 from testimonial_media m where m.url like '%'||o.name)`) === "0", "sin archivos huérfanos en Storage tras los envíos perdedores");

  // --- anon NO puede saltarse la ruta ---
  const rpc = await fetch(`${SB}/rest/v1/rpc/submit_testimonial`, { method: "POST", headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, "Content-Type": "application/json" }, body: JSON.stringify({ p_token: T.files, p_author_name: "Hack", p_content: "x" }) });
  ok([401, 403, 404].includes(rpc.status), "anon key no puede llamar submit_testimonial directo → " + rpc.status);
  ok(sql(`select status from review_requests where token='${T.files}'`) === "pending", "el token sigue intacto tras el intento directo");
  const tbl = await fetch(`${SB}/rest/v1/review_requests?select=token`, { headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${env.NEXT_PUBLIC_SUPABASE_ANON_KEY}` } });
  ok((await tbl.json()).length === 0, "anon no puede listar tokens");

  // --- Rate limit: la 11ª petición de la misma IP es rechazada ---
  const ip = `203.0.113.${(Date.now() % 200) + 1}`;
  const codes2 = [];
  for (let i = 0; i < 11; i++) codes2.push((await post("no-existe-12345", form(), ip)).status);
  ok(codes2.slice(0, 10).every((c) => c === 404) && codes2[10] === 429, "peticiones 1-10 pasan (404 token) y la 11ª → 429: " + codes2.join(","));
  const lim = await post("no-existe-12345", form(), ip);
  ok(lim.status === 429 && Number(lim.headers.get("retry-after")) > 0, "429 incluye Retry-After=" + lim.headers.get("retry-after"));
  r = await post("no-existe-12345", form(), "198.51.100.77"); ok(r.status === 404, "otra IP no está limitada");
} catch (e) { console.error(e.message); await page.screenshot({ path: "fail-phase3.png" }); process.exitCode = 1; }
await browser.close();
sql("delete from rate_limit_hits where bucket='submit_testimonial'");
sql("delete from testimonials where author_name like 'E2E %'");
sql("delete from review_requests where token like 'e2e-%'");
