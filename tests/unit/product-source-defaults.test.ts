import { expect, it } from "vitest";
import { resolveInitialProductSource } from "@/modules/product-sources/defaults";

it("prefers company default, then tenant default, then first enabled source", () => {
  expect(
    resolveInitialProductSource({
      companyDefaultSourceId: "company",
      tenantDefaultSourceId: "tenant",
      enabledSourceIds: ["company", "tenant", "first"],
    }),
  ).toBe("company");
  expect(
    resolveInitialProductSource({
      companyDefaultSourceId: "disabled",
      tenantDefaultSourceId: "tenant",
      enabledSourceIds: ["tenant", "first"],
    }),
  ).toBe("tenant");
  expect(
    resolveInitialProductSource({
      enabledSourceIds: ["first"],
    }),
  ).toBe("first");
});
