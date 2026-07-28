import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;

const { sqlite } = await import("@/db/client");
const { getCompanyProfile, getPreferredCompany, saveCompanyProfile, setCompanyActive } = await import("@/modules/settings/company-service");
const { ensureWorkspaceCompanies, loadWorkspaceCompanies, selectWorkspaceCompany } = await import("@/modules/settings/workspace-companies");

afterAll(() => sqlite.close());

it("persists the selected company as the next preferred company", async () => {
  const { panvetorId } = ensureWorkspaceCompanies();

  await selectWorkspaceCompany(panvetorId);

  expect(getPreferredCompany()?.id).toBe(panvetorId);
});

it("rejects companies outside the active workspace presets", () => {
  ensureWorkspaceCompanies();
  const legacyId = saveCompanyProfile({ internalName:"Legacy", company:"Legacy", address:"A", phone:"1", email:"" });

  expect(() => selectWorkspaceCompany(legacyId)).toThrow("工作区公司不可用");
  expect(() => selectWorkspaceCompany("missing-company")).toThrow("工作区公司不可用");
});

it("keeps homepage company loading read-only and returns a current displayed company", () => {
  const { viwanId, panvetorId } = ensureWorkspaceCompanies();
  const before = sqlite.prepare("SELECT id,updated_at,is_default,active FROM company_profiles ORDER BY id").all();

  const first = loadWorkspaceCompanies();
  const second = loadWorkspaceCompanies();

  expect(second).toEqual(first);
  expect(first.companyIds).toContain(first.currentCompanyId);
  expect(sqlite.prepare("SELECT id,updated_at,is_default,active FROM company_profiles ORDER BY id").all()).toEqual(before);

  sqlite.prepare("UPDATE company_profiles SET is_default=CASE WHEN id=? THEN 1 ELSE 0 END").run(panvetorId);
  setCompanyActive(viwanId, false);
  const inactiveBefore = getCompanyProfile(viwanId);
  const afterDisable = loadWorkspaceCompanies();
  expect(afterDisable.companyIds).not.toContain(viwanId);
  expect(getCompanyProfile(viwanId)).toEqual(inactiveBefore);
  expect(afterDisable.companyIds).toContain(afterDisable.currentCompanyId);
});
