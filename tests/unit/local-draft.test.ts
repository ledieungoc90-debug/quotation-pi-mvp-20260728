import { describe, expect, it } from "vitest";
import {
  clearLocalDraft,
  loadLocalDraft,
  localDraftKey,
  saveLocalDraft,
} from "@/modules/documents/local-draft";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => values.set(key, value),
  };
}

describe("local draft storage", () => {
  it("isolates new and existing documents", () => {
    expect(localDraftKey()).toBe("quotation-pi:draft:new");
    expect(localDraftKey("doc-1")).toBe(
      "quotation-pi:draft:document:doc-1",
    );
  });

  it("round-trips a versioned payload", () => {
    const storage = memoryStorage();
    expect(
      saveLocalDraft(storage, localDraftKey(), {
        buyer: { company: "Acme" },
      }),
    ).toBe(true);
    expect(loadLocalDraft(storage, localDraftKey())).toMatchObject({
      buyer: { company: "Acme" },
    });
  });

  it("ignores corrupt and incompatible records", () => {
    const storage = memoryStorage();
    storage.setItem(localDraftKey(), "not-json");
    expect(loadLocalDraft(storage, localDraftKey())).toBeNull();
    storage.setItem(
      localDraftKey(),
      JSON.stringify({ version: 999, payload: {} }),
    );
    expect(loadLocalDraft(storage, localDraftKey())).toBeNull();
  });

  it("does not throw when storage rejects writes", () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
    expect(saveLocalDraft(storage, localDraftKey(), {})).toBe(false);
  });

  it("removes only the requested draft", () => {
    const storage = memoryStorage();
    saveLocalDraft(storage, localDraftKey(), { type: "PI" });
    saveLocalDraft(storage, localDraftKey("doc-1"), { type: "QUOTATION" });
    clearLocalDraft(storage, localDraftKey());
    expect(loadLocalDraft(storage, localDraftKey())).toBeNull();
    expect(loadLocalDraft(storage, localDraftKey("doc-1"))).toMatchObject({
      type: "QUOTATION",
    });
  });
});
