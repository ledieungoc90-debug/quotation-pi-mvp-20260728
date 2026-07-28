import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { sqlite } = await import("@/db/client");
const {
  getCompanyProfile,
  getPreferredCompany,
  listCompanyProfiles,
  saveCompanyProfile,
  setCompanyActive,
} = await import("@/modules/settings/company-service");
const { saveProduct } = await import("@/modules/products/service");
const {
  ensureWorkspaceCompanies,
  isCompanyComplete,
  listWorkspaceProducts,
} = await import("@/modules/settings/workspace-companies");

afterAll(() => sqlite.close());

function clearCompanies() {
  sqlite.exec("DELETE FROM payment_terms; DELETE FROM bank_accounts; DELETE FROM app_preferences; DELETE FROM company_profiles;");
}

it("creates Viwan and Panvetor exactly once without inventing complete profile data", () => {
  const first = ensureWorkspaceCompanies();
  const second = ensureWorkspaceCompanies();

  expect(second).toEqual(first);
  expect(listCompanyProfiles().filter((company) => ["维万", "Panvetor"].includes(company.internal_name))).toHaveLength(2);
  expect(getPreferredCompany()?.id).toBe(first.viwanId);
  expect(getCompanyProfile(first.viwanId)).toMatchObject({ company: "维万", address: "", phone: "" });
  expect(isCompanyComplete(getCompanyProfile(first.viwanId)!)).toBe(false);
  expect(isCompanyComplete(getCompanyProfile(first.panvetorId)!)).toBe(false);
});

it("maps an existing default company to Viwan and preserves historical companies", () => {
  const legacyId = saveCompanyProfile({
    internalName: "Legacy Default",
    company: "Legacy Trading Ltd.",
    address: "Guangzhou",
    contact: "Amy",
    phone: "100",
    email: "legacy@example.com",
  });
  const historicalId = saveCompanyProfile({
    internalName: "Historical",
    company: "Historical Ltd.",
    address: "Shenzhen",
    contact: "",
    phone: "200",
    email: "",
  });

  sqlite.prepare("DELETE FROM company_profiles WHERE internal_name IN ('维万','Panvetor')").run();
  sqlite.prepare("UPDATE company_profiles SET is_default=CASE WHEN id=? THEN 1 ELSE 0 END").run(legacyId);
  const result = ensureWorkspaceCompanies();

  expect(result.viwanId).toBe(legacyId);
  expect(getCompanyProfile(legacyId)).toMatchObject({ internal_name: "维万", company: "Legacy Trading Ltd.", address: "Guangzhou", phone: "100" });
  expect(getCompanyProfile(historicalId)).toBeDefined();
});

it("keeps all products shared between both companies", () => {
  const productId = saveProduct({ code: "SHARED-001", nameEn: "Shared product", unit: "PCS" });
  const { viwanId, panvetorId } = ensureWorkspaceCompanies();

  expect(listWorkspaceProducts(viwanId).map((product) => product.code)).toEqual(listWorkspaceProducts(panvetorId).map((product) => product.code));
  expect(listWorkspaceProducts(viwanId).some((product) => product.id === productId)).toBe(true);
});

it("preserves an inactive Viwan preset during repeated bootstrap", () => {
  clearCompanies();
  const viwanId = saveCompanyProfile({ internalName:"维万", company:"Viwan Ltd.", address:"Guangzhou", phone:"100", email:"" });
  setCompanyActive(viwanId, false);

  const result = ensureWorkspaceCompanies();

  expect(result.viwanId).toBe(viwanId);
  expect(getCompanyProfile(viwanId)).toMatchObject({ active:0, is_default:1 });
});

it("preserves an inactive Panvetor preset during repeated bootstrap", () => {
  clearCompanies();
  saveCompanyProfile({ internalName:"维万", company:"Viwan Ltd.", address:"Guangzhou", phone:"100", email:"" });
  const panvetorId = saveCompanyProfile({ internalName:"Panvetor", company:"Panvetor", address:"Shenzhen", phone:"200", email:"" });
  setCompanyActive(panvetorId, false);

  const result = ensureWorkspaceCompanies();

  expect(result.panvetorId).toBe(panvetorId);
  expect(getCompanyProfile(panvetorId)?.active).toBe(0);
});

it("preserves an inactive named preset without renaming the active historical default", () => {
  clearCompanies();
  const historicalId = saveCompanyProfile({ internalName:"Current Default", company:"Current Ltd.", address:"Shanghai", phone:"300", email:"" });
  const inactiveViwanId = saveCompanyProfile({ internalName:"维万", company:"Viwan Ltd.", address:"Guangzhou", phone:"100", email:"" });
  setCompanyActive(inactiveViwanId, false);

  const result = ensureWorkspaceCompanies();

  expect(result.viwanId).toBe(inactiveViwanId);
  expect(getCompanyProfile(inactiveViwanId)).toMatchObject({ active:0, is_default:0 });
  expect(getCompanyProfile(historicalId)).toMatchObject({ internal_name:"Current Default", active:1, is_default:1 });
});

it("rolls back all bootstrap writes when creating Panvetor fails", () => {
  clearCompanies();
  const legacyId = saveCompanyProfile({ internalName:"Existing Default", company:"Existing Ltd.", address:"Shanghai", phone:"200", email:"" });
  sqlite.exec(`CREATE TRIGGER reject_panvetor BEFORE INSERT ON company_profiles
    WHEN NEW.internal_name='Panvetor' BEGIN SELECT RAISE(ABORT, 'forced Panvetor failure'); END;`);

  expect(() => ensureWorkspaceCompanies()).toThrow("forced Panvetor failure");
  expect(listCompanyProfiles().some((company) => company.internal_name === "Panvetor")).toBe(false);
  expect(getCompanyProfile(legacyId)?.internal_name).toBe("Existing Default");

  sqlite.exec("DROP TRIGGER reject_panvetor");
});
