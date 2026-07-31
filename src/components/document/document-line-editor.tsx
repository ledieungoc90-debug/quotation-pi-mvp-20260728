"use client";

import Image from "next/image";
import type { EditableLine } from "./product-picker-model";

type Props = {
  line: EditableLine;
  index: number;
  onChange: (line: EditableLine) => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  first: boolean;
  last: boolean;
  single: boolean;
};

export function DocumentLineEditor({
  line,
  index,
  onChange,
  onRemove,
  onMove,
  first,
  last,
  single,
}: Props) {
  const suffix = single ? "" : ` ${index + 1}`;
  const colorListId = `product-colors-${index}`;

  return (
    <div className="line line-edit">
      {line.productImageKey ? (
        <div className="line-image">
          <Image
            width={64}
            height={52}
            src={`/product-images?key=${encodeURIComponent(line.productImageKey)}`}
            alt={line.productCode}
          />
          <button
            type="button"
            className="small ghost"
            onClick={() => onChange({ ...line, productImageKey: undefined })}
          >
            移除图片
          </button>
        </div>
      ) : (
        <span className="image-placeholder line-image">暂无图片</span>
      )}

      <label className="line-code">
        产品代码
        <input
          aria-label={`产品代码${suffix}`}
          value={line.productCode}
          onChange={(event) =>
            onChange({ ...line, productCode: event.target.value })
          }
        />
      </label>

      <label className="line-name">
        产品简称
        <textarea
          aria-label={`产品简称${suffix}`}
          rows={2}
          value={line.description}
          onChange={(event) =>
            onChange({ ...line, description: event.target.value })
          }
        />
      </label>

      <label className="line-color">
        颜色
        <input
          aria-label={`颜色${suffix}`}
          list={colorListId}
          value={line.color ?? ""}
          placeholder="选择或输入"
          onChange={(event) => onChange({ ...line, color: event.target.value })}
        />
        <datalist id={colorListId}>
          {(line.colorOptions ?? []).map((color) => (
            <option key={color} value={color}>
              {color}
            </option>
          ))}
        </datalist>
      </label>

      <label className="line-quantity">
        数量
        <input
          aria-label={`数量${suffix}`}
          type="number"
          min="0.01"
          step="0.01"
          value={line.quantity}
          onChange={(event) =>
            onChange({ ...line, quantity: event.target.value })
          }
        />
      </label>

      <label className="line-price">
        单价
        <input
          aria-label={`单价${suffix}`}
          value={line.price}
          onChange={(event) =>
            onChange({ ...line, price: event.target.value })
          }
        />
      </label>

      <div className="line-specs">
        <label>
          尺寸
          <input
            aria-label={`尺寸${suffix}`}
            list={`product-sizes-${index}`}
            value={line.size ?? ""}
            placeholder="如 30X30"
            onChange={(event) => onChange({ ...line, size: event.target.value })}
          />
          <datalist id={`product-sizes-${index}`}>
            {(line.sizeOptions ?? []).map((size) => (
              <option key={size} value={size} />
            ))}
          </datalist>
        </label>
        <label>
          克重
          <input
            aria-label={`克重${suffix}`}
            list={`product-gsms-${index}`}
            value={line.gsm ?? ""}
            placeholder="如 380"
            onChange={(event) => onChange({ ...line, gsm: event.target.value })}
          />
          <datalist id={`product-gsms-${index}`}>
            {(line.gsmOptions ?? []).map((gsm) => (
              <option key={gsm} value={gsm} />
            ))}
          </datalist>
        </label>
        <label className="line-customization">
          定制要求
          <input
            aria-label={`定制要求${suffix}`}
            value={line.customization ?? ""}
            placeholder="如 绣 Logo、彩卡包装"
            onChange={(event) =>
              onChange({ ...line, customization: event.target.value })
            }
          />
        </label>
      </div>

      <span className="line-actions">
        <button
          type="button"
          className="small"
          aria-label={`上移${suffix}`}
          disabled={first}
          onClick={() => onMove(-1)}
        >
          ↑
        </button>
        <button
          type="button"
          className="small"
          aria-label={`下移${suffix}`}
          disabled={last}
          onClick={() => onMove(1)}
        >
          ↓
        </button>
        <button type="button" className="danger" onClick={onRemove}>
          删除
        </button>
      </span>
    </div>
  );
}
