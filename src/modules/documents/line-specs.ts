type SpecLine = {
  color?: string;
  size?: string;
  gsm?: string;
  customization?: string;
};

/**
 * 单据行手填规格的统一展示格式，PDF、Excel、页面预览共用，
 * 保证同一快照在所有导出物上呈现一致。
 */
export function formatLineSpecs(line: SpecLine): string[] {
  const spec = [
    line.size?.trim() && `Size: ${line.size.trim()}`,
    line.gsm?.trim() && `${line.gsm.trim()} GSM`,
  ]
    .filter(Boolean)
    .join(" / ");
  return [
    line.color?.trim() && `Color: ${line.color.trim()}`,
    spec,
    line.customization?.trim() && `Custom: ${line.customization.trim()}`,
  ].filter((item): item is string => Boolean(item));
}
