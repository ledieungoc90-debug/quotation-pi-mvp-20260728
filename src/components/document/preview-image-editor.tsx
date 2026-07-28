"use client";

import Image from "next/image";
import { useState } from "react";
import { uploadDocumentLineImageAction } from "@/app/documents/image-actions";

export function PreviewImageEditor({
  lineIndex,
  imageKey,
  productCode,
  products,
  onChange,
}: {
  lineIndex: number;
  imageKey?: string;
  productCode: string;
  products: Array<{ id: string; code: string; name_en: string; image_key?: string | null }>;
  onChange: (key?: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const imageProducts = products.filter((product) => product.image_key);

  async function upload(file?: File) {
    if (!file) return;
    setUploading(true);
    setError("");
    const formData = new FormData();
    formData.set("image", file);
    const result = await uploadDocumentLineImageAction(formData);
    setUploading(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onChange(result.key);
  }

  return (
    <div className="preview-image-editor">
      <button
        type="button"
        className="preview-image-button"
        aria-label={`修改产品图片 ${lineIndex + 1}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {imageKey ? (
          <Image
            className="preview-image"
            width={72}
            height={72}
            src={`/product-images?key=${encodeURIComponent(imageKey)}`}
            alt={productCode || `产品 ${lineIndex + 1}`}
          />
        ) : (
          <span className="image-placeholder">点击添加图片</span>
        )}
      </button>
      {open ? (
        <div className="preview-image-panel">
          <label>
            从产品库选择图片
            <select
              aria-label="从产品库选择图片"
              value=""
              onChange={(event) => {
                if (event.target.value) onChange(event.target.value);
              }}
            >
              <option value="">请选择</option>
              {imageProducts.map((product) => (
                <option key={product.id} value={product.image_key ?? ""}>
                  {product.code} · {product.name_en}
                </option>
              ))}
            </select>
          </label>
          <label>
            上传新图片
            <input
              aria-label="上传新图片"
              type="file"
              accept="image/png,image/jpeg"
              disabled={uploading}
              onChange={(event) => void upload(event.target.files?.[0])}
            />
          </label>
          <div className="preview-image-actions">
            <button type="button" className="danger small" onClick={() => onChange(undefined)}>
              删除当前图片
            </button>
            <button type="button" className="secondary small" onClick={() => setOpen(false)}>
              完成
            </button>
          </div>
          {uploading ? <p role="status">正在上传图片…</p> : null}
          {error ? <p className="error" role="status">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
