// Pasa el cursor sobre cada botón/enlace (claro y oscuro) y exige que el texto se siga leyendo.
// Requiere: web en :3000 (o WEB=...), Supabase local + seed, Chrome y playwright-core.
import { chromium } from "playwright-core";

const B = process.env.WEB ?? "http://localhost:3000";
const MIN = 3; // contraste mínimo WCAG para texto de controles
const SPACE = "20000000-0000-0000-0000-00000000d3a0";
const PUBLIC = ["/", "/login", "/register", "/demo", "/wall/aurora"];
const PRIVATE = [
  "/dashboard", "/dashboard/spaces/new", `/dashboard/spaces/${SPACE}`,
  `/dashboard/spaces/${SPACE}/inbox?tab=pending`, `/dashboard/spaces/${SPACE}/inbox?tab=approved`,
  `/dashboard/spaces/${SPACE}/widget`,
];

// Contraste del texto contra el fondo compuesto (ancestros incluidos; en degradados, la peor parada).
function measure(el) {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); const d = ctx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, bottom) => [0, 1, 2].map((i) => top[i] * top[3] + bottom[i] * (1 - top[3])).concat(1);
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const chain = []; for (let n = el; n; n = n.parentElement) chain.unshift(n);
  let bgs = [rgba(matchMedia("(prefers-color-scheme: dark)").matches ? "#000" : "#fff")];
  for (const n of chain) {
    const s = getComputedStyle(n);
    const c = rgba(s.backgroundColor);
    bgs = bgs.map((b) => over(c, b));
    const stops = s.backgroundImage.includes("gradient") && s.backgroundClip !== "text"
      ? s.backgroundImage.match(/(rgba?|oklch|oklab|lab|lch|color)\([^()]*\)|#[0-9a-f]{3,8}/gi) : null;
    if (stops) bgs = stops.flatMap((stop) => bgs.map((b) => over(rgba(stop), b))).slice(0, 12);
  }
  const color = rgba(getComputedStyle(el).color);
  return Math.min(...bgs.map((b) => { const [hi, lo] = [lum(over(color, b)), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); }));
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const bad = [];
let checked = 0;
for (const colorScheme of ["dark", "light"]) {
  const ctx = await browser.newContext({ colorScheme, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const audit = async (path) => {
    await page.goto(B + path);
    await page.waitForLoadState("networkidle");
    const targets = page.locator("button:visible, a:visible");
    for (let i = 0; i < (await targets.count()); i++) {
      const t = targets.nth(i);
      const text = (await t.innerText()).trim().replace(/\s+/g, " ");
      if (!text || (await t.isDisabled())) continue;
      await t.hover({ force: true });
      await page.waitForTimeout(350); // que terminen las transiciones
      const ratio = await t.evaluate(measure);
      checked++;
      if (ratio < MIN) bad.push(`${colorScheme} ${path} «${text.slice(0, 40)}» contraste ${ratio.toFixed(2)}`);
    }
  };
  for (const p of PUBLIC) await audit(p);
  await page.goto(B + "/login");
  await page.fill("input[name=email]", "demo@socialproofwall.dev");
  await page.fill("input[name=password]", "demo-password-123");
  await page.click("button[type=submit]");
  await page.waitForURL("**/dashboard");
  for (const p of PRIVATE) await audit(p);
  await ctx.close();
}
await browser.close();
console.log(`${checked} controles comprobados, ${bad.length} ilegibles al pasar el cursor`);
for (const b of bad) console.log("  " + b);
process.exitCode = bad.length ? 1 : 0;
