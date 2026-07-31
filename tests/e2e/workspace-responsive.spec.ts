import { expect, test } from "@playwright/test";

const widths = [375, 768, 1024, 1025, 1100, 1280, 1440] as const;

for (const width of widths) {
  test(`workspace has no horizontal overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");

    await expect(page.locator(".workspace-shell")).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
}

for (const width of [375, 1024]) {
  test(`editable preview stays within ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.getByLabel("预览客户公司").focus();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
  });
}

test("desktop keeps navigation visible and preview sticky", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");

  await expect(page.locator(".workspace-sidebar")).toBeVisible();
  await expect(page.locator(".document-sheet")).toHaveCSS("position", "sticky");
});

test("mobile shows its header and places preview after the editor", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/");

  await expect(page.locator(".workspace-sidebar")).toBeHidden();
  await expect(page.locator(".workspace-header")).toBeVisible();
  const editorBox = await page.locator(".editor-form").boundingBox();
  const previewBox = await page.locator(".document-sheet").boundingBox();
  expect(editorBox).not.toBeNull();
  expect(previewBox).not.toBeNull();
  expect(previewBox!.y).toBeGreaterThanOrEqual(editorBox!.y + editorBox!.height);
  await expect(page.locator(".document-sheet")).toHaveCSS("position", "static");
});

for (const width of [768, 1024]) {
  test(`tablet ${width}px can persistently switch workspace company`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const switcher = page.locator(".workspace-header").getByLabel("当前公司");
    await expect(switcher).toBeVisible();
    const panvetorId = await switcher.locator("option", { hasText: "Panvetor" }).getAttribute("value");
    const selectionSaved = page.waitForResponse((response) => response.request().method() === "POST" && response.url().endsWith("/"));
    await switcher.selectOption({ label: "Panvetor" });
    await selectionSaved;
    await page.reload();
    await expect(page.getByLabel("开票/报价公司")).toHaveValue(panvetorId!);
    await page.getByRole("group", { name: "单据类型" }).getByRole("button", { name: "PI", exact: true }).click();
    await expect(page.getByText("公司资料待完善")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "保存草稿" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "预览 PI" })).toBeEnabled();
    await page.reload();
    await expect(page.locator(".workspace-header").getByLabel("当前公司")).toHaveValue(panvetorId!);
  });
}

test("workspace controls have touch targets and visible keyboard focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/");

  const primaryAction = page.getByRole("button", { name: "保存草稿" });
  const companySelect = page.locator(".workspace-header").getByLabel("当前公司");
  const actionBox = await primaryAction.boundingBox();
  const selectBox = await companySelect.boundingBox();
  expect(actionBox?.height).toBeGreaterThanOrEqual(44);
  expect(selectBox?.height).toBeGreaterThanOrEqual(44);

  await primaryAction.focus();
  expect(
    await primaryAction.evaluate((element) => {
      const style = getComputedStyle(element);
      return style.outlineColor !== "rgba(0, 0, 0, 0)" && style.outlineWidth !== "0px";
    }),
  ).toBe(true);
});

test("product picker is an accessible dismissible dialog", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/");
  await page.getByLabel("客户公司", { exact:true }).fill("Keyboard Buyer");
  await page.getByLabel("地址", { exact: true }).fill("Keyboard Street");
  const trigger = page.getByRole("button", { name: "从产品库选择" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "选择产品" });
  await expect(dialog).toBeVisible();
  const search = page.getByRole("textbox", { name: "搜索产品" });
  await expect(search).toBeFocused();
  await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
  const urlBeforeEnter = page.url();
  await search.fill("A-001");
  expect(await search.evaluate((element) => !element.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })))).toBe(true);
  await search.press("Enter");
  await expect(page).toHaveURL(urlBeforeEnter);
  await expect(dialog).toBeVisible();
  await search.fill("does-not-exist");
  await expect(dialog.getByText("未找到匹配产品")).toBeVisible();
  const close = dialog.getByRole("button", { name: "关闭产品选择" });
  await close.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(search).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  await trigger.click();
  await dialog.getByRole("button", { name: "关闭产品选择" }).click();
  await expect(trigger).toBeFocused();
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

test("selected product and long content stay within the mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "从产品库选择" }).click();
  const dialog = page.getByRole("dialog", { name: "选择产品" });
  await dialog
    .getByLabel("产品信息来源")
    .selectOption({ label: "本地产品库" });
  await dialog.locator(".product-result").first().click();
  await page.getByLabel("产品简称", { exact:true }).fill("Very long product description ".repeat(12));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

for (const route of [
  "/documents",
  "/orders",
  "/settings",
  "/settings/products",
  "/settings/companies",
]) {
  test(`workspace route ${route} uses the shared shell without overflow`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto(route);
    await expect(page.locator(".workspace-shell")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
}

test("exported document PDF detail remains usable on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto("/documents");
  const exportedDocument = page.locator('a[href^="/documents/"]').first();
  test.skip(
    (await exportedDocument.count()) === 0,
    "需要至少一份已导出的测试单据",
  );

  await exportedDocument.click();
  const preview = page.getByTitle("PI PDF 预览");
  test.skip(
    (await preview.count()) === 0,
    "测试数据中的首份单据尚未导出 PDF",
  );

  await expect(page.getByRole("link", { name: /编辑 (PI|报价单)/ })).toBeVisible();
  await expect(preview).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
});

test("desktop exposes one primary PI action and a paper-like preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await page.getByRole("group", { name: "单据类型" }).getByRole("button", { name: "PI", exact: true }).click();
  await expect(page.getByRole("button", { name: "预览 PI" })).toHaveCSS(
    "background-color",
    "rgb(8, 127, 107)",
  );
  await expect(page.getByRole("button", { name: "保存草稿" })).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(page.locator(".document-sheet")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
});

test("workspace honors reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const durations = await page.locator(".workspace-nav-item").first().evaluate((element) => {
    const style = getComputedStyle(element);
    return { animation: style.animationDuration, transition: style.transitionDuration };
  });
  const seconds = (value: string) => value.endsWith("ms") ? Number.parseFloat(value) / 1000 : Number.parseFloat(value);
  expect(seconds(durations.animation)).toBeLessThanOrEqual(0.00001);
  expect(seconds(durations.transition)).toBeLessThanOrEqual(0.00001);
});
