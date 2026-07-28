import { existsSync, readFileSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";
import Database from "better-sqlite3";
import { afterAll, expect, it } from "vitest";

const databasePath = resolve(`./data/test-${randomUUID()}.db`);
const scriptPath = resolve("./scripts/bootstrap-workspace.ts");
const tsxCli = resolve("./node_modules/tsx/dist/cli.mjs");

afterAll(() => {
  for (const suffix of ["", "-shm", "-wal"]) {
    const path = `${databasePath}${suffix}`;
    if (existsSync(path)) rmSync(path);
  }
});

function runBootstrap() {
  return spawnSync(process.execPath, [tsxCli, scriptPath], {
    cwd: resolve("."),
    env: { ...process.env, SQLITE_PATH: databasePath },
    encoding: "utf8",
  });
}

it("runs the real production bootstrap repeatedly without rewriting company state", () => {
  const first = runBootstrap();
  expect(first.status, first.stderr).toBe(0);

  const database = new Database(databasePath);
  const before = database.prepare("SELECT id,internal_name,updated_at,is_default,active FROM company_profiles ORDER BY internal_name").all();
  expect(before).toHaveLength(2);

  const second = runBootstrap();
  expect(second.status, second.stderr).toBe(0);
  expect(database.prepare("SELECT id,internal_name,updated_at,is_default,active FROM company_profiles ORDER BY internal_name").all()).toEqual(before);

  database.prepare("UPDATE company_profiles SET is_default=CASE WHEN internal_name='Panvetor' THEN 1 ELSE 0 END,updated_at=CASE WHEN internal_name='Panvetor' THEN 'admin-default' ELSE updated_at END").run();
  const adminDefault = database.prepare("SELECT id,internal_name,updated_at,is_default,active FROM company_profiles ORDER BY internal_name").all();
  const afterDefaultChange = runBootstrap();
  expect(afterDefaultChange.status, afterDefaultChange.stderr).toBe(0);
  expect(database.prepare("SELECT id,internal_name,updated_at,is_default,active FROM company_profiles ORDER BY internal_name").all()).toEqual(adminDefault);

  database.prepare("UPDATE company_profiles SET active=0,updated_at='admin-disabled' WHERE internal_name='Panvetor'").run();
  const third = runBootstrap();
  expect(third.status, third.stderr).toBe(0);
  const disabledState = database.prepare("SELECT active,updated_at FROM company_profiles WHERE internal_name='Panvetor'").get();
  database.close();
  expect(disabledState).toEqual({ active:0, updated_at:"admin-disabled" });
});

it("wires bootstrap before the production Next server", () => {
  const scripts = JSON.parse(readFileSync(resolve("package.json"), "utf8")).scripts;
  const dockerfile = readFileSync(resolve("Dockerfile"), "utf8");
  expect(scripts.start).toBe("npm run bootstrap:workspace && next start");
  expect(dockerfile).toContain("COPY --from=build /app/src ./src");
  expect(dockerfile).toContain("COPY --from=build /app/tsconfig.json ./tsconfig.json");
});
