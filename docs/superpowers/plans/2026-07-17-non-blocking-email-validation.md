# Non-Blocking Email Validation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow drafts containing non-standard customer email text to save while showing a non-blocking warning and never exposing internal validation details.

**Architecture:** Keep persistence permissive by changing the customer schema's email field to trimmed optional text. Put advisory email-format logic in a small pure customer utility consumed by the customer form, and isolate server-action error translation in a pure helper so it can be unit tested without the database.

**Tech Stack:** Next.js 16, React 19, TypeScript 6, Zod 4, Vitest, Testing Library.

## Global Constraints

- A non-standard email must only produce a warning; it must not disable or block saving.
- Preserve the user's email text instead of clearing or rewriting it.
- Standard and empty emails must not show the warning.
- Never return raw Zod errors, regular expressions, or stack details to the page.
- Preserve local draft auto-save and refresh recovery behavior.

---

### Task 1: Make customer email persistence permissive

**Files:**
- Modify: `tests/unit/customer-schema.test.ts`
- Modify: `src/modules/customers/schemas.ts`

**Interfaces:**
- Consumes: Existing `customerInput` Zod object.
- Produces: `customerInput` accepting `email?: string`, including non-standard text such as `11`.

- [ ] **Step 1: Write the failing schema test**

```ts
it("allows non-standard email text so draft saving stays permissive", () => {
  const result = customerInput.safeParse({
    company: "Buyer Ltd",
    address: "London",
    email: "11",
  });

  expect(result.success).toBe(true);
});
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `npm test -- tests/unit/customer-schema.test.ts`

Expected: FAIL because `email: "11"` is rejected as an invalid email.

- [ ] **Step 3: Relax only the email persistence rule**

Change the field in `src/modules/customers/schemas.ts` to:

```ts
email: z.string().trim().optional().default(""),
```

Keep company and address validation unchanged.

- [ ] **Step 4: Run the focused test and verify success**

Run: `npm test -- tests/unit/customer-schema.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit the persistence change**

```bash
git add tests/unit/customer-schema.test.ts src/modules/customers/schemas.ts
git commit -m "fix: allow non-standard customer email text"
```

---

### Task 2: Add a non-blocking email warning

**Files:**
- Create: `src/modules/customers/email-format.ts`
- Modify: `src/components/document/customer-section.tsx`
- Modify: `src/app/globals.css`
- Modify: `tests/unit/customer-info-paste-ui.test.tsx`

**Interfaces:**
- Produces: `isLikelyEmail(value: string): boolean` where empty text and standard email text are valid display states, while other non-empty text returns `false`.
- Consumes: `buyer.email` in `CustomerSection`.

- [ ] **Step 1: Write failing UI tests for warning behavior and non-blocking input**

Add a controlled test component and assertions:

```tsx
it("warns about non-standard email without blocking editing", () => {
  function ControlledCustomerSection() {
    const [buyer, setBuyer] = useState({
      company: "Buyer",
      address: "London",
      email: "11",
    });
    return <CustomerSection buyer={buyer} customers={[]} onChange={setBuyer} />;
  }

  render(<ControlledCustomerSection />);

  expect(screen.getByText("邮箱格式可能不正确，请检查")).toBeTruthy();
  expect(screen.getByLabelText("邮箱").getAttribute("type")).toBeNull();

  fireEvent.change(screen.getByLabelText("邮箱"), {
    target: { value: "buyer@example.com" },
  });
  expect(screen.queryByText("邮箱格式可能不正确，请检查")).toBeNull();
});

it("does not warn for an empty email", () => {
  render(
    <CustomerSection
      buyer={{ company: "Buyer", address: "London", email: "" }}
      customers={[]}
      onChange={vi.fn()}
    />,
  );
  expect(screen.queryByText("邮箱格式可能不正确，请检查")).toBeNull();
});
```

- [ ] **Step 2: Run the focused UI tests and verify failure**

Run: `npm test -- tests/unit/customer-info-paste-ui.test.tsx`

Expected: FAIL because the warning is not rendered.

- [ ] **Step 3: Implement the pure advisory check**

Create `src/modules/customers/email-format.ts`:

```ts
const likelyEmailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isLikelyEmail(value: string) {
  const normalized = value.trim();
  return normalized === "" || likelyEmailPattern.test(normalized);
}
```

- [ ] **Step 4: Render the warning beside the email field**

Import `isLikelyEmail`. Replace the mapped field label body so the existing text input remains a plain text input and append this only for the email key:

```tsx
{key === "email" && !isLikelyEmail(buyer.email ?? "") ? (
  <span className="field-warning" role="status">
    邮箱格式可能不正确，请检查
  </span>
) : null}
```

Do not add `type="email"`, `required`, `pattern`, button disabling, or submit interception for the email field.

- [ ] **Step 5: Style the warning as advisory**

Add to `src/app/globals.css`:

```css
.field-warning {
  display: block;
  margin-top: 6px;
  color: #a16207;
  font-size: 13px;
}
```

- [ ] **Step 6: Run focused UI tests and verify success**

Run: `npm test -- tests/unit/customer-info-paste-ui.test.tsx`

Expected: PASS.

- [ ] **Step 7: Commit the advisory UI**

```bash
git add src/modules/customers/email-format.ts src/components/document/customer-section.tsx src/app/globals.css tests/unit/customer-info-paste-ui.test.tsx
git commit -m "feat: warn about non-standard customer emails"
```

---

### Task 3: Replace internal save errors with safe Chinese messages

**Files:**
- Create: `src/modules/documents/save-error-message.ts`
- Create: `tests/unit/save-error-message.test.ts`
- Modify: `src/app/documents/actions.ts`

**Interfaces:**
- Produces: `getSaveErrorMessage(error: unknown): string`.
- Consumes: Exceptions caught by `saveDraftAction`.

- [ ] **Step 1: Write failing tests for safe error translation**

```ts
import { expect, it } from "vitest";
import { z } from "zod";
import { getSaveErrorMessage } from "@/modules/documents/save-error-message";

it("returns a readable message for missing required customer fields", () => {
  const schema = z.object({ company: z.string().min(1), address: z.string().min(1) });
  const result = schema.safeParse({ company: "", address: "" });
  if (result.success) throw new Error("expected validation to fail");

  expect(getSaveErrorMessage(result.error)).toBe("请填写客户公司和地址后再保存");
});

it("hides unknown internal error details", () => {
  expect(getSaveErrorMessage(new Error("SQLITE_BUSY: secret detail"))).toBe(
    "保存失败，请稍后重试",
  );
});
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `npm test -- tests/unit/save-error-message.test.ts`

Expected: FAIL because the helper does not exist.

- [ ] **Step 3: Implement the safe translator**

Create `src/modules/documents/save-error-message.ts`:

```ts
import { ZodError } from "zod";

export function getSaveErrorMessage(error: unknown) {
  if (error instanceof ZodError) {
    const fields = new Set(error.issues.map((issue) => String(issue.path[0] ?? "")));
    if (fields.has("company") || fields.has("address")) {
      return "请填写客户公司和地址后再保存";
    }
    return "填写内容有误，请检查后重试";
  }
  return "保存失败，请稍后重试";
}
```

- [ ] **Step 4: Use the translator in the server action**

Import `getSaveErrorMessage` in `src/app/documents/actions.ts` and replace the catch return with:

```ts
return { ok: false as const, error: getSaveErrorMessage(error) };
```

- [ ] **Step 5: Run focused tests and verify success**

Run: `npm test -- tests/unit/save-error-message.test.ts tests/unit/customer-schema.test.ts tests/unit/customer-info-paste-ui.test.tsx`

Expected: PASS.

- [ ] **Step 6: Commit safe error handling**

```bash
git add src/modules/documents/save-error-message.ts tests/unit/save-error-message.test.ts src/app/documents/actions.ts
git commit -m "fix: hide internal draft save errors"
```

---

### Task 4: Full regression and production-ready verification

**Files:**
- Verify only; no planned source changes.

**Interfaces:**
- Consumes: All changes from Tasks 1–3.
- Produces: A verified build ready for deployment.

- [ ] **Step 1: Run all automated checks**

Run:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Expected: all commands exit with code 0.

- [ ] **Step 2: Run browser regression**

Run: `npm run test:e2e`

Expected: all enabled end-to-end tests pass.

- [ ] **Step 3: Manually verify the reported case**

In the PI editor, enter `11` in the customer email field, leave the existing draft content intact, and click “保存草稿”. Verify:

- Yellow advisory warning is visible.
- Save succeeds without raw validation text.
- Refresh restores `11` and the rest of the draft.
- Replacing `11` with `buyer@example.com` removes the warning.

- [ ] **Step 4: Record the final implementation state**

Run: `git status --short`

Expected: no unexpected changes; only intentional deployment documentation may remain if deployment is performed afterward.
