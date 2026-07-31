import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import * as schema from "./schema";
import { randomUUID } from "node:crypto";

const filename = resolve(
  /* turbopackIgnore: true */ process.env.SQLITE_PATH ?? "./data/app.db",
);
mkdirSync(dirname(filename), { recursive: true });
export const sqlite = new Database(filename);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("busy_timeout = 5000");
export const db = drizzle(sqlite, { schema });

export function migrate() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS company_settings (id TEXT PRIMARY KEY, company TEXT NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL, email TEXT, logo_key TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS company_profiles (id TEXT PRIMARY KEY, internal_name TEXT NOT NULL, company TEXT NOT NULL, address TEXT NOT NULL, contact TEXT, phone TEXT NOT NULL, email TEXT, logo_key TEXT, default_payment_id TEXT, default_bank_id TEXT, is_default INTEGER NOT NULL, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS app_preferences (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, company TEXT NOT NULL, address TEXT NOT NULL, contact TEXT, email TEXT, phone TEXT, country TEXT, destination TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name_en TEXT NOT NULL, name_zh TEXT, description TEXT, unit TEXT NOT NULL, image_key TEXT, reference_price_minor INTEGER, reference_currency TEXT, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS payment_terms (id TEXT PRIMARY KEY, label TEXT NOT NULL, body TEXT NOT NULL, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS bank_accounts (id TEXT PRIMARY KEY, label TEXT NOT NULL, account_name TEXT NOT NULL, account_number TEXT NOT NULL, swift TEXT NOT NULL, bank_name TEXT NOT NULL, bank_address TEXT, country TEXT, bank_code TEXT, branch_code TEXT, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS settings_defaults (id TEXT PRIMARY KEY, currency TEXT NOT NULL, trade_term TEXT NOT NULL, valid_days INTEGER NOT NULL, delivery TEXT, notes TEXT, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, number TEXT NOT NULL UNIQUE, type TEXT NOT NULL, status TEXT NOT NULL, customer_id TEXT, buyer_company TEXT NOT NULL, currency TEXT NOT NULL, total_minor INTEGER NOT NULL, snapshot_json TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS document_versions (id TEXT PRIMARY KEY, document_id TEXT NOT NULL, version INTEGER NOT NULL, snapshot_json TEXT NOT NULL, excel_key TEXT NOT NULL, pdf_key TEXT NOT NULL, created_at TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'READY', UNIQUE(document_id, version));
    CREATE TABLE IF NOT EXISTS tenants (id TEXT PRIMARY KEY, name TEXT NOT NULL, default_product_source_id TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS product_sources (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, enabled INTEGER NOT NULL, config_json TEXT NOT NULL, secret_ref TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(tenant_id,name));
  `);
  const addColumn=(table:string,column:string,definition:string)=>{const columns=sqlite.prepare(`PRAGMA table_info(${table})`).all() as Array<{name:string}>;if(!columns.some((item)=>item.name===column)){try{sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);}catch(error){if(!(error instanceof Error&&error.message.includes("duplicate column name")))throw error;}}};
  addColumn("payment_terms","company_id","TEXT");
  addColumn("bank_accounts","company_id","TEXT");
  addColumn("company_profiles","default_payment_id","TEXT");
  addColumn("company_profiles","default_bank_id","TEXT");
  addColumn("products","category","TEXT");
  addColumn("products","source","TEXT");
  addColumn("document_versions","status","TEXT NOT NULL DEFAULT 'READY'");
  addColumn("company_profiles","tenant_id","TEXT");
  addColumn("company_profiles","default_product_source_id","TEXT");
  addColumn("documents","tenant_id","TEXT");
  addColumn("documents","product_source_id","TEXT");
  addColumn("documents","product_source_name","TEXT");
  addColumn("tenants","default_product_source_id","TEXT");
  addColumn("documents","feishu_order_record_id","TEXT");
  addColumn("documents","feishu_order_line_ids","TEXT");
  addColumn("documents","feishu_sync_state","TEXT");
  addColumn("documents","feishu_sync_error","TEXT");
  sqlite.transaction(()=>{
    let profile=sqlite.prepare("SELECT id FROM company_profiles ORDER BY created_at LIMIT 1").get() as {id:string}|undefined;
    const legacy=sqlite.prepare("SELECT * FROM company_settings LIMIT 1").get() as any;
    if(!profile&&legacy){const id=randomUUID();sqlite.prepare(`INSERT INTO company_profiles(id,internal_name,company,address,contact,phone,email,logo_key,is_default,active,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,1,1,?,?)`).run(id,legacy.company,legacy.company,legacy.address,"",legacy.phone,legacy.email??"",legacy.logo_key??null,legacy.created_at,legacy.updated_at);profile={id};}
    if(profile){const now=new Date().toISOString();sqlite.prepare("UPDATE payment_terms SET company_id=? WHERE company_id IS NULL").run(profile.id);sqlite.prepare("UPDATE bank_accounts SET company_id=? WHERE company_id IS NULL").run(profile.id);sqlite.prepare("INSERT INTO app_preferences(key,value,updated_at) VALUES('last_company_id',?,?) ON CONFLICT(key) DO NOTHING").run(profile.id,now);}
  })();
}
