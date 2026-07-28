import { createHash } from "node:crypto";
import { existsSync, lstatSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, relative, resolve, sep } from "node:path";

export type E2eSandbox = { root:string; sqlitePath:string; storageDir:string };
type ContainmentEnv = { [key:string]:string|undefined; E2E_SANDBOX_ROOT?:string; SQLITE_PATH?:string; PRIVATE_STORAGE_DIR?:string };
type FileFingerprint = { exists:false } | { exists:true; size:number; mtimeMs:number; hash:string };
export type SqliteFingerprint = Record<"main"|"wal"|"shm", FileFingerprint>;

export function createE2eSandbox(runId:string):E2eSandbox {
  if (!/^[a-zA-Z0-9-]+$/.test(runId)) throw new Error("Invalid E2E run id");
  const root = resolve("tests/.tmp", runId);
  return { root, sqlitePath:resolve(root, "app.db"), storageDir:resolve(root, "files") };
}

export function isSafeE2eSandboxPath(candidate:string) {
  const tempRoot = resolve("tests/.tmp");
  const resolved = resolve(candidate);
  return resolved.startsWith(`${tempRoot}${sep}`) && resolved !== tempRoot;
}

function assertExistingPathHasNoLinks(path:string) {
  const workspace = resolve(".");
  const target = resolve(path);
  const segments = relative(workspace, target).split(/[\\/]/).filter(Boolean);
  let current = workspace;
  for (const segment of segments) {
    current = resolve(current, segment);
    if (!existsSync(current)) break;
    if (lstatSync(current).isSymbolicLink()) throw new Error(`E2E sandbox cannot traverse symlink/junction: ${current}`);
    if (realpathSync(current) !== current) throw new Error(`E2E sandbox real path escaped: ${current}`);
  }
}

export function assertE2eContainment(env:ContainmentEnv):E2eSandbox {
  for (const key of ["E2E_SANDBOX_ROOT", "SQLITE_PATH", "PRIVATE_STORAGE_DIR"] as const) {
    if (!env[key]?.trim()) throw new Error(`${key} is required for isolated E2E`);
  }
  const root = resolve(env.E2E_SANDBOX_ROOT!);
  const sqlitePath = resolve(env.SQLITE_PATH!);
  const storageDir = resolve(env.PRIVATE_STORAGE_DIR!);
  const tempRoot = resolve("tests/.tmp");
  if (dirname(root) !== tempRoot || !isSafeE2eSandboxPath(root)) throw new Error("E2E_SANDBOX_ROOT must be one run directory directly below tests/.tmp");
  if (dirname(sqlitePath) !== root || basename(sqlitePath) !== "app.db") throw new Error("SQLITE_PATH must be <E2E_SANDBOX_ROOT>/app.db");
  if (dirname(storageDir) !== root || basename(storageDir) !== "files") throw new Error("PRIVATE_STORAGE_DIR must be <E2E_SANDBOX_ROOT>/files");
  assertExistingPathHasNoLinks(tempRoot);
  assertExistingPathHasNoLinks(root);
  assertExistingPathHasNoLinks(storageDir);
  return { root, sqlitePath, storageDir };
}

function fingerprint(path:string):FileFingerprint {
  if (!existsSync(path)) return { exists:false };
  const stat = statSync(path);
  return { exists:true, size:stat.size, mtimeMs:stat.mtimeMs, hash:createHash("sha256").update(readFileSync(path)).digest("hex") };
}

export function captureSqliteFingerprint(databasePath:string):SqliteFingerprint {
  return { main:fingerprint(databasePath), wal:fingerprint(`${databasePath}-wal`), shm:fingerprint(`${databasePath}-shm`) };
}

export function fingerprintsEqual(left:SqliteFingerprint, right:SqliteFingerprint) {
  return JSON.stringify(left) === JSON.stringify(right);
}
