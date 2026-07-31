import { expect, test } from "@playwright/test";

const catalogPath = process.env.HAT_CATALOG_PDF;

test("imports the real catalog before company workspace acceptance", async ({ page }) => {
  test.skip(!catalogPath, "Set HAT_CATALOG_PDF for the real catalog flow");
  test.setTimeout(180_000);
  await page.goto("/settings/products/import");
  await page.getByLabel("产品目录 PDF").setInputFiles(catalogPath!);
  await page.getByRole("button", { name:"生成导入预览" }).click();
  await expect(page.getByText("共 88 款；有效 88 款；需要确认 0 款")).toBeVisible({ timeout:120_000 });
  await page.getByRole("button", { name:"导入有效产品" }).click();
  await expect(page).toHaveURL(/\/settings\/products\?imported=\d+&updated=\d+/);
});

async function selectSharedProduct(page: import("@playwright/test").Page, code: string) {
  await page.getByRole("button", { name:"从产品库选择" }).click();
  await page.getByRole("textbox", { name: "搜索产品" }).fill(code);
  await page.getByRole("button", { name:new RegExp(`^${code} `) }).click();
  await expect(page.getByRole("row", { name:new RegExp(code) })).toBeVisible();
}

test("completes the customer-first AI workspace journey", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("维万AI超级助手");
  await expect(page.getByRole("heading", { name:"创建新的 PI" })).toBeVisible();

  const customer = page.getByRole("heading", { name:"1 客户资料" });
  expect(await customer.evaluate((node) => Boolean(node.compareDocumentPosition(document.querySelector("#product")!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);

  await page.getByRole("group", { name: "单据类型" }).getByRole("button", { name: "PI", exact: true }).click();
  await page.getByLabel("客户公司", { exact:true }).fill("Buyer Ltd.");
  await page.getByLabel("地址", { exact:true }).fill("London");
  await selectSharedProduct(page, "A-001");
  await page.getByLabel("单价", { exact:true }).fill("12.50");
  await expect(page.getByRole("heading", { name:"PI 实时预览" })).toBeVisible();
  await expect(page.getByLabel("预览客户公司")).toHaveValue("Buyer Ltd.");
  await expect(page.getByLabel("预览产品代码 1")).toHaveValue("A-001");
  await page.getByRole("button", { name:"保存草稿" }).click();
  await expect(page).toHaveURL(/\/documents\/[a-f0-9-]+$/);
});

test("recognizes pasted WhatsApp customer details and keeps them editable", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByLabel("贸易条款", { exact:true })).toHaveValue("EXW");

  await page.getByRole("button", { name:"粘贴客户信息" }).click();
  await page.getByLabel("客户信息原文").fill(
    "Colonia Murua calle camino viejo al Murua # 400-3 CP: 22455 entre chois y San Blas Tijuana Baja California México (52664)586- 86-72 - José Torres",
  );
  await page.getByRole("button", { name:"识别并填入" }).click();

  await expect(page.getByLabel("联系人", { exact:true })).toHaveValue("José Torres");
  await expect(page.getByLabel("电话", { exact:true })).toHaveValue("+52 664 586 8672");
  await expect(page.getByLabel("国家/地区", { exact:true })).toHaveValue("México");
  await expect(page.getByLabel("目的地", { exact:true })).toHaveValue("Tijuana, Baja California");
  await expect(page.getByRole("status")).toContainText("未识别：客户公司");

  await page.getByLabel("联系人", { exact:true }).fill("José T.");
  await expect(page.getByLabel("联系人", { exact:true })).toHaveValue("José T.");
});

test("recognizes a repeated Spanish address locally and keeps it editable", async ({ page }) => {
  const spanishAddress =
    "Spain, (Madrid) Alcobendas CP.28100, avd. de España No17, parking or basement -1, letter A, washing workshop (in the parking lot of the La Gran Manzana Dolce vita Shopping Center)";

  await page.goto("/");
  await page.getByRole("button", { name:"粘贴客户信息" }).click();
  await page.getByLabel("客户信息原文").fill(spanishAddress + spanishAddress);
  await page.getByRole("button", { name:"识别并填入" }).click();

  await expect(page.getByLabel("国家/地区", { exact:true })).toHaveValue("Spain");
  await expect(page.getByLabel("目的地", { exact:true })).toHaveValue("Alcobendas, Madrid");
  await expect(page.getByLabel("地址", { exact:true })).toHaveValue(
    "CP.28100, avd. de España No17, parking or basement -1, letter A, washing workshop (in the parking lot of the La Gran Manzana Dolce vita Shopping Center)",
  );

  await page.getByLabel("目的地", { exact:true }).fill("Alcobendas / Madrid");
  await expect(page.getByLabel("目的地", { exact:true })).toHaveValue("Alcobendas / Madrid");
});

test("restores every unsaved field after reload and clears it after save", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "单据类型" }).getByRole("button", { name: "PI", exact: true }).click();
  await page.getByLabel("客户公司", { exact:true }).fill("Reload Buyer");
  await page.getByLabel("地址", { exact:true }).fill("Madrid");
  await selectSharedProduct(page, "A-001");
  await page.getByLabel("单价", { exact:true }).fill("12.50");
  await page.getByLabel("数量", { exact:true }).fill("3");
  await page.getByLabel("贸易条款", { exact:true }).fill("EXW");
  await expect.poll(() =>
    page.evaluate(() => localStorage.getItem("quotation-pi:draft:new")),
  ).not.toBeNull();

  await page.reload();

  await expect(page.getByLabel("客户公司", { exact:true })).toHaveValue("Reload Buyer");
  await expect(page.getByLabel("地址", { exact:true })).toHaveValue("Madrid");
  await expect(page.getByRole("row", { name:/A-001/ })).toBeVisible();
  await expect(page.getByLabel("单价", { exact:true })).toHaveValue("12.50");
  await expect(page.getByLabel("数量", { exact:true })).toHaveValue("3");
  await page.getByRole("button", { name:"保存草稿" }).click();
  await expect(page).toHaveURL(/\/documents\/[a-f0-9-]+$/);
  expect(
    await page.evaluate(() => localStorage.getItem("quotation-pi:draft:new")),
  ).toBeNull();
});

test("edits, restores, and saves a quotation from its preview", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("预览客户公司").fill("Preview E2E Buyer");
  await page.getByLabel("预览客户地址").fill("Madrid");
  await selectSharedProduct(page, "A-001");
  await page.getByLabel("预览产品名称 1").fill("Custom preview cap");
  await page.getByLabel("预览数量 1").fill("3");
  await page.getByLabel("预览单价 1").fill("12.50");
  await page.getByLabel("预览运费").fill("5.00");
  await page.getByLabel("预览付款说明").fill("100% before shipment");

  await expect(page.getByLabel("客户公司", { exact:true })).toHaveValue("Preview E2E Buyer");
  await expect(page.getByLabel("产品名称", { exact:true })).toHaveValue("Custom preview cap");
  await expect(page.getByText("TOTAL AMOUNT (USD): 42.50")).toBeVisible();
  await expect(page.getByRole("button", { name: "修改产品图片 1" })).toBeVisible();

  await expect.poll(() =>
    page.evaluate(() => localStorage.getItem("quotation-pi:draft:new")),
  ).not.toBeNull();
  await page.reload();
  await expect(page.getByLabel("预览客户公司")).toHaveValue("Preview E2E Buyer");
  await expect(page.getByLabel("预览产品名称 1")).toHaveValue("Custom preview cap");
  await page.getByRole("button", { name: "保存草稿" }).click();
  await expect(page).toHaveURL(/\/documents\/[a-f0-9-]+$/);
  await expect(page.getByText("Preview E2E Buyer")).toBeVisible();
  await page.getByRole("link", { name: "继续编辑" }).click();
  await expect(page.getByLabel("预览产品名称 1")).toHaveValue(
    "Custom preview cap",
  );
});

test("shares products, persists company choice, and binds source ids", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "单据类型" }).getByRole("button", { name: "PI", exact: true }).click();
  const switcher = page.locator('select[aria-label="当前公司"]:visible');
  await switcher.selectOption({ label:"维万" });
  await expect(switcher).toHaveValue(/.+/);
  const viwanId = await switcher.inputValue();
  await expect(page.getByLabel("开票/报价公司")).toHaveValue(viwanId);
  await selectSharedProduct(page, "C-016");

  await switcher.selectOption({ label:"Panvetor" });
  await expect(switcher).not.toHaveValue(viwanId);
  const panvetorId = await switcher.inputValue();
  await expect(page.getByLabel("开票/报价公司")).toHaveValue(panvetorId);
  await page.getByRole("group", { name: "单据类型" }).getByRole("button", { name: "PI", exact: true }).click();
  await page.getByLabel("客户公司", { exact:true }).fill("Panvetor Buyer Ltd.");
  await page.getByLabel("地址", { exact:true }).fill("Shenzhen");
  await expect(page.getByText("公司资料待完善")).toBeVisible();
  await expect(page.getByRole("button", { name:"保存草稿" })).toBeEnabled();
  await expect(page.getByRole("button", { name:"生成正式 PI" })).toBeDisabled();
  await selectSharedProduct(page, "A-001");

  const payload = JSON.parse(await page.locator('input[name="payload"]').inputValue());
  expect(payload.sourceCompanyId).toBe(panvetorId);
  expect(payload.sourcePaymentId).toBeUndefined();
  expect(payload.sourceBankId).toBeUndefined();

  await page.getByRole("button", { name:"保存草稿" }).click();
  await expect(page).toHaveURL(/\/documents\/[a-f0-9-]+$/);
  const documentId = page.url().split("/").at(-1)!;
  const { sqlite } = await import("@/db/client");
  const databasePath = (sqlite.pragma("database_list") as Array<{ file:string }>)[0].file;
  expect(databasePath).toBe(process.env.SQLITE_PATH);
  const row = sqlite.prepare("SELECT snapshot_json FROM documents WHERE id=?").get(documentId) as { snapshot_json:string };
  const saved = JSON.parse(row.snapshot_json);
  expect(saved).toMatchObject({
    buyer:{ company:"Panvetor Buyer Ltd.", address:"Shenzhen" },
    sourceCompanyId:panvetorId,
    lines:[{ productCode:"A-001" }],
  });
  expect(saved.sourcePaymentId).toBeUndefined();
  expect(saved.sourceBankId).toBeUndefined();

  await page.goto("/");
  await expect(page.locator('select[aria-label="当前公司"]:visible')).toHaveValue(panvetorId);
  await expect(page.getByLabel("开票/报价公司")).toHaveValue(panvetorId);
  await expect(page.locator('#customer-list option[value="Panvetor Buyer Ltd."]')).toHaveCount(1);
  await page.getByLabel("客户公司", { exact:true }).fill("Panvetor Buyer Ltd.");
  await expect(page.getByLabel("地址", { exact:true })).toHaveValue("Shenzhen");
});
