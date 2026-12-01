export interface PosCartLine {
  batch_id: string;
  medicine_id: string;
  medicine_name: string;
  batch_code: string;
  qty: number;
  unit_price: number;
  is_rx_required: boolean;
  max_qty: number;
}

export interface PosDraft {
  receipt_no: string;
  patient_ref: string;
  prescription_ref: string;
  discount: number;
  payment_method: "CASH" | "CARD" | "QR";
  cash_tendered: number;
  lines: PosCartLine[];
}

const STORAGE_KEY = "rxguard_pos_draft_v1";

export function generateReceiptNo(): string {
  return `POS-${Math.floor(130 + Math.random() * 860)}`;
}

export function loadPosDraft(): PosDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as PosDraft) : null;
  } catch {
    return null;
  }
}

export function savePosDraft(draft: PosDraft): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearPosDraft(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
}
