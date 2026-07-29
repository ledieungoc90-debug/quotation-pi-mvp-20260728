import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("uses a Node runtime that supports the PDF.js ArrayBuffer APIs", () => {
  const dockerfile = readFileSync(
    new URL("../../Dockerfile", import.meta.url),
    "utf8",
  );

  expect(dockerfile.match(/^FROM node:22-bookworm-slim/gm)).toHaveLength(2);
});
