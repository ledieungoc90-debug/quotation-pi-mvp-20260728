# Customer Info Paste Recognition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add local customer-info recognition from pasted chat text, merge recognized values into editable buyer fields, and use EXW as the fallback trade term for new documents.

**Architecture:** A dependency-free pure parser under the customer module returns a partial buyer object plus recognized field names. `CustomerSection` owns only the temporary pasted text and feedback state, merges parser output into the existing controlled buyer value, and leaves persistence unchanged. The settings service remains the single source of defaults, with its fallback trade term changed to EXW.

**Tech Stack:** TypeScript 6, React 19, Next.js 16, Vitest, Testing Library, Playwright.

## Global Constraints

- Recognition must run entirely in the browser and must not call an external AI or network service.
- Only recognized fields may overwrite current values; absent fields must remain unchanged.
- Every auto-filled field must remain manually editable.
- The parser must not invent a company name when the text has no reliable company marker.
- Existing documents keep their stored trade term; saved administrator defaults remain higher priority than EXW.
- Do not add a runtime dependency or change the database schema.

---

### Task 1: Pure customer chat parser

**Files:**
- Create: `src/modules/customers/parse-pasted-info.ts`
- Create: `tests/unit/customer-info-parser.test.ts`

**Interfaces:**
- Consumes: raw chat text as `string`.
- Produces: `parsePastedCustomerInfo(text: string): ParsedCustomerInfo`, where `ParsedCustomerInfo` is `{ values: Partial<CustomerPasteFields>; recognized: CustomerPasteField[] }` and `CustomerPasteFields` contains `company`, `address`, `contact`, `email`, `phone`, `country`, and `destination` strings.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from "vitest";
import { mergeRecognizedCustomerInfo, parsePastedCustomerInfo } from "@/modules/customers/parse-pasted-info";

describe("parsePastedCustomerInfo", () => {
  it("parses the confirmed Mexico WhatsApp sample without inventing a company", () => {
    const result = parsePastedCustomerInfo("Colonia Murua calle camino viejo al Murua # 400-3 CP: 22455 entre chois y San Blas Tijuana Baja California México (52664)586- 86-72 - José Torres");
    expect(result.values).toMatchObject({
      contact: "José Torres",
      phone: "+52 664 586 8672",
      country: "México",
      destination: "Tijuana, Baja California",
    });
    expect(result.values.address).toContain("CP: 22455");
    expect(result.values.company).toBeUndefined();
  });

  it("parses explicitly labelled chat details", () => {
    const result = parsePastedCustomerInfo("Company: Acme Imports Ltd.\nContact: Ana Ruiz\nEmail: ana@example.com\nPhone: +34 612 345 678\nAddress: Calle Mayor 10, Madrid, Spain");
    expect(result.values).toMatchObject({ company:"Acme Imports Ltd.", contact:"Ana Ruiz", email:"ana@example.com", phone:"+34 612 345 678" });
  });

  it("returns no values for blank or unrelated chat", () => {
    expect(parsePastedCustomerInfo("  ").recognized).toEqual([]);
    expect(parsePastedCustomerInfo("好的，谢谢").recognized).toEqual([]);
  });

  it("merges only recognized fields", () => {
    expect(mergeRecognizedCustomerInfo({ company:"Existing Buyer", address:"Old address" }, { values:{ phone:"+52 664 586 8672" }, recognized:["phone"] })).toEqual({ company:"Existing Buyer", address:"Old address", phone:"+52 664 586 8672" });
  });
});
```

- [ ] **Step 2: Run the parser test and confirm the red state**

Run: `npm.cmd test -- tests/unit/customer-info-parser.test.ts`

Expected: FAIL because `@/modules/customers/parse-pasted-info` does not exist.

- [ ] **Step 3: Implement the parser and merge helper**

Create the exported field types, normalize whitespace and line endings, then apply rules in this order: explicit labels; email pattern; phone pattern; known country names; confirmed Mexico address decomposition; conservative trailing-name detection. Phone normalization must turn `(52664)586- 86-72` into `+52 664 586 8672`. Address cleanup must remove the extracted phone, contact, country, and destination suffix while retain `CP: 22455`. `mergeRecognizedCustomerInfo` must reduce over `recognized` and copy only defined values.

```ts
export const customerPasteFields = ["company","address","contact","email","phone","country","destination"] as const;
export type CustomerPasteField = typeof customerPasteFields[number];
export type CustomerPasteFields = Record<CustomerPasteField,string>;
export type ParsedCustomerInfo = { values: Partial<CustomerPasteFields>; recognized: CustomerPasteField[] };

export function mergeRecognizedCustomerInfo<T extends Partial<CustomerPasteFields>>(current:T, parsed:ParsedCustomerInfo):T & Partial<CustomerPasteFields> {
  return parsed.recognized.reduce((next,key) => parsed.values[key] === undefined ? next : { ...next, [key]:parsed.values[key] }, { ...current });
}
```

- [ ] **Step 4: Run focused tests and confirm green**

Run: `npm.cmd test -- tests/unit/customer-info-parser.test.ts`

Expected: 4 tests PASS.

- [ ] **Step 5: Commit the parser**

```powershell
git add src/modules/customers/parse-pasted-info.ts tests/unit/customer-info-parser.test.ts
git commit -m "feat: parse pasted customer chat details"
```

---

### Task 2: Editable paste recognition UI

**Files:**
- Modify: `src/components/document/customer-section.tsx`
- Modify: `src/app/globals.css`
- Create: `tests/unit/customer-info-paste-ui.test.tsx`

**Interfaces:**
- Consumes: `parsePastedCustomerInfo(text)` and `mergeRecognizedCustomerInfo(buyer, parsed)` from Task 1.
- Produces: existing `onChange(nextBuyer)` callback with recognized fields merged into the controlled buyer object.

- [ ] **Step 1: Write failing component tests**

```tsx
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CustomerSection } from "@/components/document/customer-section";

afterEach(cleanup);

it("pastes chat details and merges only recognized fields", () => {
  const onChange=vi.fn();
  render(<CustomerSection buyer={{company:"Existing Buyer",address:""}} customers={[]} onChange={onChange}/>);
  fireEvent.click(screen.getByRole("button",{name:"粘贴客户信息"}));
  fireEvent.change(screen.getByLabelText("客户信息原文"),{target:{value:"Colonia Murua calle camino viejo al Murua # 400-3 CP: 22455 entre chois y San Blas Tijuana Baja California México (52664)586- 86-72 - José Torres"}});
  fireEvent.click(screen.getByRole("button",{name:"识别并填入"}));
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({company:"Existing Buyer",contact:"José Torres",phone:"+52 664 586 8672",country:"México",destination:"Tijuana, Baja California"}));
  expect(screen.getByRole("status").textContent).toContain("未识别：客户公司");
});

it("does not modify the buyer when no useful details are found", () => {
  const onChange=vi.fn();
  render(<CustomerSection buyer={{company:"Existing Buyer",address:"Old address"}} customers={[]} onChange={onChange}/>);
  fireEvent.click(screen.getByRole("button",{name:"粘贴客户信息"}));
  fireEvent.change(screen.getByLabelText("客户信息原文"),{target:{value:"好的，谢谢"}});
  fireEvent.click(screen.getByRole("button",{name:"识别并填入"}));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole("status").textContent).toContain("未识别到有效客户信息");
});
```

- [ ] **Step 2: Run the UI test and confirm the red state**

Run: `npm.cmd test -- tests/unit/customer-info-paste-ui.test.tsx`

Expected: FAIL because the paste controls are absent.

- [ ] **Step 3: Add local paste and feedback state to `CustomerSection`**

Import `useState`, the parser, merge helper and `CustomerPasteField`. Add a “粘贴客户信息” toggle above the existing `.form-grid`. The expanded region must contain a textarea labelled “客户信息原文”, buttons “识别并填入” and “清空”, and an `aria-live="polite" role="status"` message. On success call `onChange(mergeRecognizedCustomerInfo(buyer, parsed))`; on empty input show “请先粘贴客户信息”; on zero recognized fields show “未识别到有效客户信息，请手动填写”. Build feedback labels from the seven existing Chinese field labels and explicitly list missing required `company` or `address` fields.

```tsx
const [pasteOpen,setPasteOpen]=useState(false);
const [pasteText,setPasteText]=useState("");
const [recognitionMessage,setRecognitionMessage]=useState("");

function recognize(){
  if(!pasteText.trim()) return setRecognitionMessage("请先粘贴客户信息");
  const parsed=parsePastedCustomerInfo(pasteText);
  if(!parsed.recognized.length) return setRecognitionMessage("未识别到有效客户信息，请手动填写");
  const next=mergeRecognizedCustomerInfo(buyer,parsed);
  onChange(next);
  const labels:Record<CustomerPasteField,string>={company:"客户公司",address:"地址",contact:"联系人",email:"邮箱",phone:"电话",country:"国家/地区",destination:"目的地"};
  const missing=[!next.company&&"客户公司",!next.address&&"地址"].filter(Boolean);
  setRecognitionMessage(`已填入：${parsed.recognized.map(key=>labels[key]).join("、")}${missing.length?`；未识别：${missing.join("、")}`:""}`);
}
```

- [ ] **Step 4: Add focused responsive styles**

Add `.customer-paste`, `.customer-paste-actions`, and `.recognition-status` rules to `src/app/globals.css`. Keep the panel width unchanged, use the existing button/input visual language, allow actions to wrap on narrow screens, and do not introduce fixed pixel widths.

- [ ] **Step 5: Run parser and component tests**

Run: `npm.cmd test -- tests/unit/customer-info-parser.test.ts tests/unit/customer-info-paste-ui.test.tsx tests/unit/document-workspace.test.tsx`

Expected: all focused tests PASS.

- [ ] **Step 6: Commit the UI**

```powershell
git add src/components/document/customer-section.tsx src/app/globals.css tests/unit/customer-info-paste-ui.test.tsx
git commit -m "feat: autofill buyer fields from pasted chat"
```

---

### Task 3: EXW fallback and regression verification

**Files:**
- Modify: `src/modules/settings/service.ts`
- Modify: `src/components/document/document-editor.tsx`
- Modify: `tests/integration/settings-defaults.test.ts`
- Modify: `tests/unit/document-workspace.test.tsx`
- Modify: `tests/e2e/ai-workspace.spec.ts`

**Interfaces:**
- Consumes: `getSettings().defaults.tradeTerm` and an optional stored `initial.tradeTerm`.
- Produces: `EXW` only when neither an existing document nor a persisted administrator default provides a value.

- [ ] **Step 1: Add failing EXW fallback tests**

Add a test with an empty settings database asserting `getSettings().defaults.tradeTerm === "EXW"`. Add a component assertion that `screen.getByLabelText("贸易条款")` has value `EXW` when `settings={{}}`, and another render with `initial={{tradeTerm:"FOB"}}` asserting the value remains `FOB`.

```ts
expect(getSettings().defaults.tradeTerm).toBe("EXW");
expect((screen.getByLabelText("贸易条款") as HTMLInputElement).value).toBe("EXW");
expect((screen.getByLabelText("贸易条款") as HTMLInputElement).value).toBe("FOB");
```

- [ ] **Step 2: Run the focused default tests and confirm the red state**

Run: `npm.cmd test -- tests/integration/settings-defaults.test.ts tests/unit/document-workspace.test.tsx`

Expected: the new EXW assertions FAIL with actual value `FOB`.

- [ ] **Step 3: Change both fallback literals to EXW**

In `src/modules/settings/service.ts`, change `fallbackDefaults.tradeTerm` from `"FOB"` to `"EXW"`. In `src/components/document/document-editor.tsx`, change the final state fallback from `"FOB"` to `"EXW"`. Do not alter `initial?.tradeTerm ?? settings.defaults?.tradeTerm` precedence.

- [ ] **Step 4: Extend the end-to-end customer journey**

In `tests/e2e/ai-workspace.spec.ts`, assert the initial “贸易条款” value is EXW, use the customer paste UI with the confirmed sample, assert the recognized values, manually change “联系人” to `José T.`, and continue the existing save journey. Keep any test fixture with a persisted non-EXW default asserting that saved default instead.

- [ ] **Step 5: Run the complete verification suite**

Run in order:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:e2e
```

Expected: all unit/integration tests PASS, ESLint exits 0, TypeScript exits 0, Next.js build completes, and all Playwright projects PASS.

- [ ] **Step 6: Inspect the browser at desktop and narrow viewport**

Open `/documents/new`, expand “粘贴客户信息”, paste the confirmed sample, and verify the recognized fields and status copy. Resize to a narrow viewport and verify the textarea, buttons, customer inputs, and live preview remain usable without horizontal overflow.

- [ ] **Step 7: Commit the fallback and regression coverage**

```powershell
git add src/modules/settings/service.ts src/components/document/document-editor.tsx tests/integration/settings-defaults.test.ts tests/unit/document-workspace.test.tsx tests/e2e/ai-workspace.spec.ts
git commit -m "feat: default new documents to EXW"
```

- [ ] **Step 8: Push the feature branch after final verification**

```powershell
git push origin feature/quotation-pi-mvp
```

Expected: the existing draft pull request updates with the three implementation commits and this plan.
