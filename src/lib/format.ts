import { UserRole } from "./types";

export function formatLKR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return "LKR 0";
  return `LKR ${num.toLocaleString("en-LK", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCompactLKR(amount: number): string {
  if (amount >= 1_000_000) {
    return `LKR ${(amount / 1_000_000).toFixed(2)}M`;
  }
  return formatLKR(amount);
}

export function formatColomboDate(input?: string | Date | null): string {
  const date = input ? new Date(input) : new Date();
  return date.toLocaleDateString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatColomboDateTime(input?: string | Date | null): string {
  const date = input ? new Date(input) : new Date();
  return date.toLocaleString("en-GB", {
    timeZone: "Asia/Colombo",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function formatColomboTime(input?: string | Date | null): string {
  const date = input ? new Date(input) : new Date();
  return date.toLocaleTimeString("en-US", {
    timeZone: "Asia/Colombo",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function canApproveRx(role?: UserRole | null): boolean {
  return role === "owner_manager" || role === "superintendent_pharmacist" || role === "pharmacist";
}

export function canApproveFinanceOrSettings(role?: UserRole | null): boolean {
  return role === "owner_manager";
}

export function canManageCompliance(role?: UserRole | null): boolean {
  return role === "owner_manager" || role === "superintendent_pharmacist" || role === "pharmacist";
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const escape = (val: string | number | null | undefined) => {
    const s = String(val ?? "");
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
