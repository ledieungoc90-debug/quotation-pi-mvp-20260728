import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve("src/app/globals.css"), "utf8");

describe("workspace design system", () => {
  it("defines the approved semantic token layer", () => {
    for (const token of [
      "--ui-canvas",
      "--ui-surface",
      "--ui-ink",
      "--ui-muted",
      "--ui-hairline",
      "--ui-brand",
      "--ui-primary",
      "--ui-primary-soft",
      "--ui-warning",
      "--ui-danger",
      "--ui-focus",
    ]) {
      expect(css).toContain(token);
    }
  });

  it("keeps accessible interaction and responsive contracts", () => {
    expect(css).toContain("min-height: 44px");
    expect(css).toContain(":focus-visible");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("@media (max-width: 767px)");
  });

  it("defines operational editor and preview surfaces", () => {
    for (const selector of [
      ".editor-form > .panel",
      ".line-edit",
      ".product-picker-backdrop",
      ".document-sheet",
      ".document-preview-image-link",
      ".data-table",
    ]) {
      expect(css).toContain(selector);
    }
    expect(css).toContain("font-variant-numeric: tabular-nums");
  });
});
