import { test } from "node:test";
import assert from "node:assert/strict";
import { endpoint, initials, normalize, safeUrl } from "./options.ts";

const API = "http://localhost:8080";

test("space obligatorio y con formato válido", () => {
  assert.equal(normalize({}, API), null);
  assert.equal(normalize({ space: "Mal Slug!" }, API), null);
  assert.equal(normalize({ space: "a" }, API), null);
  assert.equal(normalize({ space: "  Aurora " }, API)?.space, "aurora");
});

test("valores por defecto y saneado", () => {
  const o = normalize({ space: "aurora" }, API)!;
  assert.deepEqual(o, { space: "aurora", api: API, theme: "auto", radius: 12, color: "#6d28d9", limit: 12, tag: "", featured: false });
  const x = normalize({ space: "aurora", theme: "neón", radius: "999", color: "red", limit: "0", featured: "true", tag: " Envío " }, API)!;
  assert.equal(x.theme, "auto");
  assert.equal(x.radius, 32);
  assert.equal(x.color, "#6d28d9");
  assert.equal(x.limit, 1);
  assert.equal(x.featured, true);
  assert.equal(x.tag, "envío");
  assert.equal(normalize({ space: "aurora", radius: "-5", limit: "500" }, API)!.radius, 0);
  assert.equal(normalize({ space: "aurora", limit: "500" }, API)!.limit, 100);
  assert.equal(normalize({ space: "aurora", theme: "dark", color: "#FF00aa" }, API)!.color, "#FF00aa");
});

test("api: solo http(s) y sin barra final", () => {
  assert.equal(normalize({ space: "aurora", api: "javascript:alert(1)" }, API), null);
  assert.equal(normalize({ space: "aurora", api: "https://api.x.com//" }, API)?.api, "https://api.x.com");
});

test("endpoint con filtros", () => {
  const o = normalize({ space: "aurora", limit: 5, tag: "web", featured: true }, API)!;
  assert.equal(endpoint(o), "http://localhost:8080/v1/widgets/aurora?limit=5&tag=web&featured=true");
  assert.equal(endpoint(normalize({ space: "aurora" }, API)!), "http://localhost:8080/v1/widgets/aurora?limit=12");
});

test("safeUrl e iniciales", () => {
  assert.equal(safeUrl("javascript:alert(1)"), null);
  assert.equal(safeUrl("data:image/png;base64,AA"), null);
  assert.equal(safeUrl("https://x.com/a.png"), "https://x.com/a.png");
  assert.equal(initials("lucía fernández ruiz"), "LF");
  assert.equal(initials("   "), "?");
});
