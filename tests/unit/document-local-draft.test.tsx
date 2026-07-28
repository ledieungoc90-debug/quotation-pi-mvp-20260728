// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DocumentEditor } from "@/components/document/document-editor";
import {
  localDraftKey,
  saveLocalDraft,
} from "@/modules/documents/local-draft";

const { saveDraftMock, routerPushMock } = vi.hoisted(() => ({
  saveDraftMock: vi.fn(),
  routerPushMock: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock }),
}));
vi.mock("@/app/documents/actions", () => ({
  saveDraftAction: saveDraftMock,
}));

const companyBundles = [
  {
    company: {
      id: "company-1",
      company: "维万",
      address: "China",
      contact: "",
      phone: "123",
      email: "",
    },
    payments: [],
    banks: [],
    defaultPaymentId: null,
    defaultBankId: null,
  },
];

describe("DocumentEditor local drafts", () => {
  beforeEach(() => {
    localStorage.clear();
    saveDraftMock.mockReset();
    saveDraftMock.mockResolvedValue({ ok: true, id: "saved-1" });
    routerPushMock.mockReset();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ version: 1, feishuSynced: true }),
      }),
    );
  });
  afterEach(cleanup);

  it("restores the complete matching new-document snapshot", async () => {
    saveLocalDraft(localStorage, localDraftKey(), {
      type: "PI",
      sourceCompanyId: "company-1",
      buyer: {
        company: "Acme",
        address: "Madrid",
        contact: "Ana",
        email: "ana@example.com",
        phone: "+34 612 345 678",
        country: "Spain",
        destination: "Alcobendas, Madrid",
      },
      seller: {
        company: "维万",
        address: "China",
        contact: "",
        phone: "123",
        email: "",
      },
      lines: [
        {
          productId: "p1",
          productCode: "A-001",
          description: "Cap",
          quantity: 3,
          unit: "PCS",
          unitPriceMinor: 1250,
        },
      ],
      freightMinor: 500,
      otherFeesMinor: 200,
      discountMinor: 100,
      currency: "EUR",
      tradeTerm: "EXW",
      paymentTerm: "T/T",
      paymentNote: "30% deposit",
      delivery: "10 days",
      notes: "Keep dry",
      validUntil: "2026-08-30",
      showBank: false,
      bank: null,
    });

    render(
      <DocumentEditor
        products={[]}
        settings={{}}
        companyBundles={companyBundles}
        customers={[]}
      />,
    );

    await waitFor(() => {
      expect((screen.getByLabelText("客户公司") as HTMLInputElement).value).toBe(
        "Acme",
      );
    });
    expect((screen.getByLabelText("目的地") as HTMLInputElement).value).toBe(
      "Alcobendas, Madrid",
    );
    expect((screen.getByLabelText("贸易条款") as HTMLInputElement).value).toBe(
      "EXW",
    );
    expect((screen.getByLabelText("币种") as HTMLInputElement).value).toBe(
      "EUR",
    );
    expect((screen.getByLabelText("运费") as HTMLInputElement).value).toBe(
      "5.00",
    );
    expect(screen.getByLabelText("预览产品代码 1")).toHaveProperty(
      "value",
      "A-001",
    );
    expect((screen.getByLabelText("数量") as HTMLInputElement).value).toBe("3");
    expect((screen.getByLabelText("单价") as HTMLInputElement).value).toBe(
      "12.50",
    );
  });

  it("renders server defaults when the stored record is corrupt", async () => {
    localStorage.setItem(localDraftKey(), "broken");
    render(
      <DocumentEditor
        products={[]}
        settings={{}}
        companyBundles={companyBundles}
        customers={[]}
      />,
    );
    await waitFor(() => {
      expect((screen.getByLabelText("贸易条款") as HTMLInputElement).value).toBe(
        "EXW",
      );
    });
  });

  it("clears the matching local draft only after a successful save", async () => {
    saveLocalDraft(localStorage, localDraftKey(), {
      buyer: { company: "Acme", address: "Madrid" },
    });
    render(
      <DocumentEditor
        products={[]}
        settings={{}}
        companyBundles={companyBundles}
        customers={[]}
      />,
    );
    await waitFor(() => {
      expect((screen.getByLabelText("客户公司") as HTMLInputElement).value).toBe(
        "Acme",
      );
    });
    fireEvent.submit(screen.getByRole("button", { name: "保存草稿" }).closest("form")!);
    await waitFor(() => expect(saveDraftMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(localStorage.getItem(localDraftKey())).toBeNull());
  });

  it("keeps the local draft when the server save fails", async () => {
    saveDraftMock.mockResolvedValue({ ok: false, error: "数据库暂时不可用" });
    saveLocalDraft(localStorage, localDraftKey(), {
      buyer: { company: "Acme", address: "Madrid" },
    });
    render(
      <DocumentEditor
        products={[]}
        settings={{}}
        companyBundles={companyBundles}
        customers={[]}
      />,
    );
    await waitFor(() => {
      expect((screen.getByLabelText("客户公司") as HTMLInputElement).value).toBe(
        "Acme",
      );
    });
    fireEvent.submit(screen.getByRole("button", { name: "保存草稿" }).closest("form")!);
    await waitFor(() => expect(saveDraftMock).toHaveBeenCalledTimes(1));
    expect(localStorage.getItem(localDraftKey())).not.toBeNull();
    expect(await screen.findByText("数据库暂时不可用")).toBeTruthy();
  });

  it("saves and exports when the user generates a formal PI", async () => {
    render(
      <DocumentEditor
        products={[]}
        settings={{}}
        companyBundles={companyBundles}
        customers={[]}
        initial={{
          type: "PI",
          buyer: { company: "Acme", address: "Madrid" },
          lines: [
            {
              productCode: "C01",
              description: "Car towel",
              quantity: 1,
              unit: "PCS",
              unitPriceMinor: 100,
            },
          ],
        }}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "生成正式 PI" }));

    await waitFor(() => expect(saveDraftMock).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(fetch).toHaveBeenCalledWith("/documents/saved-1/export", {
        method: "POST",
      }),
    );
    expect(routerPushMock).toHaveBeenCalledWith("/documents/saved-1");
  });
});
