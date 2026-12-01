"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { UserRole } from "@/lib/types";

interface ProfileRow {
  id: string;
  username: string;
  full_name: string;
  email: string;
  role: UserRole;
  role_label: string;
  access_scope: string;
  active: boolean;
}

interface OutletSettingsRow {
  outlet_id: string;
  temp_schedule: string;
  expiry_red_months: number;
  expiry_yellow_months: number;
  expiry_green_months: number;
  backup_status: string;
  retention_policy: string;
}

const ROLE_META: Record<UserRole, { label: string; scope: string }> = {
  owner_manager: { label: "Owner / Manager", scope: "Financials, approvals, settings" },
  superintendent_pharmacist: {
    label: "Superintendent pharmacist",
    scope: "Clinical oversight and register review",
  },
  pharmacist: {
    label: "Pharmacist",
    scope: "Prescription validation, dispensing, recalls",
  },
  sales_assistant: {
    label: "Sales assistant / trainee",
    scope: "Restricted billing draft and intake support",
  },
};

export default function SettingsPage() {
  const supabase = createClient();
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [settings, setSettings] = useState<OutletSettingsRow | null>(null);
  const [devicesOnline, setDevicesOnline] = useState(3);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [{ data: profs }, { data: sets }, { data: devs }] = await Promise.all([
      supabase.from("user_profiles").select("*").order("role"),
      supabase.from("outlet_settings").select("*").limit(1).single(),
      supabase.from("storage_devices").select("online"),
    ]);
    if (profs) setProfiles(profs as ProfileRow[]);
    if (sets) setSettings(sets as OutletSettingsRow);
    if (devs) setDevicesOnline(devs.filter((d) => d.online).length);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function changeUserRole(p: ProfileRow, newRole: UserRole) {
    const meta = ROLE_META[newRole];
    const { error } = await supabase
      .from("user_profiles")
      .update({ role: newRole, role_label: meta.label, access_scope: meta.scope })
      .eq("id", p.id);
    if (error) {
      setFeedback(`Permission denied or error: ${error.message} (Only Owner/Manager can modify roles)`);
    } else {
      setFeedback(`Updated ${p.email} role to ${meta.label}.`);
      load();
    }
  }

  return (
    <ScreenScaffold
      title="Settings, security & device management"
      subtitle="Administration / Configuration and access"
      pageNumber="39"
      tabs={[
        { label: "Branch & Security", href: "/settings", active: true },
        { label: "Session & Roles", href: "/settings/sign-in" },
      ]}
      workflowNote="Production security: least privilege, Supabase RLS enforcement, individual accounts, append-only audit logs, and retention controls."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Outlet</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">Negombo Central</div>
          <div className="mt-1 text-xs text-slate-500">Branch scope (NEG-01)</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Sensor devices</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{devicesOnline} online</div>
          <div className="mt-1 text-xs text-slate-500">Cold-chain status</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Backup</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {settings?.backup_status ?? "Synced"}
          </div>
          <div className="mt-1 text-xs text-slate-500">Supabase PostgreSQL</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Access</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">Role-based</div>
          <div className="mt-1 text-xs text-slate-500">Individual JWT logins</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Outlet Security & Compliance Controls
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Setting</th>
                <th className="py-2 pr-3 font-bold">Configuration</th>
                <th className="py-2 font-bold">Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Users and permissions</td>
                <td className="py-2.5 pr-3">Owner / pharmacist / assistant / trainee</td>
                <td className="py-2.5 font-mono">RBAC + RLS</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Temperature schedules</td>
                <td className="py-2.5 pr-3">{settings?.temp_schedule ?? "10:00 AM and 7:00 PM daily"}</td>
                <td className="py-2.5 font-mono">Asia/Colombo</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Expiry bands</td>
                <td className="py-2.5 pr-3">
                  {settings?.expiry_red_months ?? 3}, {settings?.expiry_yellow_months ?? 6} and{" "}
                  {settings?.expiry_green_months ?? 12} calendar months
                </td>
                <td className="py-2.5">
                  <StatusBadge status="APPROVED" />
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Audit logs / retention</td>
                <td className="py-2.5 pr-3">{settings?.retention_policy ?? "Append-only; access limited"}</td>
                <td className="py-2.5">
                  <StatusBadge status="DONE" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-6 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Outlet Staff & Role Assignment (Owner / Manager Control)
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">User</th>
                <th className="py-2 pr-3 font-bold">Scope</th>
                <th className="py-2 font-bold">Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {profiles.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-[#12313d]">{p.full_name}</div>
                    <div className="text-[11px] text-slate-400">{p.email}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-600">{p.access_scope}</td>
                  <td className="py-2.5">
                    <select
                      value={p.role}
                      onChange={(e) => changeUserRole(p, e.target.value as UserRole)}
                      className="rounded border border-[#dce7ea] px-2 py-1 text-[11px] font-semibold"
                    >
                      <option value="owner_manager">Owner / Manager</option>
                      <option value="superintendent_pharmacist">Superintendent pharmacist</option>
                      <option value="pharmacist">Pharmacist</option>
                      <option value="sales_assistant">Sales assistant / trainee</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}
