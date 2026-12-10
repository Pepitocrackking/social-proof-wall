// Comprueba que cada acción muestra su alerta. Requiere: web en :3000, Supabase local + seed, Chrome y playwright-core.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";

const B = process.env.WEB ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS; // carpeta opcional para capturas
const ORG = "10000000-0000-0000-0000-00000000d3a0", SPACE = "20000000-0000-0000-0000-00000000d3a0";
const sql = (q) => execFileSync("docker", ["exec", "supabase_db_social-proof-wall", "psql", "-U", "postgres", "-d", "postgres", "-tAc", q], { encoding: "utf8" }).trim();
const ok = (c, m) => { if (!c) throw new Error("FALLO: " + m); console.log("OK ", m); };
const clean = () => {
  sql("delete from testimonials where author_name like 'ALERTA %'");
  sql("delete from review_requests where customer_name like 'ALERTA %'");
  sql("delete from rate_limit_hits where bucket='submit_testimonial'");
};
clean();
const token = `alerta-${Date.now().toString(36)}`;
sql(`insert into review_requests(org_id,space_id,token,customer_name) values ('${ORG}','${SPACE}','${token}','ALERTA Cliente')`);

const browser = await chromium.launch({ channel: "chrome", headless: true });
const ctx = await browser.newContext({ colorScheme: "dark", viewport: { width: 1280, height: 800 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const alert = async (text, label) => {
  await page.locator("[data-sonner-toast]", { hasText: text }).first().waitFor({ timeout: 15000 });
  ok(true, label);
};
const shot = async (name) => { if (SHOTS) { await page.waitForTimeout(900); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

try {
  await page.goto(B + "/");
  await page.waitForLoadState("networkidle");
  await shot("portada");

  await page.goto(`${B}/r/${token}`);
  await page.fill("textarea[name=content]", "ALERTA texto de la reseña");
  await page.fill("input[name=author_name]", "ALERTA Cliente");
  await page.click("button[type=submit]");
  await alert("Reseña enviada", "cliente: alerta al enviar la reseña");

  await page.goto(B + "/login");
  await page.fill("input[name=email]", "demo@socialproofwall.dev");
  await page.fill("input[name=password]", "clave-equivocada");
  await page.click("button[type=submit]");
  await alert("incorrectos", "login con clave incorrecta: alerta de error");
  await shot("login-error");

  await page.fill("input[name=email]", "demo@socialproofwall.dev");
  await page.fill("input[name=password]", "demo-password-123");
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard");
  await alert("Sesión iniciada", "login correcto: alerta de bienvenida");

  await page.goto(`${B}/dashboard/spaces/${SPACE}`);
  await page.fill("input[name=customer_name]", "ALERTA Enlace");
  await page.click("button:has-text('Generar enlace')");
  await alert("Enlace generado", "alerta al generar el enlace");
  const row = page.locator("tr", { hasText: "ALERTA Enlace" });
  await row.locator("text=Copiar enlace").click();
  await alert("Enlace copiado", "alerta al copiar el enlace para enviarlo");
  await row.locator("text=Revocar").click();
  await page.click("dialog >> text=Cancelar");
  await page.waitForTimeout(800);
  ok((await row.innerText()).includes("Pendiente"), "cancelar la confirmación no revoca");
  await row.locator("text=Revocar").click();
  await page.click("dialog >> text=Sí, revocar");
  await alert("Enlace revocado", "alerta al revocar");

  await page.goto(`${B}/dashboard/spaces/${SPACE}/inbox`);
  const card = page.locator('[data-testid=testimonial]:has-text("ALERTA texto")');
  await card.locator("button:text-is('Aprobar')").click();
  await alert("Reseña aprobada", "alerta al aprobar (aunque la tarjeta salga de la lista)");
  await shot("bandeja-aprobada");
  await page.goto(`${B}/dashboard/spaces/${SPACE}/inbox?tab=approved`);
  await card.locator("text=Destacar").click();
  await alert("destacada", "alerta al destacar");
  await card.locator("input[name=tags]").fill("calidad");
  await card.locator("text=Guardar etiquetas").click();
  await alert("Etiquetas guardadas", "alerta al guardar etiquetas");
  await card.locator("button:text-is('Eliminar')").click();
  await shot("confirmar-eliminar");
  await page.click("dialog >> text=Sí, eliminar");
  await alert("Reseña eliminada", "alerta al eliminar tras confirmar");

  await page.click("text=Cerrar sesión");
  await page.waitForURL("**/login");
  await alert("Sesión cerrada", "alerta al cerrar sesión");

  ok(errors.length === 0, `sin errores de JS (${errors.join(" | ")})`);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  clean();
  await browser.close();
}
