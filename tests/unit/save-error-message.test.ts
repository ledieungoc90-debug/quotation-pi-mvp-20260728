import { expect, it } from "vitest";
import { z } from "zod";
import { getSaveErrorMessage } from "@/modules/documents/save-error-message";

it("returns a readable message for missing required customer fields", () => {
  const schema = z.object({
    company: z.string().min(1),
    address: z.string().min(1),
  });
  const result = schema.safeParse({ company: "", address: "" });
  if (result.success) throw new Error("expected validation to fail");

  expect(getSaveErrorMessage(result.error)).toBe(
    "请填写客户公司和地址后再保存",
  );
});

it("hides unknown internal error details", () => {
  expect(getSaveErrorMessage(new Error("SQLITE_BUSY: secret detail"))).toBe(
    "保存失败，请稍后重试",
  );
});
