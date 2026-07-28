import Database from "better-sqlite3";
import { cp, mkdir, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

async function exists(path: string) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  const source = resolve(process.env.SQLITE_PATH ?? "./data/app.db");
  const files = resolve(process.env.PRIVATE_STORAGE_DIR ?? "./data/files");
  const stamp = new Date().toISOString().replaceAll(":", "-");
  const target = resolve(process.argv[2] ?? `./backups/${stamp}`);

  await mkdir(target, { recursive: true });
  const db = new Database(source);
  await db.backup(join(target, "app.db"));
  db.close();

  const targetFiles = join(target, "files");
  if (await exists(files)) {
    await cp(files, targetFiles, { recursive: true, force: true });
  } else {
    await mkdir(targetFiles, { recursive: true });
  }

  await writeFile(
    join(target, "manifest.json"),
    JSON.stringify(
      { createdAt: new Date().toISOString(), database: "app.db", files: "files" },
      null,
      2,
    ),
  );
  console.log(target);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
