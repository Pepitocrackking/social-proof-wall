// Copia dist/embed.js a apps/web/public para que Next lo sirva en /embed.js.
import { copyFileSync, mkdirSync } from "node:fs";
const dest = new URL("../../../apps/web/public/embed.js", import.meta.url);
mkdirSync(new URL(".", dest), { recursive: true });
copyFileSync(new URL("../dist/embed.js", import.meta.url), dest);
console.log("embed.js copiado a apps/web/public/");
