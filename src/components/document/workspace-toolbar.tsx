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
      <label>
        单据类型
        <select
          value={type}
          onChange={(event) =>
            onTypeChange(event.target.value as "QUOTATION" | "PI")
          }
        >
          <option value="QUOTATION">报价单</option>
          <option value="PI">PI</option>
        </select>
      </label>
      <button type="submit" name="intent" value="draft" disabled={saving}>
        {saving ? "正在保存…" : "保存草稿"}
      </button>
      {type === "PI" ? (
        <button type="submit" name="intent" value="generate" disabled={saving}>
          {saving ? "正在生成…" : "生成正式 PI"}
        </button>
      ) : null}
    </div>
  );
}
