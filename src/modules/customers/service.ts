import { randomUUID } from "node:crypto";
import { migrate, sqlite } from "@/db/client";
import { customerInput, type CustomerInput } from "./schemas";

let dedupeRan = false;
export function searchCustomers(query = "") { migrate(); if (!dedupeRan) { dedupeRan = true; dedupeCustomers(); } const term = `%${query.trim()}%`; return sqlite.prepare("SELECT * FROM customers WHERE company LIKE ? OR COALESCE(contact,'') LIKE ? ORDER BY updated_at DESC LIMIT 30").all(term, term); }
export function dedupeCustomers() {
  migrate();
  // 相同公司名（忽略大小写与首尾空白）只保留最近更新的一条。
  sqlite.prepare(`DELETE FROM customers WHERE id NOT IN (
    SELECT id FROM (
      SELECT id, ROW_NUMBER() OVER (
        PARTITION BY lower(trim(company)) ORDER BY updated_at DESC, id
      ) rn FROM customers
    ) WHERE rn = 1
  )`).run();
}
export function upsertCustomer(input: CustomerInput, id?: string) {
  migrate(); const value = customerInput.parse(input); const now = new Date().toISOString();
  const existing = id ? undefined : (sqlite.prepare("SELECT id FROM customers WHERE lower(trim(company))=lower(trim(?)) ORDER BY updated_at DESC LIMIT 1").get(value.company) as { id: string } | undefined);
  const customerId = id ?? existing?.id ?? randomUUID();
  sqlite.prepare(`INSERT INTO customers (id,company,address,contact,email,phone,country,destination,created_at,updated_at) VALUES (@id,@company,@address,@contact,@email,@phone,@country,@destination,@now,@now)
  ON CONFLICT(id) DO UPDATE SET company=@company,address=@address,contact=@contact,email=@email,phone=@phone,country=@country,destination=@destination,updated_at=@now`).run({ id: customerId, ...value, now }); return customerId;
}
