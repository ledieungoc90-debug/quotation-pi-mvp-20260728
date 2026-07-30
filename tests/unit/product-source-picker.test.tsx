// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductPicker } from "@/components/document/product-picker";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ProductPicker product sources", () => {
  it("loads products from the manually selected source and returns attribution", async () => {
    const selected = vi.fn();
    const sourceChanged = vi.fn();
    const product = {
      id: "source-b:record-c01",
      code: "C01",
      name_en: "Car towel",
      description: "40 × 40 cm · 500 GSM",
      colorOptions: ["Blue", "Gray"],
      image_key: "",
      sourceId: "source-b",
      sourceRecordId: "record-c01",
      sourceName: "Company B catalog",
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, products: [product] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    function Harness() {
      const [sourceId, setSourceId] = useState("source-a");
      return (
        <ProductPicker
          products={[]}
          sources={[
            { id: "source-a", name: "Company A catalog" },
            { id: "source-b", name: "Company B catalog" },
          ]}
          selectedSourceId={sourceId}
          onSourceChange={(nextSourceId) => {
            sourceChanged(nextSourceId);
            setSourceId(nextSourceId);
          }}
          onSelect={selected}
        />
      );
    }

    render(<Harness />);

    fireEvent.click(screen.getByRole("button"));
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "source-b" },
    });

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/product-sources/source-b/products",
      ),
    );
    expect(sourceChanged).toHaveBeenCalledWith("source-b");

    expect((await screen.findByText("Car towel")).className).toContain(
      "product-result-name",
    );
    expect(screen.getByText("40 × 40 cm · 500 GSM")).toBeTruthy();
    expect(screen.getByText("颜色：Blue、Gray")).toBeTruthy();
    expect(screen.getByLabelText("搜索产品").getAttribute("placeholder")).toBe(
      "搜索 SKU、简称或规格",
    );
    fireEvent.click(await screen.findByRole("button", { name: "C01 Car towel" }));
    expect(selected).toHaveBeenCalledWith(product);
  });
});
