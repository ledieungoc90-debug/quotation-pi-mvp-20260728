import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;

const { sqlite } = await import("@/db/client");
const { upsertCustomer, dedupeCustomers, searchCustomers } = await import(
  "@/modules/customers/service"
);

afterAll(() => sqlite.close());

it("reuses the existing customer when the company name matches", () => {
  const first = upsertCustomer({ company: "Acme GmbH", address: "Berlin" });
  const second = upsertCustomer({
    company: "  acme gmbh ",
    address: "Berlin Mitte",
    contact: "Anna",
  });
  expect(second).toBe(first);
  const rows = sqlite
    .prepare("SELECT address,contact FROM customers WHERE id=?")
    .all(first) as Array<{ address: string; contact: string }>;
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ address: "Berlin Mitte", contact: "Anna" });
});

it("removes pre-existing duplicates keeping the newest record", () => {
  const now = new Date().toISOString();
  for (const [id, updated] of [
    ["dup-old", "2026-01-01T00:00:00.000Z"],
    ["dup-new", now],
  ] as const) {
    sqlite
      .prepare(
        "INSERT INTO customers (id,company,address,created_at,updated_at) VALUES (?,?,?,?,?)",
      )
      .run(id, "Duplicated Ltd", "Somewhere", updated, updated);
  }
  dedupeCustomers();
  const rows = sqlite
    .prepare("SELECT id FROM customers WHERE company='Duplicated Ltd'")
    .all() as Array<{ id: string }>;
  expect(rows).toEqual([{ id: "dup-new" }]);
});

it("keeps distinct companies untouched", () => {
  upsertCustomer({ company: "Alpha", address: "A" });
  upsertCustomer({ company: "Beta", address: "B" });
  dedupeCustomers();
  const companies = searchCustomers("").map(
    (row) => (row as { company: string }).company,
  );
  expect(companies).toContain("Alpha");
  expect(companies).toContain("Beta");
});
