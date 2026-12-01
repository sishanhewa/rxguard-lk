import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";

export default async function SuppliersPage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const [{ data: suppliers }, { data: pos }] = await Promise.all([
    supabase.from("suppliers").select("*").eq("outlet_id", outlet.id).order("code"),
    supabase.from("purchase_orders").select("id, supplier_id, status").eq("outlet_id", outlet.id),
  ]);

  const supList = suppliers ?? [];
  const poList = pos ?? [];
  const openPos = poList.filter((p) => p.status !== "RECEIVED").length;
  const avgOnTime = supList.length
    ? Math.round(supList.reduce((s, x) => s + Number(x.on_time_rate), 0) / supList.length)
    : 92;
  const avgFill = supList.length
    ? Math.round(supList.reduce((s, x) => s + Number(x.fill_rate), 0) / supList.length)
    : 96;

  return (
    <ScreenScaffold
      title="Supply records / distributors"
      subtitle="Suppliers / Purchase and delivery performance"
      pageNumber="19"
      tabs={[
        { label: "Supply records", href: "/suppliers", active: true },
        { label: "Supplier policy", href: "/suppliers/policy" },
        { label: "Purchase orders", href: "/suppliers/purchase-orders" },
      ]}
      actions={[
        { label: "New purchase order", href: "/suppliers/purchase-orders", primary: true },
      ]}
      workflowNote="Supplier scorecard: on-time deliveries / due deliveries; fill rate = received units / ordered units. Track return turnaround and credit notes by supplier."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Active suppliers</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{supList.length}</div>
          <div className="mt-1 text-xs text-slate-500">Distributor master</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Open POs</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{openPos}</div>
          <div className="mt-1 text-xs text-slate-500">Awaiting delivery</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">On-time delivery</div>
          <div className="mt-1 text-2xl font-extrabold text-[#0b7b79]">{avgOnTime}%</div>
          <div className="mt-1 text-xs text-slate-500">Rolling scorecard</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Fill rate</div>
          <div className="mt-1 text-2xl font-extrabold text-[#0b7b79]">{avgFill}%</div>
          <div className="mt-1 text-xs text-slate-500">Received vs ordered</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Supplier</th>
                <th className="py-2 pr-3 font-bold">Last receipt</th>
                <th className="py-2 pr-3 font-bold">Open PO</th>
                <th className="py-2 pr-3 font-bold">Lead time</th>
                <th className="py-2 pr-3 font-bold">Return rule</th>
                <th className="py-2 text-right font-bold">Policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {supList.map((s) => {
                const count = poList.filter((p) => p.supplier_id === s.id && p.status !== "RECEIVED").length;
                return (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-bold text-[#12313d]">
                      {s.name} <span className="text-slate-400 font-normal">({s.code})</span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{s.last_receipt_date ?? "—"}</td>
                    <td className="py-2.5 pr-3">{count}</td>
                    <td className="py-2.5 pr-3">{s.lead_time_days} days</td>
                    <td className="py-2.5 pr-3">{s.default_return_rule}</td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={`/suppliers/policy?supplier=${s.id}`}
                        className="text-[#0b7b79] font-bold hover:underline"
                      >
                        View rules
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}
