"use client";

export interface StoredInvoicePreview {
  key: string;
  fileName: string;
  mimeType: string;
  previewDataUrl: string;
  rawText: string;
  mode: "PDF_TEXT" | "PDF_OCR" | "IMAGE_OCR";
  confidence: number;
  createdAt: number;
}

const DB_NAME = "rxguard_lk_ocr_previews";
const STORE_NAME = "previews";
const DB_VERSION = 1;

function openPreviewDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveInvoicePreview(record: StoredInvoicePreview): Promise<void> {
  try {
    const db = await openPreviewDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Failed to store preview"));
    });
    db.close();
  } catch {
    // Non-fatal: invoice DB records still succeed even if local preview cache is restricted
  }
}

export async function loadInvoicePreview(
  key: string
): Promise<StoredInvoicePreview | null> {
  try {
    const db = await openPreviewDb();
    const result = await new Promise<StoredInvoicePreview | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as StoredInvoicePreview | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error("Failed to read preview"));
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}
