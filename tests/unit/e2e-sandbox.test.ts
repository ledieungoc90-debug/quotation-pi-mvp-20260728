import { afterEach, describe, expect, it } from "vitest";
import { resolve } from "node:path";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { assertE2eContainment, captureSqliteFingerprint, createE2eSandbox, fingerprintsEqual, isSafeE2eSandboxPath } from "../helpers/e2e-sandbox";

const testRoot = resolve("tests/.tmp/unit-containment");
afterEach(() => rmSync(testRoot, { recursive:true, force:true }));

describe("E2E sandbox", () => {
  it("creates database and storage paths only below tests/.tmp", () => {
    const sandbox = createE2eSandbox("fixed-run-id");
    expect(sandbox.root).toBe(resolve("tests/.tmp/fixed-run-id"));
    expect(sandbox.sqlitePath).toBe(resolve("tests/.tmp/fixed-run-id/app.db"));
    expect(sandbox.storageDir).toBe(resolve("tests/.tmp/fixed-run-id/files"));
    expect(isSafeE2eSandboxPath(sandbox.root)).toBe(true);
  });

  it("rejects cleanup paths outside tests/.tmp", () => {
    expect(isSafeE2eSandboxPath(resolve("data"))).toBe(false);
    expect(isSafeE2eSandboxPath(resolve("tests/.tmp"))).toBe(false);
    expect(isSafeE2eSandboxPath(resolve("tests/.tmp/../.."))).toBe(false);
  });

  it("detects a WAL-only mutation in the protected default database family", () => {
    mkdirSync(testRoot, { recursive:true });
    const database = resolve(testRoot, "app.db");
    writeFileSync(database, "db");
    writeFileSync(`${database}-wal`, "before");
    const before = captureSqliteFingerprint(database);
    writeFileSync(`${database}-wal`, "after");
    const after = captureSqliteFingerprint(database);
    expect(fingerprintsEqual(before, after)).toBe(false);
  });

  it("requires database and storage to be strictly contained in one run root", () => {
    const sandbox = createE2eSandbox("unit-containment");
    mkdirSync(sandbox.storageDir, { recursive:true });
    expect(() => assertE2eContainment({ E2E_SANDBOX_ROOT:sandbox.root, SQLITE_PATH:resolve("tests/.tmp/other/app.db"), PRIVATE_STORAGE_DIR:sandbox.storageDir })).toThrow(/SQLITE_PATH/);
    expect(() => assertE2eContainment({ E2E_SANDBOX_ROOT:sandbox.root, SQLITE_PATH:sandbox.sqlitePath, PRIVATE_STORAGE_DIR:resolve("tests/.tmp/other/files") })).toThrow(/PRIVATE_STORAGE_DIR/);
    expect(() => assertE2eContainment({ E2E_SANDBOX_ROOT:sandbox.root, SQLITE_PATH:"", PRIVATE_STORAGE_DIR:sandbox.storageDir })).toThrow(/SQLITE_PATH/);
  });

  it("direct seed without containment env fails before opening the default database", () => {
    const database = resolve("data/app.db");
    const before = captureSqliteFingerprint(database);
    const env = { ...process.env };
    delete env.E2E_SANDBOX_ROOT;
    delete env.SQLITE_PATH;
    delete env.PRIVATE_STORAGE_DIR;
    const result = spawnSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", "node_modules\\.bin\\tsx.cmd tests\\helpers\\seed-e2e.ts"], { cwd:process.cwd(), env, encoding:"utf8" });
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).toMatch(/E2E_SANDBOX_ROOT/);
    expect(fingerprintsEqual(before, captureSqliteFingerprint(database))).toBe(true);
  });
});
