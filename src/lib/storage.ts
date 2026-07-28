import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";

export function createPrivateStorage(rootDirectory: string) {
  const root = resolve(rootDirectory);

  function resolveKey(key: string) {
    const target = resolve(root, key);
    if (target !== root && !target.startsWith(`${root}${sep}`)) {
      throw new Error("Storage key resolves outside private storage root");
    }
    return target;
  }

  return {
    async put(key: string, bytes: Buffer) {
      const target = resolveKey(key);
      await mkdir(dirname(target), { recursive: true });
      const temporary = `${target}.${randomUUID()}.tmp`;
      await writeFile(temporary, bytes);
      await rename(temporary, target);
    },
    async read(key: string) {
      return readFile(resolveKey(key));
    },
    async delete(key: string) {
      await rm(resolveKey(key), { force: true });
    },
  };
}
