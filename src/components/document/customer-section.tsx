"use client";

import { useState } from "react";
import {
  customerPasteFields,
  mergeRecognizedCustomerInfo,
  parsePastedCustomerInfo,
  type CustomerPasteField,
} from "@/modules/customers/parse-pasted-info";
import { isLikelyEmail } from "@/modules/customers/email-format";

const fieldLabels: Record<CustomerPasteField, string> = {
  company: "客户公司",
  address: "地址",
  contact: "联系人",
  email: "邮箱",
  phone: "电话",
  country: "国家/地区",
  destination: "目的地",
};

export function CustomerSection({
  buyer,
  customers,
  onChange,
}: {
  buyer: any;
  customers: any[];
  onChange: (buyer: any) => void;
}) {
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [recognitionMessage, setRecognitionMessage] = useState("");

  function recognize() {
    if (!pasteText.trim()) {
      setRecognitionMessage("请先粘贴客户信息");
      return;
    }

    const parsed = parsePastedCustomerInfo(pasteText);
    if (!parsed.recognized.length) {
      setRecognitionMessage("未识别到有效客户信息，请手动填写");
      return;
    }

    const next = mergeRecognizedCustomerInfo(buyer, parsed);
    onChange(next);
    const filled = parsed.recognized.map((field) => fieldLabels[field]);
    const missing = [
      !next.company && fieldLabels.company,
      !next.address && fieldLabels.address,
    ].filter(Boolean);
    setRecognitionMessage(
      `已填入：${filled.join("、")}${missing.length ? `；未识别：${missing.join("、")}` : ""}`,
    );
  }

  return (
    <div
      className="panel"
      id="customer"
      role="region"
      aria-labelledby="customer-heading"
    >
      <h2 id="customer-heading">1 客户资料</h2>
      <div className="customer-paste">
        <button
          type="button"
          className="secondary"
          aria-expanded={pasteOpen}
          onClick={() => setPasteOpen((open) => !open)}
        >
          粘贴客户信息
        </button>
        {pasteOpen ? (
          <div className="customer-paste-panel">
            <label>
              客户信息原文
              <textarea
                value={pasteText}
                placeholder="粘贴微信或 WhatsApp 中的客户姓名、电话和地址"
                onChange={(event) => setPasteText(event.target.value)}
              />
            </label>
            <div className="customer-paste-actions">
              <button type="button" onClick={recognize}>
                识别并填入
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setPasteText("");
                  setRecognitionMessage("");
                }}
              >
                清空
              </button>
            </div>
          </div>
        ) : null}
        <p className="recognition-status" role="status" aria-live="polite">
          {recognitionMessage}
        </p>
      </div>
      <div className="form-grid">
        {customerPasteFields.map((key) => (
          <label key={key}>
            {fieldLabels[key]}
            <input
              aria-label={fieldLabels[key]}
              list={key === "company" ? "customer-list" : undefined}
              value={buyer[key] ?? ""}
              onChange={(event) => {
                const value = event.target.value;
                const match =
                  key === "company"
                    ? customers.find((customer) => customer.company === value)
                    : undefined;
                onChange(
                  match
                    ? {
                        company: match.company,
                        address: match.address,
                        contact: match.contact ?? "",
                        email: match.email ?? "",
                        phone: match.phone ?? "",
                        country: match.country ?? "",
                        destination: match.destination ?? "",
                      }
                    : { ...buyer, [key]: value },
                );
              }}
              required={key === "company" || key === "address"}
            />
            {key === "email" && !isLikelyEmail(buyer.email ?? "") ? (
              <span className="field-warning" role="status">
                邮箱格式可能不正确，请检查
              </span>
            ) : null}
          </label>
        ))}
        <datalist id="customer-list">
          {customers.map((customer) => (
            <option key={customer.id} value={customer.company} />
          ))}
        </datalist>
      </div>
    </div>
  );
}
