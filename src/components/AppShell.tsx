"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Menu,
  X,
  LogOut,
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  CalendarClock,
  Thermometer,
  Truck,
  FileSpreadsheet,
  Receipt,
  BookOpenCheck,
  Network,
  ShieldAlert,
  Wallet,
  BarChart3,
  Settings,
  Bell,
} from "lucide-react";
import { OutletInfo, SIDEBAR_NAV, UserProfile } from "@/lib/types";
import { formatColomboDate } from "@/lib/format";

const ICON_MAP = {
  dashboard: LayoutDashboard,
  pos: ShoppingCart,
  stocks: Boxes,
  expiry: CalendarClock,
  temperature: Thermometer,
  suppliers: Truck,
  invoices: FileSpreadsheet,
  sales: Receipt,
  "drug-register": BookOpenCheck,
  network: Network,
  recalls: ShieldAlert,
  finance: Wallet,
  reports: BarChart3,
  settings: Settings,
} as const;

interface AppShellProps {
  profile: UserProfile;
  outlet: OutletInfo;
  children: React.ReactNode;
}

export function AppShell({ profile, outlet, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#dce7ea] w-[232px] shrink-0">
      <div className="p-3 overflow-y-auto">
        <div className="px-2.5 pb-2 pt-1 text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          Operations
        </div>
        <nav className="space-y-0.5">
          {SIDEBAR_NAV.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(item.matchPrefix + "/");
            const Icon = ICON_MAP[item.key];
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#e3f3f2] font-bold text-[#0b7b79]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-[#0b7b79]" : "text-slate-400"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#dce7ea] p-3 space-y-2.5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Signed in
          </div>
          <div className="mt-1 text-xs font-bold text-[#142a33] truncate">
            {profile.full_name}
          </div>
          <div className="text-[11px] font-medium text-[#0b7b79] truncate">
            {profile.role_label}
          </div>
          <div className="text-[11px] text-slate-400 truncate">{profile.email}</div>
        </div>
        <button
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f2f7f8]">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between bg-[#12313d] px-4 text-white shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden rounded-lg p-1.5 text-white/80 hover:bg-white/10"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 p-1 shadow-sm ring-1 ring-white/20">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/rxguard-mark.png"
                alt="RxGuard LK"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-sm font-extrabold leading-tight tracking-tight">
                RxGuard <span className="text-teal-300 font-bold text-xs">LK</span>
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-teal-200/80">
                Smart Pharmacy Platform
              </div>
            </div>
          </Link>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs text-slate-200 font-medium">
          <span>{outlet.name}</span>
          <span className="text-slate-400">•</span>
          <span>{formatColomboDate()}</span>
          <span className="text-slate-400">•</span>
          <span>{outlet.currency}</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/dashboard/alerts"
            className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
          >
            <Bell className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Alerts</span>
          </Link>
          <Link
            href="/settings/sign-in"
            className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-[#12313d] hover:bg-slate-100 transition-colors"
          >
            {profile.full_name}
          </Link>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <aside className="hidden lg:block">{sidebarContent}</aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/40"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative z-50 h-full">{sidebarContent}</div>
          </div>
        )}

        <main className="flex-1 min-w-0 p-4 md:p-6 max-w-[1440px]">
          {children}
        </main>
      </div>
    </div>
  );
}
