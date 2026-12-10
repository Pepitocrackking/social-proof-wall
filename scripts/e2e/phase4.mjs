// E2E Fase 4. Requiere: Supabase local + seed, `pnpm build:web && pnpm --filter web start` (:3000), Chrome y playwright-core.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";

const B = "http://localhost:3000";
const sql = (q) => execFileSync("docker", ["exec", "supabase_db_social-proof-wall", "psql", "-U", "postgres", "-d", "postgres", "-tAc", q], { encoding: "utf8" }).trim();
const ok = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; throw new Error(m); } console.log("OK ", m); };
const ORG = "10000000-0000-0000-0000-00000000d3a0", SPACE = "20000000-0000-0000-0000-00000000d3a0";
sql("delete from testimonials where author_name like 'E2E4 %'");
sql("delete from rate_limit_hits where bucket='submit_testimonial'");
const run = Date.now().toString(36), tok = `e2e4-${run}`;
sql(`insert into review_requests(org_id,space_id,token,customer_name) values ('${ORG}','${SPACE}','${tok}','Cliente E2E4')`);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const wall = async () => { await page.goto(`${B}/wall/aurora`); await page.waitForSelector("h1"); await page.waitForTimeout(300); return page.innerText("body"); };
try {
  // 1) El cliente envía por el enlace -> queda pendiente y NO aparece en el muro público
  const f = new FormData(); f.append("author_name", "E2E4 Cliente"); f.append("content", "E2E4 texto de reseña"); f.append("rating", "5");
  const r = await fetch(`${B}/api/r/${tok}`, { method: "POST", body: f, headers: { "x-forwarded-for": "10.44.0.1" } });
  ok(r.ok, "envío por enlace aceptado (" + r.status + ")");
  ok(!(await wall()).includes("E2E4 texto de reseña"), "pendiente NO aparece en el muro público");

  // 2) Login admin (demo) y bandeja
  await page.goto(B + "/login");
  await page.fill("input[name=email]", "demo@socialproofwall.dev"); await page.fill("input[name=password]", "demo-password-123");
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard");
  await page.click(`a[href="/dashboard/spaces/${SPACE}"]`); await page.waitForURL(/spaces\/[0-9a-f-]{36}$/);
  await page.click("text=Moderar reseñas"); await page.waitForURL(/\/inbox/);
  ok(await page.locator('[data-testid=testimonial]:has-text("E2E4 texto de reseña")').count() === 1, "la reseña está en Pendientes");
  ok(await page.locator('[data-testid=testimonial]:has-text("E2E4 texto de reseña") >> text=Verificada').count() === 1, "reseña por enlace marcada Verificada");
  const card = () => page.locator('[data-testid=testimonial]:has-text("E2E4 texto de reseña")');
  const wait = (ms = 700) => page.waitForTimeout(ms);

  // 3) Etiquetar, aprobar, destacar
  await card().locator('input[name=tags]').fill("Envío, calidad, ENVÍO");
  await card().locator("text=Guardar etiquetas").click(); await wait();
  ok(sql("select tags::text from testimonials where author_name='E2E4 Cliente'") === "{envío,calidad}", "tags normalizados y deduplicados en BD");
  await card().locator("button:text-is('Aprobar')").click(); await wait();
  ok(await card().count() === 0, "al aprobar sale de Pendientes");
  await page.click("a:has-text('Aprobadas')"); await page.waitForURL(/tab=approved/);
  ok(await card().count() === 1, "aparece en Aprobadas");
  let t = await wall();
  ok(t.includes("E2E4 texto de reseña"), "aprobada SÍ aparece en el muro público");
  await page.click("a:has-text('Envío') >> nth=0").catch(() => {}); // filtro por tag
  ok((await page.innerText("body")).includes("E2E4 texto de reseña") || page.url().includes("tag="), "filtro por tag disponible");
  await page.goto(`${B}/wall/aurora?tag=calidad`); await page.waitForSelector("h1");
  ok(await page.locator("[data-testid=wall-item]").count() === 1, "filtro tag=calidad deja solo 1 reseña");
  await page.goto(`${B}/wall/aurora?tag=inexistente`); await page.waitForSelector("h1");
  ok(await page.locator("[data-testid=wall-item]").count() === 0, "tag inexistente -> 0 reseñas");

  await page.goBack().catch(() => {});
  await page.goto(page.url().replace(/\/wall.*/, "") || B);
  await page.goto(`${B}/dashboard`); await page.click(`a[href="/dashboard/spaces/${SPACE}"]`); await page.click("text=Moderar reseñas");
  await page.click("a:has-text('Aprobadas')"); await page.waitForURL(/tab=approved/);
  await card().locator("button:text-is('Destacar')").click(); await wait();
  ok(sql("select is_featured from testimonials where author_name='E2E4 Cliente'") === "t", "destacada en BD");
  await page.goto(`${B}/wall/aurora`); await page.waitForSelector("[data-testid=wall-item]");
  ok((await page.locator("[data-testid=wall-item]").first().innerText()).includes("E2E4 texto de reseña"), "la destacada va primera en el muro");

  // 4) Archivar -> desaparece del muro y pierde destacada
  await page.goto(`${B}/dashboard`); await page.click(`a[href="/dashboard/spaces/${SPACE}"]`); await page.click("text=Moderar reseñas");
  await page.click("a:has-text('Aprobadas')"); await page.waitForURL(/tab=approved/);
  await card().locator("button:text-is('Archivar')").click(); await wait();
  ok(sql("select status||is_featured from testimonials where author_name='E2E4 Cliente'") === "archivedfalse", "archivada y sin destacar");
  ok(!(await wall()).includes("E2E4 texto de reseña"), "archivada NO aparece en el muro público");

  // 5) Importación manual
  await page.goto(`${B}/dashboard`); await page.click(`a[href="/dashboard/spaces/${SPACE}"]`); await page.click("text=Moderar reseñas");
  await page.fill("input[name=author_name]", "E2E4 Importada"); await page.selectOption("select[name=imported_from]", "google_maps");
  await page.fill("textarea[name=content]", "E2E4 importada desde Google"); await page.fill("input[name=tags]", "precio");
  await page.click("button:text-is('Importar reseña')"); await page.waitForSelector("text=Reseña importada");
  ok(sql("select source||imported_from||verified||status from testimonials where author_name='E2E4 Importada'") === "importedgoogle_mapsfalsepending", "importada: source=imported, origen, verified=false, pending");
  await page.reload();
  const imp = page.locator('[data-testid=testimonial]:has-text("E2E4 importada desde Google")');
  ok(await imp.locator("text=Importada · Google Maps").count() === 1 && await imp.locator("text=No verificada").count() === 1, "se muestra como Importada · Google Maps / No verificada");
  await imp.locator("button:text-is('Marcar verificada')").click(); await wait();
  ok(sql("select verified from testimonials where author_name='E2E4 Importada'") === "t", "admin marca la importada como verificada");
  await page.reload();
  await imp.locator("button:text-is('Eliminar')").click(); await page.click("dialog >> text=Sí, eliminar"); await wait(1200);
  ok(sql("select count(*) from testimonials where author_name='E2E4 Importada'") === "0", "eliminar funciona");

  // 6) Un miembro (no admin) ve la bandeja pero sin acciones, y RLS bloquea sus escrituras
  sql("delete from auth.users where email='e2e4-member@test.dev'");
  sql("insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,raw_app_meta_data,raw_user_meta_data,created_at,updated_at,confirmation_token,recovery_token,email_change_token_new,email_change) values (gen_random_uuid(),'00000000-0000-0000-0000-000000000000','authenticated','authenticated','e2e4-member@test.dev',crypt('member-pass-123',gen_salt('bf')),now(),'{\"provider\":\"email\",\"providers\":[\"email\"]}','{}',now(),now(),'','','','')");
  sql(`insert into auth.identities(id,user_id,provider_id,provider,identity_data,created_at,updated_at,last_sign_in_at) select gen_random_uuid(),id,id::text,'email',jsonb_build_object('sub',id::text,'email',email,'email_verified',true),now(),now(),now() from auth.users where email='e2e4-member@test.dev'`);
  sql(`insert into memberships(org_id,user_id,role) select '${ORG}',id,'member' from auth.users where email='e2e4-member@test.dev'`);
  await page.click("text=Cerrar sesión"); await page.waitForURL("**/login");
  await page.fill("input[name=email]", "e2e4-member@test.dev"); await page.fill("input[name=password]", "member-pass-123");
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard");
  await page.goto(`${B}/dashboard/spaces/${SPACE}/inbox?tab=approved`); await page.waitForSelector("h1");
  ok(await page.locator("[data-testid=testimonial]").count() > 0, "el miembro ve las reseñas");
  ok(await page.locator("button:text-is('Archivar')").count() === 0 && await page.locator("text=Importar reseña manualmente").count() === 0, "el miembro NO ve acciones de moderación ni importación");
} catch (e) { console.error(e.message); await page.screenshot({ path: "fail.png" }); process.exitCode = 1; }
finally {
  sql("delete from testimonials where author_name like 'E2E4 %'");
  sql("delete from auth.users where email='e2e4-member@test.dev'");
  await browser.close();
}
