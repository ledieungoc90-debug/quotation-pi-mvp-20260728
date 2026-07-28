import { afterEach, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPrivateStorage } from "@/lib/storage";

let root = "";

afterEach(async () => {
  if (root) await rm(root, { recursive: true, force: true });
});

it("round-trips a private file and rejects path traversal", async () => {
  root = await mkdtemp(join(tmpdir(), "pi-storage-"));
  const storage = createPrivateStorage(root);
  await storage.put("products/demo.txt", Buffer.from("demo"));
  expect((await storage.read("products/demo.txt")).toString()).toBe("demo");
  await expect(storage.put("../secret.txt", Buffer.from("x"))).rejects.toThrow("outside");
});
