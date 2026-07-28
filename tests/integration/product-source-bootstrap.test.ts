import { afterAll, expect, it } from "vitest";
import { randomUUID } from "node:crypto";

process.env.SQLITE_PATH = `./data/test-${randomUUID()}.db`;
const { migrate, sqlite } = await import("@/db/client");
const { bootstrapDefaultProductSources } = await import(
  "@/modules/product-sources/bootstrap"
);
const { ensureWorkspaceCompanies } = await import(
  "@/modules/settings/workspace-companies"
);

afterAll(() => sqlite.close());

it("creates one default tenant and two product sources on repeated runs", () => {
  migrate();
  ensureWorkspaceCompanies();
  const first = bootstrapDefaultProductSources();
  const second = bootstrapDefaultProductSources();

  expect(second).toEqual(first);
  expect(
    sqlite.prepare("SELECT COUNT(*) count FROM tenants").get(),
  ).toEqual({ count: 1 });
  expect(
    sqlite.prepare("SELECT COUNT(*) count FROM product_sources").get(),
  ).toEqual({ count: 2 });
  expect(
    sqlite
      .prepare("SELECT name FROM product_sources ORDER BY id")
      .all()
      .map((row: any) => row.name),
  ).toEqual([
    "保定美林｜汽车毛巾产品目录",
    "本地产品库",
  ]);
  expect(
    sqlite
      .prepare(
        "SELECT COUNT(*) count FROM company_profiles WHERE tenant_id=? AND default_product_source_id=?",
      )
      .get(first.tenantId, first.feishuSourceId),
  ).toEqual({ count: 2 });
});
