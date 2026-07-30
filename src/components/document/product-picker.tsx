"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { filterProducts, type ProductOption } from "./product-picker-model";

type ProductSourceOption = { id: string; name: string };

export function ProductPicker({
  products,
  onSelect,
  sources = [],
  selectedSourceId = "",
  onSourceChange,
}: {
  products: ProductOption[];
  onSelect: (product: ProductOption) => void;
  sources?: ProductSourceOption[];
  selectedSourceId?: string;
  onSourceChange?: (sourceId: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [availableProducts, setAvailableProducts] = useState(products);
  const [loadError, setLoadError] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const loadedSourceRef = useRef(selectedSourceId);
  const matches = useMemo(
    () => filterProducts(availableProducts, query),
    [availableProducts, query],
  );

  useEffect(() => {
    if (!selectedSourceId || loadedSourceRef.current === selectedSourceId) return;
    loadedSourceRef.current = selectedSourceId;
    let active = true;
    void fetch(
      `/api/product-sources/${encodeURIComponent(selectedSourceId)}/products`,
    )
      .then(async (response) => {
        const result = (await response.json()) as {
          ok: boolean;
          products?: ProductOption[];
          error?: string;
        };
        if (!response.ok || !result.ok) {
          throw new Error(result.error || "Product source unavailable");
        }
        if (active) {
          setAvailableProducts(result.products ?? []);
          setLoadError("");
        }
      })
      .catch(() => {
        if (active) {
          setAvailableProducts([]);
          setLoadError("产品库连接失败，请切换产品信息来源");
        }
      });
    return () => {
      active = false;
    };
  }, [selectedSourceId]);

  const close = () => {
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const containFocus = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([disabled]), select:not([disabled])",
      ) ?? [],
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    }
    if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="product-picker-wrap">
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
        从产品库选择
      </button>
      {open ? (
        <div
          className="product-picker-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <div
            ref={dialogRef}
            className="product-picker-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-picker-title"
            onKeyDown={containFocus}
          >
            <div className="product-picker-header">
              <h2 id="product-picker-title">选择产品</h2>
              <button
                type="button"
                className="ghost product-picker-close"
                aria-label="关闭产品选择"
                onClick={close}
              >
                ×
              </button>
            </div>
            {sources.length ? (
              <label>
                产品信息来源
                <select
                  aria-label="产品信息来源"
                  value={selectedSourceId}
                  onChange={(event) => {
                    setQuery("");
                    setLoadError("");
                    onSourceChange?.(event.target.value);
                  }}
                >
                  {sources.map((source) => (
                    <option key={source.id} value={source.id}>
                      {source.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {loadError ? (
              <p className="error" role="status">
                {loadError}
              </p>
            ) : null}
            <label className="product-picker-search">
              <span>搜索产品</span>
              <input
                autoFocus
                aria-label="搜索产品"
                placeholder="搜索 SKU、简称或规格"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.preventDefault();
                }}
              />
            </label>
            <div className="product-results">
              {matches.map((product) => (
                <button
                  type="button"
                  className="product-result"
                  key={product.id}
                  aria-label={`${product.code} ${product.name_en}`}
                  onClick={() => {
                    onSelect(product);
                    close();
                  }}
                >
                  {product.image_key ? (
                    <Image
                      width={52}
                      height={42}
                      src={`/product-images?key=${encodeURIComponent(product.image_key)}`}
                      alt=""
                    />
                  ) : (
                    <span className="image-placeholder">无图</span>
                  )}
                  <span className="product-result-copy">
                    <b className="product-result-code">{product.code}</b>
                    <span
                      className="product-result-name"
                      title={product.name_en}
                    >
                      {product.name_en}
                    </span>
                    {product.description ? (
                      <small className="product-result-spec">
                        {product.description}
                      </small>
                    ) : null}
                    {product.colorOptions?.length ? (
                      <small className="product-result-colors">
                        颜色：{product.colorOptions.join("、")}
                      </small>
                    ) : null}
                  </span>
                </button>
              ))}
              {matches.length === 0 ? (
                <p className="product-empty">未找到匹配产品</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
