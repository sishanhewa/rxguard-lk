interface StatusBadgeProps {
  status: string;
  className?: string;
}

const STYLE_MAP: Record<string, string> = {
  GREEN: "bg-emerald-50 text-emerald-700 border-emerald-200",
  DONE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MATCHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ACCEPTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  AVAILABLE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CREDITED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  POSTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CLOSED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NORMAL: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "NEW CATALOG": "bg-teal-50 text-[#0b7b79] border-teal-200",

  YELLOW: "bg-amber-50 text-amber-800 border-amber-200",
  REVIEW: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  DRAFT: "bg-amber-50 text-amber-800 border-amber-200",
  COLLECTION: "bg-amber-50 text-amber-800 border-amber-200",
  PLANNED: "bg-amber-50 text-amber-800 border-amber-200",
  "HOLD until verified": "bg-amber-50 text-amber-800 border-amber-200",

  RED: "bg-rose-50 text-rose-700 border-rose-200",
  EXPIRED: "bg-rose-50 text-rose-700 border-rose-200",
  QUARANTINE: "bg-rose-50 text-rose-700 border-rose-200",
  RECALLED: "bg-rose-50 text-rose-700 border-rose-200",
  BLOCKED: "bg-rose-50 text-rose-700 border-rose-200",
  OPEN: "bg-rose-50 text-rose-700 border-rose-200",
  ALERT: "bg-rose-50 text-rose-700 border-rose-200",
  HOLD: "bg-rose-50 text-rose-700 border-rose-200",
  URGENT: "bg-rose-50 text-rose-700 border-rose-200",
  MISSED: "bg-rose-50 text-rose-700 border-rose-200",
  "RX REVIEW": "bg-rose-50 text-rose-700 border-rose-200",
  REFUNDED: "bg-rose-50 text-rose-700 border-rose-200",

  OTC: "bg-slate-100 text-slate-700 border-slate-200",
  "OUT OF STOCK": "bg-slate-100 text-slate-600 border-slate-200",
  RECONCILE: "bg-slate-100 text-slate-700 border-slate-200",
  ">12 mo": "bg-slate-100 text-slate-700 border-slate-200",
};

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  const upper = status.toUpperCase();
  const matched =
    STYLE_MAP[status] ||
    STYLE_MAP[upper] ||
    (upper.includes("URGENT") || upper.includes("BLOCKED") || upper.includes("OPEN") || upper.includes("ALERT")
      ? STYLE_MAP.RED
      : upper.includes("REVIEW") || upper.includes("HOLD") || upper.includes("PENDING")
      ? STYLE_MAP.REVIEW
      : "bg-slate-100 text-slate-700 border-slate-200");

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide ${matched} ${className}`}
    >
      {status}
    </span>
  );
}
