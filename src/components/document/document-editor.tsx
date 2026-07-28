"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { saveDraftAction } from "@/app/documents/actions";
import { formatMoney, parseMoney } from "@/lib/money";
import { calculateTotals } from "@/modules/documents/calculation";
import type { DocumentType } from "@/modules/documents/types";
import {
  clearLocalDraft,
  loadLocalDraft,
  localDraftKey,
  saveLocalDraft,
} from "@/modules/documents/local-draft";
import { CompanyFields } from "./company-fields";
import {
  createLineFromProduct,
  type ProductOption,
} from "./product-picker-model";
import { WorkspaceToolbar } from "./workspace-toolbar";
import { CustomerSection } from "./customer-section";
import { ProductSection } from "./product-section";
import { TermsSection } from "./terms-section";
import { DocumentPreview } from "./document-preview";

type Product = ProductOption;
type Settings = {
  defaults?: {
    currency: string;
    tradeTerm: string;
    validDays: number;
    delivery: string;
    notes: string;
  };
};
type CompanyBundle = {
  company: any;
  payments: any[];
  banks: any[];
  defaultPaymentId: string | null;
  defaultBankId: string | null;
};

export function DocumentEditor({
  products,
  settings,
  companyBundles,
  preferredCompanyId,
  initial,
  documentId,
  customers = [],
  productSources = [],
  initialProductSourceId = "",
  companyProductSourceDefaults = {},
}: {
  products: Product[];
  settings: Settings;
  companyBundles: CompanyBundle[];
  preferredCompanyId?: string;
  initial?: any;
  documentId?: string;
  customers?: any[];
  productSources?:Array<{id:string;name:string}>;
  initialProductSourceId?:string;
  companyProductSourceDefaults?:Record<string,string>;
}) {
  const router = useRouter();
  const initialCompanyId =
    initial?.sourceCompanyId ??
    preferredCompanyId ??
    companyBundles[0]?.company.id ??
    "";
  const initialBundle =
    companyBundles.find((bundle) => bundle.company.id === initialCompanyId) ??
    companyBundles[0];
  const [type, setType] = useState<DocumentType>(initial?.type ?? "QUOTATION");
  const [date, setDate] = useState(
    initial?.date ?? new Date().toISOString().slice(0, 10),
  );
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [seller, setSeller] = useState(
    initial?.seller ?? {
      company: initialBundle?.company.company ?? "",
      address: initialBundle?.company.address ?? "",
      contact: initialBundle?.company.contact ?? "",
      phone: initialBundle?.company.phone ?? "",
      email: initialBundle?.company.email ?? "",
      logoKey: initialBundle?.company.logo_key ?? undefined,
    },
  );
  const [buyer, setBuyer] = useState(
    initial?.buyer ?? {
      company: "",
      address: "",
      contact: "",
      email: "",
      phone: "",
      country: "",
      destination: "",
    },
  );
  const [lines, setLines] = useState<any[]>(
    initial?.lines?.map((line: any) => ({
      ...line,
      price: formatMoney(line.unitPriceMinor),
    })) ?? [],
  );
  const [selectedProductSourceId,setSelectedProductSourceId]=useState(initial?.productSourceId??initialProductSourceId);
  const [sourceSuggestion,setSourceSuggestion]=useState("");
  const [fees, setFees] = useState({
    freight: formatMoney(initial?.freightMinor ?? 0),
    other: formatMoney(initial?.otherFeesMinor ?? 0),
    discount: formatMoney(initial?.discountMinor ?? 0),
  });
  const [currency, setCurrency] = useState(
    initial?.currency ?? settings.defaults?.currency ?? "USD",
  );
  const [trade, setTrade] = useState(
    initial?.tradeTerm ?? settings.defaults?.tradeTerm ?? "EXW",
  );
  const [paymentId, setPaymentId] = useState(
    initial?.sourcePaymentId ?? initialBundle?.defaultPaymentId ?? "",
  );
  const defaultPayment = initialBundle?.payments.find(
    (item) =>
      item.id === (initial?.sourcePaymentId ?? initialBundle?.defaultPaymentId),
  );
  const [payment, setPayment] = useState(
    initial?.paymentTerm ?? defaultPayment?.body ?? "",
  );
  const [paymentNote, setPaymentNote] = useState(
    initial?.paymentNote ?? defaultPayment?.body ?? "",
  );
  const [delivery, setDelivery] = useState(
    initial?.delivery ?? settings.defaults?.delivery ?? "",
  );
  const [validUntil, setValidUntil] = useState(() => {
    if (initial?.validUntil) return initial.validUntil;
    const date = new Date();
    date.setDate(date.getDate() + (settings.defaults?.validDays ?? 30));
    return date.toISOString().slice(0, 10);
  });
  const [notes, setNotes] = useState(
    initial?.notes ?? settings.defaults?.notes ?? "",
  );
  const [showBank, setShowBank] = useState(initial?.showBank ?? false);
  const [bankId, setBankId] = useState(
    initial?.sourceBankId ?? initialBundle?.defaultBankId ?? "",
  );
  const defaultBank = initialBundle?.banks.find(
    (item) =>
      item.id === (initial?.sourceBankId ?? initialBundle?.defaultBankId),
  );
  const toBank = (item: any) =>
    item
      ? {
          accountName: item.account_name,
          accountNumber: item.account_number,
          swift: item.swift,
          bankName: item.bank_name,
          bankAddress: item.bank_address ?? "",
          country: item.country ?? "",
          bankCode: item.bank_code ?? "",
          branchCode: item.branch_code ?? "",
        }
      : null;
  const [bank, setBank] = useState<any>(initial?.bank ?? toBank(defaultBank));
  const [dirty, setDirty] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const draftKey = localDraftKey(documentId);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (initial?.feishu) {
        setStorageReady(true);
        return;
      }
      const draft = loadLocalDraft(window.localStorage, draftKey) as any;
      if (draft) {
        if (draft.type === "PI" || draft.type === "QUOTATION") {
          setType(draft.type);
        }
        if (typeof draft.date === "string") setDate(draft.date);
        if (typeof draft.sourceCompanyId === "string") {
          setCompanyId(draft.sourceCompanyId);
        }
        if (draft.seller) setSeller(draft.seller);
        if (draft.buyer) setBuyer(draft.buyer);
        if (Array.isArray(draft.lines)) {
          setLines(
            draft.lines.map((line: any) => ({
              ...line,
              price: formatMoney(line.unitPriceMinor ?? 0),
            })),
          );
        }
        setFees({
          freight: formatMoney(draft.freightMinor ?? 0),
          other: formatMoney(draft.otherFeesMinor ?? 0),
          discount: formatMoney(draft.discountMinor ?? 0),
        });
        if (typeof draft.currency === "string") setCurrency(draft.currency);
        if (typeof draft.tradeTerm === "string") setTrade(draft.tradeTerm);
        setPaymentId(draft.sourcePaymentId ?? "");
        if (typeof draft.paymentTerm === "string") setPayment(draft.paymentTerm);
        if (typeof draft.paymentNote === "string") {
          setPaymentNote(draft.paymentNote);
        }
        if (typeof draft.delivery === "string") setDelivery(draft.delivery);
        if (typeof draft.validUntil === "string") {
          setValidUntil(draft.validUntil);
        }
        if (typeof draft.notes === "string") setNotes(draft.notes);
        setShowBank(Boolean(draft.showBank));
        setBankId(draft.sourceBankId ?? "");
        setBank(draft.bank ?? null);
        setDirty(true);
      }
      setStorageReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftKey, initial?.feishu]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const totals = useMemo(
    () =>
      calculateTotals({
        lines: lines.map((line) => ({
          quantity: Number(line.quantity) || 0.01,
          unitPriceMinor: parseMoney(line.price || "0"),
        })),
        freightMinor: parseMoney(fees.freight || "0"),
        otherFeesMinor: parseMoney(fees.other || "0"),
        discountMinor: parseMoney(fees.discount || "0"),
      }),
    [lines, fees],
  );

  const add = (product: Product) => {
    setLines([...lines, createLineFromProduct(product)]);
    if (product.reference_currency) setCurrency(product.reference_currency);
  };
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= lines.length) return;
    const next = [...lines];
    [next[index], next[target]] = [next[target], next[index]];
    setLines(next);
  };
  const currentBundle =
    companyBundles.find((bundle) => bundle.company.id === companyId) ??
    initialBundle;
  const changeCompany = (nextId: string) => {
    const bundle = companyBundles.find((item) => item.company.id === nextId);
    if (!bundle) return;
    setCompanyId(nextId);
    setSeller({
      company: bundle.company.company,
      address: bundle.company.address,
      contact: bundle.company.contact ?? "",
      phone: bundle.company.phone,
      email: bundle.company.email ?? "",
      logoKey: bundle.company.logo_key ?? undefined,
    });
    const nextPayment = bundle.payments.find(
      (item) => item.id === bundle.defaultPaymentId,
    );
    setPaymentId(nextPayment?.id ?? "");
    setPayment(nextPayment?.body ?? "");
    setPaymentNote(nextPayment?.body ?? "");
    const nextBank = bundle.banks.find(
      (item) => item.id === bundle.defaultBankId,
    );
    setBankId(nextBank?.id ?? "");
    setBank(toBank(nextBank));
    const suggested=companyProductSourceDefaults[nextId];
    if(suggested&&suggested!==selectedProductSourceId){
      if(lines.length===0)setSelectedProductSourceId(suggested);
      else setSourceSuggestion(`该公司默认使用“${productSources.find(source=>source.id===suggested)?.name??suggested}”，当前单据已有产品，未自动切换。`);
    }
  };
  const payload = {
    ...(initial?.number ? { number: initial.number } : {}),
    type,
    date,
    validUntil,
    currency,
    sourceCompanyId: companyId,
    sourcePaymentId: paymentId || undefined,
    sourceBankId: showBank && bankId ? bankId : undefined,
    seller,
    buyer,
    lines: lines.map((line) => ({
      productId: line.productId,
      productCode: line.productCode,
      description: line.description,
      quantity: Number(line.quantity),
      unit: line.unit,
      unitPriceMinor: parseMoney(line.price || "0"),
      ...(line.color?.trim() ? { color: line.color.trim() } : {}),
      ...(line.productImageKey
        ? { productImageKey: line.productImageKey }
        : {}),
      ...(line.sourceId?{sourceId:line.sourceId}:{}),
      ...(line.sourceRecordId?{sourceRecordId:line.sourceRecordId}:{}),
      ...(line.sourceName?{sourceName:line.sourceName}:{}),
    })),
    freightMinor: parseMoney(fees.freight || "0"),
    otherFeesMinor: parseMoney(fees.other || "0"),
    discountMinor: parseMoney(fees.discount || "0"),
    tradeTerm: trade,
    paymentTerm: payment,
    paymentNote,
    delivery,
    notes,
    showBank: type === "PI" && showBank,
    bank: showBank ? bank : null,
    ...(initial?.feishu ? { feishu: initial.feishu } : {}),
    ...(selectedProductSourceId?{productSourceId:selectedProductSourceId,productSourceName:productSources.find(source=>source.id===selectedProductSourceId)?.name??initial?.productSourceName}:{}),
  };
  const serializedPayload = JSON.stringify(payload);

  useEffect(() => {
    if (!storageReady) return;
    const timer = window.setTimeout(() => {
      const stored = saveLocalDraft(
        window.localStorage,
        draftKey,
        JSON.parse(serializedPayload),
      );
      setStorageWarning(
        stored ? "" : "浏览器暂存不可用，请尽快保存草稿",
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [draftKey, serializedPayload, storageReady]);
  return (
    <form
      className="editor workspace-grid"
      onChange={() => setDirty(true)}
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        const submitter = (event.nativeEvent as SubmitEvent)
          .submitter as HTMLButtonElement | null;
        const intent = submitter?.value === "generate" ? "generate" : "draft";
        setSaving(true);
        setSaveError("");
        const result = await saveDraftAction(new FormData(event.currentTarget));
        if (!result.ok) {
          setSaving(false);
          setSaveError(result.error);
          return;
        }
        if (intent === "generate") {
          const response = await fetch(`/documents/${result.id}/export`, {
            method: "POST",
          });
          const exportResult = (await response.json()) as {
            error?: string;
            issues?: Array<{ message: string }>;
          };
          if (!response.ok) {
            setSaving(false);
            setSaveError(
              [
                exportResult.error ?? "PI 生成失败",
                ...(exportResult.issues ?? []).map((issue) => issue.message),
              ].join("；"),
            );
            return;
          }
        }
        setSaving(false);
        setStorageReady(false);
        clearLocalDraft(window.localStorage, draftKey);
        setDirty(false);
        router.push(`/documents/${result.id}`);
      }}
    >
      <input type="hidden" name="payload" value={JSON.stringify(payload)} />
      {documentId && (
        <input type="hidden" name="documentId" value={documentId} />
      )}
      <section className="editor-form">
        <WorkspaceToolbar
          type={type}
          dirty={dirty}
          saving={saving}
          onTypeChange={setType}
        />
        {storageWarning ? <p className="warning" role="status">{storageWarning}</p> : null}
        {saveError ? <p className="error" role="status">{saveError}</p> : null}
        <CustomerSection
          buyer={buyer}
          customers={customers}
          onChange={setBuyer}
        />
        {sourceSuggestion?<p className="warning" role="status">{sourceSuggestion}</p>:null}
        <ProductSection products={products} lines={lines} onAdd={add} onLineChange={(index,next)=>setLines(lines.map((item,itemIndex)=>itemIndex===index?next:item))} onRemove={(index)=>setLines(lines.filter((_,itemIndex)=>itemIndex!==index))} onMove={move} sources={productSources} selectedSourceId={selectedProductSourceId} onSourceChange={setSelectedProductSourceId}/>
        <TermsSection currency={currency} setCurrency={setCurrency} trade={trade} setTrade={setTrade} fees={fees} setFees={setFees} type={type} bundle={currentBundle} paymentId={paymentId} onPaymentChange={(id:string)=>{const item=currentBundle?.payments.find((candidate)=>candidate.id===id);setPaymentId(id);setPayment(item?.body??"");setPaymentNote(item?.body??"")}} paymentNote={paymentNote} setPaymentNote={setPaymentNote} showBank={showBank} setShowBank={setShowBank} bankId={bankId} onBankChange={(id:string)=>{setBankId(id);setBank(toBank(currentBundle?.banks.find((item)=>item.id===id)))}} bank={bank} setBank={setBank} validUntil={validUntil} setValidUntil={setValidUntil} delivery={delivery} setDelivery={setDelivery} notes={notes} setNotes={setNotes}/>
        <CompanyFields
          bundles={companyBundles}
          companyId={companyId}
          onCompanyChange={changeCompany}
          seller={seller}
          onSellerChange={setSeller}
        />
      </section>
      <DocumentPreview
        payload={payload}
        totals={totals}
        lines={lines}
        fees={fees}
        trade={trade}
        currency={currency}
        payment={payment}
        paymentNote={paymentNote}
        delivery={delivery}
        notes={notes}
        bank={bank}
        products={products}
        onSellerChange={setSeller}
        onBuyerChange={setBuyer}
        onDateChange={setDate}
        onValidUntilChange={setValidUntil}
        onTradeChange={setTrade}
        onPaymentNoteChange={setPaymentNote}
        onDeliveryChange={setDelivery}
        onNotesChange={setNotes}
        onBankChange={setBank}
        onFeesChange={setFees}
        onLineChange={(index: number, next: any) =>
          setLines(lines.map((line, current) => (current === index ? next : line)))
        }
      />
    </form>
  );
}
