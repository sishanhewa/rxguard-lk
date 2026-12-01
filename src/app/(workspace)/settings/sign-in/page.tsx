import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

const ROLE_TABLE = [
  { role: "Owner / Manager", scope: "Financials, approvals, settings" },
  { role: "Superintendent pharmacist", scope: "Clinical oversight and register review" },
  { role: "Pharmacist", scope: "Prescription validation, dispensing, recalls" },
  { role: "Sales assistant / trainee", scope: "Restricted billing draft and intake support" },
];

export default async function SettingsSignInPage() {
  const { profile, outlet } = await getWorkspaceContext();

  return (
    <ScreenScaffold
      title="Session & access control"
      subtitle="Active staff session and role permissions"
      tabs={[
        { label: "Branch & Security", href: "/settings" },
        { label: "Session & Roles", href: "/settings/sign-in", active: true },
      ]}
      actions={[
        { label: "Switch account", href: "/login", primary: true },
      ]}
      workflowNote="Individual accounts, verified JWT sessions (`getClaims()`), and PostgreSQL Row-Level Security enforce role boundaries across every endpoint."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Current Session
            </span>
            <StatusBadge status="VERIFIED" />
          </div>
          <div>
            <span className="text-slate-500">Outlet:</span>{" "}
            <span className="font-bold text-[#12313d]">{outlet.name}</span>
          </div>
          <div>
            <span className="text-slate-500">Username:</span>{" "}
            <span className="font-semibold">{profile.username}</span>
          </div>
          <div>
            <span className="text-slate-500">Email:</span>{" "}
            <span className="font-semibold">{profile.email}</span>
          </div>
          <div>
            <span className="text-slate-500">Active Role:</span>{" "}
            <span className="font-bold text-[#0b7b79]">{profile.role_label}</span>
          </div>
          <div>
            <span className="text-slate-500">Access Scope:</span>{" "}
            <span>{profile.access_scope}</span>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Role</th>
                <th className="py-2 font-bold">Access scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ROLE_TABLE.map((r) => (
                <tr key={r.role}>
                  <td className="py-3 pr-3 font-semibold text-[#12313d]">{r.role}</td>
                  <td className="py-3 text-slate-600">{r.scope}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}
