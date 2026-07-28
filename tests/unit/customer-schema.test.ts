import { expect, it } from "vitest";
import { customerInput } from "@/modules/customers/schemas";

it("requires company and address while allowing contact details", () => {
  expect(customerInput.safeParse({ company: "Buyer Ltd", address: "London", email: "buyer@example.com" }).success).toBe(true);
  expect(customerInput.safeParse({ company: "", address: "London" }).success).toBe(false);
});

it("allows non-standard email text so draft saving stays permissive", () => {
  const result = customerInput.safeParse({
    company: "Buyer Ltd",
    address: "London",
    email: "11",
  });

  expect(result.success).toBe(true);
});
