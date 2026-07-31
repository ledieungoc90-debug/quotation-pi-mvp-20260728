"use client";

import Image from "next/image";
import { formatMoney, parseMoney } from "@/lib/money";
import { formatLineSpecs } from "@/modules/documents/line-specs";
import { PreviewImageEditor } from "./preview-image-editor";

function InlineInput({ label, value, onChange, type = "text", className = "" }: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: string;
  className?: string;
}) {
  return (
    <input
      aria-label={label}
      className={`preview-inline ${className}`.trim()}
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

function InlineArea({ label, value, onChange }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <textarea
      aria-label={label}
      className="preview-inline preview-area"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

export function DocumentPreview(props: { [key: string]: any }) {
  const {
    payload, totals, lines, fees, trade, currency, payment, paymentNote,
    delivery, notes, bank, products, onSellerChange, onBuyerChange, onDateChange,
    onValidUntilChange, onTradeChange, onPaymentNoteChange, onDeliveryChange,
    onNotesChange, onBankChange, onFeesChange, onLineChange,
  } = props;
  const { seller, buyer, type, validUntil, showBank } = payload;
  const setSeller = (key: string, value: string) =>
    onSellerChange({ ...seller, [key]: value });
  const setBuyer = (key: string, value: string) =>
    onBuyerChange({ ...buyer, [key]: value });
  const setBank = (key: string, value: string) =>
    onBankChange({ ...(bank ?? {}), [key]: value });

  return (
    <div className="preview-column">
      <h2 className="preview-heading">
        {type === "PI" ? "PI 实时预览" : "报价单实时预览"}
      </h2>
      <aside className="preview document-sheet">
        {seller.logoKey ? (
          <Image width={120} height={60} className="company-logo" src={`/product-images?key=${encodeURIComponent(seller.logoKey)}`} alt="公司 Logo" />
        ) : null}
        <InlineInput label="预览公司抬头" value={seller.company ?? ""} onChange={(value) => setSeller("company", value)} className="doc-company" />
        <InlineInput label="预览公司地址" value={seller.address ?? ""} onChange={(value) => setSeller("address", value)} />
        <div className="preview-detail-grid">
          <InlineInput label="预览公司联系人" value={seller.contact ?? ""} onChange={(value) => setSeller("contact", value)} />
          <InlineInput label="预览公司电话" value={seller.phone ?? ""} onChange={(value) => setSeller("phone", value)} />
          <InlineInput label="预览公司邮箱" value={seller.email ?? ""} onChange={(value) => setSeller("email", value)} />
        </div>
        <h2>{type === "PI" ? "PROFORMA INVOICE" : "QUOTATION"}</h2>
        <div className="preview-labelled"><b>DATE:</b><InlineInput label="预览单据日期" type="date" value={payload.date} onChange={onDateChange} /></div>
        <div className="preview-labelled"><b>VALID UNTIL:</b><InlineInput label="预览有效期" type="date" value={validUntil ?? ""} onChange={onValidUntilChange} /></div>
        <div className="preview-labelled"><b>To Buyer:</b><InlineInput label="预览客户公司" value={buyer.company ?? ""} onChange={(value) => setBuyer("company", value)} /></div>
        <div className="preview-detail-grid">
          <InlineInput label="预览客户地址" value={buyer.address ?? ""} onChange={(value) => setBuyer("address", value)} />
          <InlineInput label="预览客户联系人" value={buyer.contact ?? ""} onChange={(value) => setBuyer("contact", value)} />
          <InlineInput label="预览客户邮箱" value={buyer.email ?? ""} onChange={(value) => setBuyer("email", value)} />
          <InlineInput label="预览客户电话" value={buyer.phone ?? ""} onChange={(value) => setBuyer("phone", value)} />
          <InlineInput label="预览客户国家地区" value={buyer.country ?? ""} onChange={(value) => setBuyer("country", value)} />
          <InlineInput label="预览客户目的地" value={buyer.destination ?? ""} onChange={(value) => setBuyer("destination", value)} />
        </div>
        <div className="document-table-scroll">
          <table>
            <thead><tr><th>Image</th><th>No.</th><th>Description of goods</th><th>Unit <InlineInput label="预览贸易条款" value={trade} onChange={onTradeChange} /> Price {currency}</th><th>Qty</th><th>Total Amount</th></tr></thead>
            <tbody>{lines.map((line: any, index: number) => (
              <tr key={index}>
                <td>
                  <PreviewImageEditor
                    lineIndex={index}
                    imageKey={line.productImageKey}
                    productCode={line.productCode}
                    products={products}
                    onChange={(productImageKey) =>
                      onLineChange(index, { ...line, productImageKey })
                    }
                  />
                </td>
                <td>{index + 1}</td>
                <td>
                  <InlineInput label={`预览产品代码 ${index + 1}`} value={line.productCode ?? ""} onChange={(value) => onLineChange(index, { ...line, productCode: value })} />
                  <InlineArea label={`预览产品简称 ${index + 1}`} value={line.description ?? ""} onChange={(value) => onLineChange(index, { ...line, description: value })} />
                  {formatLineSpecs(line).map((item) => (
                    <small key={item} className="preview-product-color">
                      {item}
                    </small>
                  ))}
                </td>
                <td><InlineInput label={`预览单价 ${index + 1}`} value={line.price ?? ""} onChange={(value) => onLineChange(index, { ...line, price: value })} /></td>
                <td><InlineInput label={`预览数量 ${index + 1}`} type="number" value={line.quantity ?? ""} onChange={(value) => onLineChange(index, { ...line, quantity: value })} /></td>
                <td><span className="preview-line-total">{formatMoney(Math.round(Number(line.quantity) * parseMoney(line.price || "0")))}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="total">SUBTOTAL ({currency}): {formatMoney(totals.subtotalMinor)}</p>
        <div className="preview-fees">
          <label>FREIGHT:<InlineInput label="预览运费" value={fees.freight} onChange={(value) => onFeesChange({ ...fees, freight: value })} /></label>
          <label>OTHER FEES:<InlineInput label="预览其他费用" value={fees.other} onChange={(value) => onFeesChange({ ...fees, other: value })} /></label>
          <label>DISCOUNT:<InlineInput label="预览折扣" value={fees.discount} onChange={(value) => onFeesChange({ ...fees, discount: value })} /></label>
        </div>
        <p className="total">TOTAL AMOUNT ({currency}): {formatMoney(totals.totalMinor)}</p>
        <div className="preview-labelled"><b>Payment Term:</b><InlineArea label="预览付款说明" value={paymentNote || payment} onChange={onPaymentNoteChange} /></div>
        <div className="preview-labelled"><b>Delivery:</b><InlineInput label="预览交付周期" value={delivery} onChange={onDeliveryChange} /></div>
        <div className="preview-labelled"><b>Notes:</b><InlineArea label="预览备注" value={notes} onChange={onNotesChange} /></div>
        {type === "PI" && showBank && bank ? (
          <div className="preview-bank"><b>Bank:</b>
            {[
              ["accountName", "账户名称"], ["accountNumber", "账号"], ["swift", "SWIFT/BIC"],
              ["bankName", "银行名称"], ["bankAddress", "银行地址"], ["country", "银行国家地区"],
              ["bankCode", "Bank Code"], ["branchCode", "Branch Code"],
            ].map(([key, label]) => <InlineInput key={key} label={`预览${label}`} value={bank[key] ?? ""} onChange={(value) => setBank(key, value)} />)}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
