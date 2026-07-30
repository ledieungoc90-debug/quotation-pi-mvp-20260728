import { expect, test } from "@playwright/test";

test("searches a catalog product, fills its snapshot, and keeps manual edits", async ({ page }) => {
  await page.goto("/documents/new");
  await page.getByRole("button", { name: "从产品库选择" }).click();
  await page.getByRole("textbox", { name: "搜索产品" }).fill("A-001");
  await page.getByRole("button", { name: "A-001 Baseball Cap A-001" }).click();
  await expect(page.getByRole("textbox", { name: "产品代码", exact:true })).toHaveValue("A-001");
  await expect(page.getByRole("textbox", { name: "产品名称", exact:true })).toHaveValue("Baseball Cap A-001");
  await expect(page.getByRole("textbox", { name: "单价", exact:true })).toHaveValue("");
  await expect(page.locator(".preview-image")).toHaveCount(1);
  await page.getByRole("textbox", { name: "产品名称", exact:true }).fill("Custom embroidered cap");
  await expect(page.getByText("Custom embroidered cap")).toBeVisible();
});
