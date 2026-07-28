# Multilingual Address Recognition Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the local customer-info parser recognize the confirmed repeated Spanish address as country Spain, destination Alcobendas/Madrid, and a deduplicated detailed address.

**Architecture:** Keep `parsePastedCustomerInfo(text)` as the only parsing entry point. Add two small internal normalization steps—exact repeated-block removal and conservative foreign-address extraction—before the current field merge logic, preserving all existing callers and persistence behavior.

**Tech Stack:** TypeScript 6, React 19, Next.js 16, Vitest, Testing Library, Playwright.

## Global Constraints

- Recognition remains entirely local and makes no API or network request.
- No dependency, database, schema, or UI structure changes.
- Only reliable fields are returned; company, contact, phone, and email are not guessed.
- Existing Mexico, Chinese, and explicitly labelled customer samples must keep passing.
- Exact duplicate blocks are removed; fuzzy duplicate removal is out of scope.

---

### Task 1: Exact duplicate normalization and Spanish address parsing

**Files:**
- Modify: `src/modules/customers/parse-pasted-info.ts`
- Modify: `tests/unit/customer-info-parser.test.ts`

**Interfaces:**
- Consumes: existing `parsePastedCustomerInfo(text: string): ParsedCustomerInfo`.
- Produces: unchanged `ParsedCustomerInfo` with `country`, `destination`, and `address` for the confirmed Spanish sample.

- [ ] **Step 1: Add failing tests for the confirmed sample**

```ts
const spanishAddress = "Spain, (Madrid) Alcobendas CP.28100, avd. de España No17, parking or basement -1, letter A, washing workshop (in the parking lot of the La Gran Manzana Dolce vita Shopping Center)";

it("parses and deduplicates the confirmed Spanish address", () => {
  const result=parsePastedCustomerInfo(spanishAddress + spanishAddress);
  expect(result.values).toMatchObject({
    country:"Spain",
    destination:"Alcobendas, Madrid",
    address:"CP.28100, avd. de España No17, parking or basement -1, letter A, washing workshop (in the parking lot of the La Gran Manzana Dolce vita Shopping Center)",
  });
  expect(result.values.company).toBeUndefined();
  expect(result.values.contact).toBeUndefined();
});

it("returns the same result for one or two exact address blocks", () => {
  expect(parsePastedCustomerInfo(spanishAddress + spanishAddress)).toEqual(parsePastedCustomerInfo(spanishAddress));
});
```

- [ ] **Step 2: Run the parser test and verify the red state**

Run: `npm.cmd test -- tests/unit/customer-info-parser.test.ts`

Expected: the new tests fail because only `country: Spain` is returned.

- [ ] **Step 3: Add exact duplicate normalization**

Add an internal `removeExactDuplicateBlock(text: string): string`. After whitespace normalization, compare the two halves at every plausible midpoint near half the string length; accept only exact equality after trimming boundary whitespace. Return the original text when no exact repeated half exists.

```ts
function removeExactDuplicateBlock(text:string){
  const compacted=text.trim();
  if(compacted.length<2)return compacted;
  const half=Math.floor(compacted.length/2);
  return compacted.slice(0,half)===compacted.slice(half)?compacted.slice(0,half):compacted;
}
```

Call it before label, country, address, phone, and trailing-name rules.

- [ ] **Step 4: Add conservative Spanish destination and address rules**

Match `Spain, (Madrid) Alcobendas` only at the beginning of the normalized input. Return destination `${city}, ${region}` and remove that complete prefix from the address. Extend the address trigger to recognize `CP.`, `CP `, `CP:`, `Postal Code`, `ZIP`, `avd.`, `avda.`, `avenida`, `street`, `st.`, `road`, `rd.`, `avenue`, and `ave.`. Preserve everything after the location prefix, including postal code, door number, basement, parking and shopping-center instructions.

```ts
const parenthesizedRegionCity=/^(?:Spain\s*,\s*)?\(([^)]+)\)\s+([\p{L}][\p{L} .'-]*?)(?=\s+(?:CP(?:\s*[:.]|\s)|Postal Code|ZIP)\b)/iu;
const foreignAddressMarker=/\b(?:CP(?:\s*[:.]|\s)|Postal Code|ZIP|avd\.?|avda\.?|avenida|street|st\.|road|rd\.|avenue|ave\.)/iu;
```

- [ ] **Step 5: Run parser regressions**

Run: `npm.cmd test -- tests/unit/customer-info-parser.test.ts tests/unit/customer-info-paste-ui.test.tsx`

Expected: Spanish, Mexico, labelled, empty-input, merge, and editable UI tests all PASS.

- [ ] **Step 6: Commit the parser fix**

```powershell
git add src/modules/customers/parse-pasted-info.ts tests/unit/customer-info-parser.test.ts
git commit -m "fix: recognize repeated Spanish customer addresses"
```

---

### Task 2: Browser regression, verification, push, and deployment

**Files:**
- Modify: `tests/e2e/ai-workspace.spec.ts`
- Modify: `docs/acceptance/product-catalog-import.md`

**Interfaces:**
- Consumes: existing customer paste UI and the parser behavior from Task 1.
- Produces: production evidence that Spanish parsing works without disturbing data or unrelated containers.

- [ ] **Step 1: Add an end-to-end Spanish sample test**

Extend the existing paste-recognition browser test: paste the doubled Spanish sample, click “识别并填入”, assert `国家/地区=Spain`, `目的地=Alcobendas, Madrid`, and the exact deduplicated address, then manually change the destination to `Alcobendas / Madrid` and assert the edit remains.

```ts
await page.getByLabel("客户信息原文").fill(spanishAddress + spanishAddress);
await page.getByRole("button",{name:"识别并填入"}).click();
await expect(page.getByLabel("国家/地区",{exact:true})).toHaveValue("Spain");
await expect(page.getByLabel("目的地",{exact:true})).toHaveValue("Alcobendas, Madrid");
await expect(page.getByLabel("地址",{exact:true})).toHaveValue(expectedSpanishAddress);
await page.getByLabel("目的地",{exact:true}).fill("Alcobendas / Madrid");
await expect(page.getByLabel("目的地",{exact:true})).toHaveValue("Alcobendas / Madrid");
```

- [ ] **Step 2: Run full local verification**

Run:

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd run test:e2e
```

Expected: all unit/integration tests pass, lint/typecheck/build exit 0, and all non-environment-skipped Playwright tests pass.

- [ ] **Step 3: Commit and push**

```powershell
git add tests/e2e/ai-workspace.spec.ts
git commit -m "test: cover Spanish address paste recognition"
git push origin feature/quotation-pi-mvp
```

- [ ] **Step 4: Back up and deploy only the PI application**

Create a non-empty timestamped archive of `/opt/quotation-pi/deploy/data`, upload a `git archive` of the verified commit through SSH alias `quotation-pi-aliyun`, verify SHA-256, extract into `/opt/quotation-pi`, and run:

```bash
docker compose -f /opt/quotation-pi/deploy/docker-compose.yml up -d --build app
```

- [ ] **Step 5: Verify production**

Assert `/health` returns `{"status":"ok"}`, `quotation-pi-app` is healthy, active product count remains 88, company count remains 2, historical document count does not decrease, unrelated Directus/Postgres/Caddy containers keep their prior uptime, and the production paste UI returns the expected Spanish fields.

- [ ] **Step 6: Record deployment evidence**

Append the deployment timestamp, backup path, commit, health result, preserved data counts, and Spanish recognition smoke result to `docs/acceptance/product-catalog-import.md`, then commit and push the evidence.
