// Ejecuta los tests SQL contra el Postgres de Supabase local (contenedor Docker).
// Uso: node scripts/db-test.mjs [archivo.sql ...]   (por defecto: supabase/tests/rls_and_tokens.sql)
import { spawnSync } from "node:child_process";
const C = "supabase_db_social-proof-wall";
const files = process.argv.slice(2);
if (!files.length) files.push("supabase/tests/rls_and_tokens.sql");
let failed = false;
for (const f of files) {
  spawnSync("docker", ["cp", f, `${C}:/tmp/test.sql`]);
  const r = spawnSync("docker", ["exec", C, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-f", "/tmp/test.sql"], { encoding: "utf8" });
  // los NOTICE ("OK ...") salen por stderr
  const notices = (r.stderr ?? "").split("\n").filter((l) => /NOTICE|ERROR|FALLO/.test(l)).map((l) => l.replace(/^psql:[^ ]+ /, ""));
  console.log(notices.join("\n"));
  console.log((r.stdout ?? "").split("\n").filter((l) => /TESTS PASARON/.test(l)).join("\n"));
  if (r.status !== 0) { failed = true; console.error(r.stderr); }
}
process.exit(failed ? 1 : 0);
