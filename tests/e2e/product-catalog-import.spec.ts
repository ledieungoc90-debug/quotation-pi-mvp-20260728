import { expect, test } from "@playwright/test";

const catalogPath = process.env.HAT_CATALOG_PDF;
test.skip(!catalogPath, "Set HAT_CATALOG_PDF to run the real catalog acceptance test");

test("previews and imports the real 88-product hat catalog", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/settings/products/import");
  await page.getByLabel("产品目录 PDF").setInputFiles(catalogPath!);
  await page.getByRole("button", { name: "生成导入预览" }).click();
  await expect(page.getByText("共 88 款；有效 88 款；需要确认 0 款")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText("Baseball Cap A-001")).toBeVisible();
  await expect(page.getByText("Baseball Cap C-016")).toBeVisible();
  await page.getByRole("button", { name: "导入有效产品" }).click();
  await expect(page).toHaveURL(/\/settings\/products\?imported=\d+&updated=\d+/, { timeout: 60_000 });
  const resultUrl = new URL(page.url());
  expect(Number(resultUrl.searchParams.get("imported")) + Number(resultUrl.searchParams.get("updated"))).toBe(88);
  await expect(page.getByText("A-001", { exact: true })).toBeVisible();
});
