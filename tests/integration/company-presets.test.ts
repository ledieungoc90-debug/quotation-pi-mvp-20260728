import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { migrate, sqlite } = await import("@/db/client");

afterAll(() => sqlite.close());

it("migrates legacy company, payment, and bank data exactly once", () => {
  const now = new Date().toISOString();
  sqlite.exec(`
    CREATE TABLE company_settings (id TEXT PRIMARY KEY, company TEXT NOT NULL, address TEXT NOT NULL, phone TEXT NOT NULL, email TEXT, logo_key TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE payment_terms (id TEXT PRIMARY KEY, label TEXT NOT NULL, body TEXT NOT NULL, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE bank_accounts (id TEXT PRIMARY KEY, label TEXT NOT NULL, account_name TEXT NOT NULL, account_number TEXT NOT NULL, swift TEXT NOT NULL, bank_name TEXT NOT NULL, bank_address TEXT, country TEXT, bank_code TEXT, branch_code TEXT, active INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
  `);
  sqlite.prepare("INSERT INTO company_settings VALUES (?,?,?,?,?,?,?,?)").run("legacy", "Legacy Trading Ltd.", "Guangzhou", "+86 20", "sales@example.com", null, now, now);
  sqlite.prepare("INSERT INTO payment_terms VALUES (?,?,?,?,?,?)").run("pay-1", "T/T", "30% deposit", 1, now, now);
  sqlite.prepare("INSERT INTO bank_accounts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").run("bank-1", "USD", "Legacy Trading Ltd.", "001", "TESTCN", "Test Bank", "", "CN", "", "", 1, now, now);

  migrate();
  migrate();

  const profiles = sqlite.prepare("SELECT * FROM company_profiles").all() as any[];
  expect(profiles).toHaveLength(1);
  expect(profiles[0]).toMatchObject({ company:"Legacy Trading Ltd.", is_default:1, active:1 });
  expect(sqlite.prepare("SELECT company_id FROM payment_terms WHERE id='pay-1'").get()).toMatchObject({ company_id:profiles[0].id });
  expect(sqlite.prepare("SELECT company_id FROM bank_accounts WHERE id='bank-1'").get()).toMatchObject({ company_id:profiles[0].id });
  expect(sqlite.prepare("SELECT value FROM app_preferences WHERE key='last_company_id'").get()).toMatchObject({ value:profiles[0].id });
});

it("selects last-used company and falls back to the active default", async () => {
  const service = await import("@/modules/settings/company-service");
  const alpha = service.saveCompanyProfile({ internalName:"Alpha", company:"Alpha Trading Ltd.", address:"Guangzhou", contact:"Amy", phone:"100", email:"alpha@example.com" });
  const beta = service.saveCompanyProfile({ internalName:"Beta", company:"Beta Export Ltd.", address:"Shenzhen", contact:"Ben", phone:"200", email:"beta@example.com" });
  service.setDefaultCompany(alpha);
  service.setLastUsedCompany(beta);
  expect(service.getPreferredCompany()?.id).toBe(beta);
  service.setCompanyActive(beta,false);
  expect(service.getPreferredCompany()?.id).toBe(alpha);
});

it("isolates payment and bank presets by company", async () => {
  const service = await import("@/modules/settings/company-service");
  const alpha = service.saveCompanyProfile({ internalName:"Preset Alpha", company:"Preset Alpha Ltd.", address:"A", contact:"", phone:"1", email:"" });
  const beta = service.saveCompanyProfile({ internalName:"Preset Beta", company:"Preset Beta Ltd.", address:"B", contact:"", phone:"2", email:"" });
  const alphaPayment = service.saveCompanyPayment(alpha,{label:"Alpha T/T",body:"Alpha payment"});
  const betaPayment = service.saveCompanyPayment(beta,{label:"Beta T/T",body:"Beta payment"});
  const alphaBank = service.saveCompanyBank(alpha,{label:"Alpha USD",accountName:"Alpha",accountNumber:"A1",swift:"AAA",bankName:"A Bank"});
  service.setCompanyDefaults(alpha,{paymentId:alphaPayment,bankId:alphaBank});
  expect(service.getCompanyPresetBundle(alpha).payments.map((item:any)=>item.id)).toEqual([alphaPayment]);
  expect(service.getCompanyPresetBundle(alpha).banks.map((item:any)=>item.id)).toEqual([alphaBank]);
  expect(service.getCompanyPresetBundle(beta).payments.map((item:any)=>item.id)).toEqual([betaPayment]);
});

it("stores a per-company default product source and rejects unavailable ones", async () => {
  const service = await import("@/modules/settings/company-service");
  const { bootstrapDefaultProductSources, FEISHU_SOURCE_ID } = await import(
    "@/modules/product-sources/bootstrap"
  );
  bootstrapDefaultProductSources();
  const company = service.saveCompanyProfile({ internalName:"Source Co", company:"Source Co Ltd.", address:"C", contact:"", phone:"3", email:"" });
  service.setCompanyDefaults(company,{productSourceId:FEISHU_SOURCE_ID});
  expect(service.getCompanyProfile(company)?.default_product_source_id).toBe(FEISHU_SOURCE_ID);
  expect(()=>service.setCompanyDefaults(company,{productSourceId:"source-missing"})).toThrow("默认产品库不可用");
  service.setCompanyDefaults(company,{productSourceId:null});
  expect(service.getCompanyProfile(company)?.default_product_source_id).toBeNull();
});
