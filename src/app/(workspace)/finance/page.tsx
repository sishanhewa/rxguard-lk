import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { BarChart } from "@/components/BarChart";
import { formatLKR } from "@/lib/format";

export default async function FinancePage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const [sumRes, batchRes, retRes, dispRes, setRes] = await Promise.all([
    supabase
      .from("daily_sales_summary")
      .select("*")
      .eq("outlet_id", outlet.id)
      .order("summary_date", { ascending: false })
      .limit(1)
      .single(),
    supabase.from("batches").select("qty_on_hand, cost_per_unit").eq("outlet_id", outlet.id),
    supabase.from("supplier_returns").select("total_value, state").eq("outlet_id", outlet.id),
    supabase.from("disposal_register").select("qty").eq("outlet_id", outlet.id),
    supabase.from("outlet_settings").select("daily_demo_expenses").eq("outlet_id", outlet.id).single(),
  ]);

  const netSales = Number(sumRes.data?.net_sales ?? 86450);
  const cogs = Number(sumRes.data?.cogs ?? 67000);
  const grossProfit = netSales - cogs;
  const expenses = Number(setRes.data?.daily_demo_expenses ?? 6000);
  const opResult = grossProfit - expenses;
  const marginPct = netSales > 0 ? ((grossProfit / netSales) * 100).toFixed(1) : "0.0";

  const stockValuation = (batchRes.data ?? []).reduce(
    (s, b) => s + Number(b.qty_on_hand) * Number(b.cost_per_unit),
    0
  );
  const creditsReceived = (retRes.data ?? [])
    .filter((r) => r.state === "CREDITED")
    .reduce((s, r) => s + Number(r.total_value), 0);
  const potentialRecovery = (retRes.data ?? [])
    .filter((r) => r.state !== "CREDITED" && r.state !== "REJECTED")
    .reduce((s, r) => s + Number(r.total_value), 0);
  const writeOffs = (dispRes.data ?? []).reduce((s, d) => s + d.qty * 280, 0);

  return (
    <ScreenScaffold
      title="Finance & management analytics"
      subtitle="Finance / Today and month-to-date"
      pageNumber="35"
      tabs={[
        { label: "Finance", href: "/finance", active: true },
        { label: "Day close", href: "/finance/day-close" },
        { label: "Analytics", href: "/reports/analytics" },
      ]}
      actions={[
        { label: "Day close", href: "/finance/day-close", primary: true },
      ]}
      workflowNote="Gross profit = net sales − COGS; operating result = gross profit − configured expenses. Valuation and accounting treatment require accountant-approved policies."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Net sales</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(netSales)}</div>
          <div className="mt-1 text-xs text-slate-500">Today</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Cost of goods</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(cogs)}</div>
          <div className="mt-1 text-xs text-slate-500">Today</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Gross profit</div>
          <div className="mt-1 text-2xl font-extrabold text-[#0b7b79]">{formatLKR(grossProfit)}</div>
          <div className="mt-1 text-xs text-slate-500">{marginPct}% margin</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Net operating result</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(opResult)}</div>
          <div className="mt-1 text-xs text-slate-500">After {formatLKR(expenses)} expenses</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Metric</th>
                <th className="py-2 pr-3 font-bold">Value (LKR)</th>
                <th className="py-2 font-bold">Basis</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Stock valuation</td>
                <td className="py-3 pr-3 font-bold">{stockValuation.toLocaleString()}</td>
                <td className="py-3 text-slate-600">Cost of on-hand inventory</td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Expiry / quarantine value</td>
                <td className="py-3 pr-3 font-bold text-rose-700">{writeOffs.toLocaleString()}</td>
                <td className="py-3 text-slate-600">Pending disposal / write-off</td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Return credits received</td>
                <td className="py-3 pr-3 font-bold text-emerald-700">{creditsReceived.toLocaleString()}</td>
                <td className="py-3 text-slate-600">Authorized supplier credits</td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Potential return recovery</td>
                <td className="py-3 pr-3 font-bold">{potentialRecovery.toLocaleString()}</td>
                <td className="py-3 text-slate-600">Not recognized as income yet</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-5">
          <BarChart
            title="Daily revenue vs cost | LKR thousands"
            data={[
              { label: "Revenue", value: Number((netSales / 1000).toFixed(2)) },
              { label: "COGS", value: Number((cogs / 1000).toFixed(2)) },
              { label: "Gross profit", value: Number((grossProfit / 1000).toFixed(2)) },
              { label: "Op. result", value: Number((opResult / 1000).toFixed(2)) },
            ]}
          />
        </div>
      </div>
    </ScreenScaffold>
  );
}
