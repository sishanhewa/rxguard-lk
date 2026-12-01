import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatColomboDateTime } from "@/lib/format";

export default async function DrugRegisterPage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const [{ data: entries }, { data: amendments }] = await Promise.all([
    supabase
      .from("drug_register_entries")
      .select("*")
      .eq("outlet_id", outlet.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("drug_register_amendments")
      .select("id")
      .eq("outlet_id", outlet.id),
  ]);

  const list = entries ?? [];
  const pendingCount = list.filter((e) => e.status === "REVIEW").length;
  const amendmentCount = amendments?.length ?? 0;

  return (
    <ScreenScaffold
      title="Prescription & drug register"
      subtitle="Compliance / Restricted authorized access"
      pageNumber="30"
      tabs={[
        { label: "Register", href: "/drug-register", active: true },
        { label: "Entry review", href: "/drug-register/entry" },
      ]}
      workflowNote="Required register fields and retention must be validated against applicable rules; patient identifiers are restricted. Auto-link only when required and preserve the original record."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Entries logged</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{list.length}</div>
          <div className="mt-1 text-xs text-slate-500">Auto-linked & verified RX lines</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Pending checks</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{pendingCount}</div>
          <div className="mt-1 text-xs text-slate-500">Pharmacist review</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Audit amendments</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{amendmentCount}</div>
          <div className="mt-1 text-xs text-slate-500">Append-only corrections</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#dce7ea] text-slate-500">
              <th className="py-2 pr-3 font-bold">Entry</th>
              <th className="py-2 pr-3 font-bold">Date / time</th>
              <th className="py-2 pr-3 font-bold">Prescription</th>
              <th className="py-2 pr-3 font-bold">Medicine / batch</th>
              <th className="py-2 pr-3 font-bold">Status</th>
              <th className="py-2 text-right font-bold">Inspect</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((e) => (
              <tr key={e.id}>
                <td className="py-2.5 pr-3 font-bold text-[#12313d]">{e.entry_code}</td>
                <td className="py-2.5 pr-3 text-slate-600">{formatColomboDateTime(e.created_at)}</td>
                <td className="py-2.5 pr-3 font-mono">{e.rx_ref}</td>
                <td className="py-2.5 pr-3 font-semibold">{e.medicine_batch}</td>
                <td className="py-2.5 pr-3">
                  <StatusBadge status={e.status} />
                </td>
                <td className="py-2.5 text-right">
                  <Link
                    href={`/drug-register/entry?id=${e.id}`}
                    className="text-[#0b7b79] font-bold hover:underline"
                  >
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ScreenScaffold>
  );
}
