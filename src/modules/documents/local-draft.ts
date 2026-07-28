const CURRENT_VERSION = 1;

type LocalDraftRecord = {
  version: number;
  updatedAt: string;
  payload: Record<string, unknown>;
};

export function localDraftKey(documentId?: string) {
  return documentId
    ? `quotation-pi:draft:document:${documentId}`
    : "quotation-pi:draft:new";
}

export function loadLocalDraft(storage: Storage, key: string) {
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    const record = JSON.parse(raw) as LocalDraftRecord;
    if (
      record.version !== CURRENT_VERSION ||
      !record.payload ||
      typeof record.payload !== "object" ||
      Array.isArray(record.payload)
    ) {
      return null;
    }
    return record.payload;
  } catch {
    return null;
  }
}

export function saveLocalDraft(
  storage: Storage,
  key: string,
  payload: Record<string, unknown>,
) {
  try {
    storage.setItem(
      key,
      JSON.stringify({
        version: CURRENT_VERSION,
        updatedAt: new Date().toISOString(),
        payload,
      } satisfies LocalDraftRecord),
    );
    return true;
  } catch {
    return false;
  }
}

export function clearLocalDraft(storage: Storage, key: string) {
  try {
    storage.removeItem(key);
  } catch {
    // Browser storage is an optional recovery layer.
  }
}
