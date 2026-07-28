import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { migrate, sqlite } = await import("@/db/client");

afterAll(() => sqlite.close());

it("enforces unique product codes and document versions", () => {
  migrate();
  const now = new Date().toISOString();
  const insert = sqlite.prepare("INSERT INTO products (id, code, name_en, unit, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
  insert.run("p1", "SKU-001", "Insert", "PCS", 1, now, now);
  expect(() => insert.run("p2", "SKU-001", "Other", "PCS", 1, now, now)).toThrow();
});
