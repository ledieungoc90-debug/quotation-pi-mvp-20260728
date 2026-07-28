"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { filterProducts, type ProductOption } from "./product-picker-model";

export function ProductPicker({ products, onSelect }: { products: ProductOption[]; onSelect: (product: ProductOption) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const matches = useMemo(() => filterProducts(products, query), [products, query]);

  const close = () => {
    setOpen(false);
    setQuery("");
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  const containFocus = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled])") ?? []);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  };

  return (
    <div className="product-picker-wrap">
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>从产品库选择</button>
      {open ? (
        <div className="product-picker-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
          <div ref={dialogRef} className="product-picker-panel" role="dialog" aria-modal="true" aria-labelledby="product-picker-title" onKeyDown={containFocus}>
            <div className="product-picker-header">
              <h2 id="product-picker-title">选择产品</h2>
              <button type="button" className="ghost product-picker-close" aria-label="关闭产品选择" onClick={close}>×</button>
            </div>
            <input autoFocus placeholder="搜索产品代码或名称" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
            <div className="product-results">
              {matches.map((product) => (
                <button type="button" className="product-result" key={product.id} aria-label={`${product.code} ${product.name_en}`} onClick={() => { onSelect(product); close(); }}>
                  {product.image_key ? <Image width={52} height={42} src={`/product-images?key=${encodeURIComponent(product.image_key)}`} alt="" /> : <span className="image-placeholder">无图</span>}
                  <span><b>{product.code}</b><small>{product.name_en}</small></span>
                </button>
              ))}
              {matches.length === 0 ? <p className="product-empty">未找到匹配产品</p> : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
