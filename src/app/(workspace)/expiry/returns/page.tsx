import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

export default async function SupplierReturnsPage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: returns } = await supabase
    .from("supplier_returns")
    .select("*, supplier:suppliers(name)")
    .eq("outlet_id", outlet.id)
    .order("created_at", { ascending: false });

  const list = returns ?? [];
  const eligibleVal = list
    .filter((r) => r.state !== "CREDITED" && r.state !== "REJECTED")
    .reduce((s, r) => s + Number(r.total_value), 0);
  const awaitingCount = list.filter((r) => r.state === "DRAFT" || r.state === "COLLECTION").length;
  const creditedVal = list
    .filter((r) => r.state === "CREDITED")
    .reduce((s, r) => s + Number(r.total_value), 0);

  return (
    <ScreenScaffold
      title="Supplier returns & credit notes"
      subtitle="Expiry / Return case management"
      pageNumber="12"
      tabs={[
        { label: "Expiry monitor", href: "/expiry" },
        { label: "Returns", href: "/expiry/returns", active: true },
        { label: "Disposal", href: "/expiry/disposal" },
      ]}
      workflowNote="Separate return eligibility from expiry severity. Quarantine selected stock before dispatch; recognize credit only after authorized confirmation."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Eligible return value</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(eligibleVal)}</div>
          <div className="mt-1 text-xs text-slate-500">Open return cases</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Awaiting collection</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{awaitingCount} cases</div>
          <div className="mt-1 text-xs text-slate-500">Physically segregated</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Credit received</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{formatLKR(creditedVal)}</div>
          <div className="mt-1 text-xs text-slate-500">Month to date</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Return case</th>
                <th className="py-2 pr-3 font-bold">Batch / qty</th>
                <th className="py-2 pr-3 font-bold">Supplier</th>
                <th className="py-2 pr-3 font-bold">Value LKR</th>
                <th className="py-2 pr-3 font-bold">State</th>
                <th className="py-2 text-right font-bold">Reconcile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-3 font-bold text-[#12313d]">{r.case_no}</td>
                  <td className="py-3 pr-3 font-mono text-slate-600">
                    {r.batch_code} / {r.qty}
                  </td>
                  <td className="py-3 pr-3">{(r.supplier as { name: string } | null)?.name ?? "Supplier"}</td>
                  <td className="py-3 pr-3 font-semibold">{Number(r.total_value).toLocaleString()}</td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={r.state} />
                  </td>
                  <td className="py-3 text-right">
                    <Link
                      href={`/expiry/return-detail?id=${r.id}`}
                      className="text-[#0b7b79] font-bold hover:underline"
                    >
                      Open case
                    </Link>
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
