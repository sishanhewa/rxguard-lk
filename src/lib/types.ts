export type UserRole =
  | "owner_manager"
  | "superintendent_pharmacist"
  | "pharmacist"
  | "sales_assistant";

export interface UserProfile {
  id: string;
  outlet_id: string;
  username: string;
  full_name: string;
  email: string;
  role: UserRole;
  role_label: string;
  access_scope: string;
  active: boolean;
}

export interface OutletInfo {
  id: string;
  code: string;
  name: string;
  location: string;
  currency: string;
  timezone: string;
  opening_float: number;
}

export const SIDEBAR_NAV = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard", matchPrefix: "/dashboard" },
  { key: "pos", label: "POS Billing", href: "/pos", matchPrefix: "/pos" },
  { key: "stocks", label: "Stock & Batches", href: "/stocks", matchPrefix: "/stocks" },
  { key: "expiry", label: "Expiry & Returns", href: "/expiry", matchPrefix: "/expiry" },
  { key: "temperature", label: "Cold-Chain", href: "/temperature", matchPrefix: "/temperature" },
  { key: "suppliers", label: "Suppliers & POs", href: "/suppliers", matchPrefix: "/suppliers" },
  { key: "invoices", label: "Invoices & GRN", href: "/invoices", matchPrefix: "/invoices" },
  { key: "sales", label: "Sales Register", href: "/sales", matchPrefix: "/sales" },
  { key: "drug-register", label: "Drug Register", href: "/drug-register", matchPrefix: "/drug-register" },
  { key: "network", label: "Partner Network", href: "/network", matchPrefix: "/network" },
  { key: "recalls", label: "Batch Recalls", href: "/recalls", matchPrefix: "/recalls" },
  { key: "finance", label: "Finance & Close", href: "/finance", matchPrefix: "/finance" },
  { key: "reports", label: "Reports & Audit", href: "/reports", matchPrefix: "/reports" },
  { key: "settings", label: "Settings", href: "/settings", matchPrefix: "/settings" },
] as const;
