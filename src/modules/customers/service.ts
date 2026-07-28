import { randomUUID } from "node:crypto";
import { migrate, sqlite } from "@/db/client";
import { customerInput, type CustomerInput } from "./schemas";

export function searchCustomers(query = "") { migrate(); const term = `%${query.trim()}%`; return sqlite.prepare("SELECT * FROM customers WHERE company LIKE ? OR COALESCE(contact,'') LIKE ? ORDER BY updated_at DESC LIMIT 30").all(term, term); }
export function upsertCustomer(input: CustomerInput, id?: string) {
  migrate(); const value = customerInput.parse(input); const now = new Date().toISOString(); const customerId = id ?? randomUUID();
  sqlite.prepare(`INSERT INTO customers (id,company,address,contact,email,phone,country,destination,created_at,updated_at) VALUES (@id,@company,@address,@contact,@email,@phone,@country,@destination,@now,@now)
  ON CONFLICT(id) DO UPDATE SET company=@company,address=@address,contact=@contact,email=@email,phone=@phone,country=@country,destination=@destination,updated_at=@now`).run({ id: customerId, ...value, now }); return customerId;
}
