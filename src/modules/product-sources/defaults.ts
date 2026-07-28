export function resolveInitialProductSource(input: {
  tenantDefaultSourceId?: string;
  companyDefaultSourceId?: string;
  enabledSourceIds: string[];
}) {
  const allowed = new Set(input.enabledSourceIds);
  for (const candidate of [
    input.companyDefaultSourceId,
    input.tenantDefaultSourceId,
    input.enabledSourceIds[0],
  ]) {
    if (candidate && allowed.has(candidate)) return candidate;
  }
  return "";
}
