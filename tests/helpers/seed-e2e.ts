import { assertE2eContainment } from "./e2e-sandbox";

async function seed() {
  const sandbox = assertE2eContainment(process.env);
  const [{ createPrivateStorage }, { sqlite }, products, companies, workspace] = await Promise.all([
    import("@/lib/storage"),
    import("@/db/client"),
    import("@/modules/products/service"),
    import("@/modules/settings/company-service"),
    import("@/modules/settings/workspace-companies"),
  ]);
  const imageKey = "products/e2e-hat.png";
  await createPrivateStorage(sandbox.storageDir).put(imageKey, Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64"));
  const fixtures = process.env.HAT_CATALOG_PDF ? [["E2E-001", "Test Organizer"]] : [["A-001", "Baseball Cap A-001"], ["C-016", "Baseball Cap C-016"], ["E2E-001", "Test Organizer"]];
  for (const [code, name] of fixtures as Array<[string,string]>) {
    const existing = (products.listProducts(code, true) as any[]).find((product) => product.code === code);
    products.saveProduct({ code, nameEn:name, category:code === "E2E-001" ? "Organizer" : "Baseball Cap", unit:"PCS", imageKey:code === "E2E-001" ? undefined : imageKey, referencePriceMinor:null, source:"e2e", active:true }, existing?.id);
  }
  const { viwanId, panvetorId } = workspace.ensureWorkspaceCompanies();
  companies.saveCompanyProfile({ internalName:"维万", company:"Viwan Trading Co., Ltd.", address:"Guangzhou, China", contact:"E2E Contact", phone:"+86 20 1234", email:"e2e@example.com" }, viwanId);
  sqlite.prepare("DELETE FROM payment_terms WHERE company_id=?").run(viwanId);
  sqlite.prepare("DELETE FROM bank_accounts WHERE company_id=?").run(viwanId);
  const paymentId = companies.saveCompanyPayment(viwanId, { label:"维万 T/T", body:"T/T, 30% in advance and 70% before shipment." });
  const bankId = companies.saveCompanyBank(viwanId, { label:"维万 USD", accountName:"Viwan Trading Co., Ltd.", accountNumber:"VIWAN-001", swift:"VIWANCN", bankName:"Viwan Bank" });
  companies.setCompanyDefaults(viwanId, { paymentId, bankId });
  sqlite.prepare("DELETE FROM payment_terms WHERE company_id=?").run(panvetorId);
  sqlite.prepare("DELETE FROM bank_accounts WHERE company_id=?").run(panvetorId);
  companies.setCompanyDefaults(panvetorId, { paymentId:null, bankId:null });
  companies.setDefaultCompany(viwanId);
  companies.setLastUsedCompany(viwanId);
}

seed().catch((error) => { console.error(error); process.exitCode = 1; });
