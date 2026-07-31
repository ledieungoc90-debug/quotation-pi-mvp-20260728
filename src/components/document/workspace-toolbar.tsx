"use client";

export function WorkspaceToolbar({
  type,
  onTypeChange,
  saving = false,
}: {
  type: string;
  dirty: boolean;
  companyComplete?: boolean;
  saving?: boolean;
  onTypeChange: (value: "QUOTATION" | "PI") => void;
}) {
  return (
    <div className="toolbar">
      <div className="toolbar-type" role="group" aria-label="单据类型">
        {(
          [
            ["PI", "PI"],
            ["QUOTATION", "报价单"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            className="document-type-button"
            aria-pressed={type === value}
            onClick={() => onTypeChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <button
        className="button-secondary"
        type="submit"
        name="intent"
        value="draft"
        disabled={saving}
      >
        {saving ? "正在保存…" : "保存草稿"}
      </button>
      {type === "PI" ? (
        <button
          className="button-primary"
          type="submit"
          name="intent"
          value="preview"
          disabled={saving}
        >
          {saving ? "正在生成预览…" : "预览 PI"}
        </button>
      ) : null}
    </div>
  );
}
