// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PreviewImageEditor } from "@/components/document/preview-image-editor";

vi.mock("@/app/documents/image-actions", () => ({
  uploadDocumentLineImageAction: vi.fn(async () => ({
    ok: true,
    key: "products/document-lines/uploaded.png",
  })),
}));

afterEach(cleanup);

it("replaces and removes only the current line image", () => {
  const onChange = vi.fn();
  render(
    <PreviewImageEditor
      lineIndex={0}
      imageKey="products/old.jpg"
      productCode="A-001"
      products={[{
        id: "p2",
        code: "A-002",
        name_en: "Cap",
        image_key: "products/new.jpg",
      }]}
      onChange={onChange}
    />,
  );

  fireEvent.click(screen.getByRole("button", { name: "修改产品图片 1" }));
  fireEvent.change(screen.getByLabelText("从产品库选择图片"), {
    target: { value: "products/new.jpg" },
  });
  expect(onChange).toHaveBeenCalledWith("products/new.jpg");

  fireEvent.click(screen.getByRole("button", { name: "删除当前图片" }));
  expect(onChange).toHaveBeenCalledWith(undefined);
});

it("keeps the existing image when an upload fails", async () => {
  const { uploadDocumentLineImageAction } = await import(
    "@/app/documents/image-actions"
  );
  vi.mocked(uploadDocumentLineImageAction).mockResolvedValueOnce({
    ok: false,
    error: "产品图片不能超过 5MB",
  });
  const onChange = vi.fn();
  render(
    <PreviewImageEditor
      lineIndex={0}
      imageKey="products/old.jpg"
      productCode="A-001"
      products={[]}
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "修改产品图片 1" }));
  fireEvent.change(screen.getByLabelText("上传新图片"), {
    target: { files: [new File(["x"], "cap.png", { type: "image/png" })] },
  });

  expect(await screen.findByText("产品图片不能超过 5MB")).toHaveProperty(
    "textContent",
    "产品图片不能超过 5MB",
  );
  expect(onChange).not.toHaveBeenCalled();
});
