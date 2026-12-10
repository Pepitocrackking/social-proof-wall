import { chromium } from "playwright-core"; // pnpm add -Dw playwright-core; requiere Chrome y `pnpm --filter web start` en :3000
const B = "http://localhost:3000";
const email = `e2e${Date.now()}@test.dev`;
const ok = (c, m) => { if (!c) { console.error("FALLO:", m); process.exitCode = 1; throw new Error(m); } console.log("OK ", m); };
const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
try {
  // sin sesión -> redirige a login
  await page.goto(B + "/dashboard"); ok(page.url().endsWith("/login"), "dashboard sin sesión redirige a /login");
  // login incorrecto
  await page.fill('input[name=email]', "demo@socialproofwall.dev"); await page.fill('input[name=password]', "mala");
  await page.click("button[type=submit]"); await page.waitForSelector('[role=alert]'); ok(true, "login con contraseña mala muestra error");
  // registro
  await page.goto(B + "/register");
  await page.fill('input[name=email]', email); await page.fill('input[name=password]', "password-123");
  await page.click("button[type=submit]"); await page.waitForURL("**/onboarding"); ok(true, "registro -> /onboarding");
  // onboarding
  await page.fill('input[name=name]', "Mi Negocio E2E");
  ok((await page.inputValue('input[name=slug]')) === "mi-negocio-e2e", "slug autogenerado");
  await page.fill('input[name=slug]', "e2e-" + Date.now().toString(36));
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard"); ok(true, "organización creada -> /dashboard");
  await page.waitForSelector("text=Mi Negocio E2E"); ok(true, "el panel muestra la organización");
  // crear space
  await page.waitForSelector("text=Nuevo space"); await page.click("text=Nuevo space"); await page.waitForURL("**/spaces/new");
  await page.fill('input[name=name]', "Space E2E");
  await page.fill('input[name=slug]', "sp-" + Date.now().toString(36));
  await page.click("button[type=submit]"); await page.waitForURL(/spaces\/[0-9a-f-]{36}$/); ok(true, "space creado");
  const spaceUrl = page.url();
  // generar enlace
  await page.fill('input[name=customer_name]', "Cliente Uno"); await page.fill('input[name=purchase_ref]', "PED-77");
  await page.click("button:has-text('Generar enlace')"); await page.waitForSelector("text=Enlace generado");
  await page.waitForSelector("text=Cliente Uno"); ok(true, "enlace generado y listado");
  await page.click("text=Copiar enlace");
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok(/^http:\/\/localhost:3000\/r\/[0-9a-f]{64}$/.test(clip), "URL copiada con formato /r/<token 64>: " + clip.slice(0, 40) + "…");
  // revocar
  await page.click("text=Revocar"); await page.click("dialog >> text=Sí, revocar"); await page.waitForSelector("td >> text=Revocado"); ok(true, "enlace revocado");
  // editar space
  await page.fill('input[name=headline]', "Titulo editado"); await page.click("button:has-text('Guardar cambios')");
  await page.waitForSelector("text=Cambios guardados"); ok(true, "space editado");
  await page.reload(); ok((await page.inputValue('input[name=headline]')) === "Titulo editado", "edición persistida");
  // logout y login
  await page.click("text=Cerrar sesión"); await page.waitForURL("**/login"); ok(true, "logout");
  await page.fill('input[name=email]', email); await page.fill('input[name=password]', "password-123");
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard"); ok(true, "login correcto");
  // aislamiento: usuario demo no ve el space E2E
  await page.click("text=Cerrar sesión"); await page.waitForURL("**/login");
  await page.fill('input[name=email]', "demo@socialproofwall.dev"); await page.fill('input[name=password]', "demo-password-123");
  await page.click("button[type=submit]"); await page.waitForURL("**/dashboard");
  await page.waitForSelector("text=Estudio Aurora"); ok(await page.locator("text=Space E2E").count() === 0, "demo ve solo su org");
  await page.goto(spaceUrl); await page.waitForTimeout(2500); const t = await page.innerText("body"); ok(!t.includes("Space E2E") && !t.includes("Generar enlace de reseña") && /404|could not be found|no se encontr/i.test(t), "demo no accede al space de otra org (not found)");
} catch (e) { console.error(e.message); await page.screenshot({ path: "fail.png" }); process.exitCode = 1; }
await browser.close();
