// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DocumentPdfPreview } from "@/components/document/document-pdf-preview";

const versions = [
  { version: 3, createdAt: "2026-07-29T09:00:00.000Z" },
  { version: 2, createdAt: "2026-07-29T08:00:00.000Z" },
];

afterEach(cleanup);

describe("DocumentPdfPreview", () => {
  it("shows an image from the newest PDF without loading a PDF iframe", () => {
    render(<DocumentPdfPreview documentId="d1" versions={versions} />);

    expect(
      screen
        .getByTitle("PI PDF 第一页预览")
        .getAttribute("src")
        ?.endsWith("/documents/d1/versions/3/preview?rev=2"),
    ).toBe(true);
    expect(screen.queryByTitle("PI PDF 预览")).toBeNull();
    expect(
      screen.getByRole("link", { name: "打开完整 PDF" }).getAttribute("href"),
    ).toBe("/documents/d1/versions/3/pdf?disposition=inline");
    expect(screen.getByRole("link", { name: "下载 PDF" }).getAttribute("href")).toBe(
      "/documents/d1/versions/3/pdf",
    );
  });

  it("switches preview and both downloads to a historical version", () => {
    render(<DocumentPdfPreview documentId="d1" versions={versions} />);

    fireEvent.click(screen.getByRole("button", { name: /版本 2/ }));

    expect(
      screen
        .getByTitle("PI PDF 第一页预览")
        .getAttribute("src")
        ?.endsWith("/documents/d1/versions/2/preview?rev=2"),
    ).toBe(true);
    expect(
      screen.getByRole("link", { name: "下载 Excel" }).getAttribute("href"),
    ).toBe("/documents/d1/versions/2/xlsx");
    expect(
      screen.getByRole("button", { name: /版本 2/ }).getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("falls back to the full PDF when the preview image fails", () => {
    render(<DocumentPdfPreview documentId="d1" versions={versions} />);

    fireEvent.error(screen.getByTitle("PI PDF 第一页预览"));

    expect(screen.getByText("预览图加载失败")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "打开完整 PDF" }).getAttribute("href"),
    ).toBe("/documents/d1/versions/3/pdf?disposition=inline");
    expect(screen.queryByTitle("PI PDF 第一页预览")).toBeNull();
  });
});
