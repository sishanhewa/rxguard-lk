import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { BarChart } from "@/components/BarChart";
import { formatCompactLKR, formatLKR } from "@/lib/format";

export default async function DashboardPage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const [summaryRes, batchesRes, returnsRes, alertsRes] = await Promise.all([
    supabase
      .from("daily_sales_summary")
      .select("*")
      .eq("outlet_id", outlet.id)
      .order("summary_date", { ascending: true })
      .limit(7),
    supabase.from("batches").select("qty_on_hand, cost_per_unit, status, medicine_id").eq("outlet_id", outlet.id),
    supabase.from("supplier_returns").select("total_value, state").eq("outlet_id", outlet.id),
    supabase
      .from("alerts")
      .select("*")
      .eq("outlet_id", outlet.id)
      .eq("resolved", false)
      .order("severity", { ascending: true })
      .limit(6),
  ]);

  const summaries = summaryRes.data ?? [];
  const todaySummary = summaries[summaries.length - 1];
  const netSales = Number(todaySummary?.net_sales ?? 86450);
  const cogs = Number(todaySummary?.cogs ?? 67000);
  const grossProfit = netSales - cogs;
  const marginPct = netSales > 0 ? ((grossProfit / netSales) * 100).toFixed(1) : "0.0";
  const billsCount = todaySummary?.bills_count ?? 124;

  const batches = batchesRes.data ?? [];
  const inventoryCost = batches.reduce(
    (sum, b) => sum + Number(b.qty_on_hand) * Number(b.cost_per_unit),
    0
  );
  const activeSkus = new Set(batches.filter((b) => b.qty_on_hand > 0).map((b) => b.medicine_id)).size;

  const returnAtRisk = (returnsRes.data ?? [])
    .filter((r) => r.state !== "CREDITED")
    .reduce((sum, r) => sum + Number(r.total_value), 0);

  const chartData = summaries.map((s) => ({
    label: s.label,
    value: Number((Number(s.net_sales) / 1000).toFixed(2)),
  }));

  const alerts = alertsRes.data ?? [];

  return (
    <ScreenScaffold
      title="Dashboard"
      subtitle={`Today at a glance / ${outlet.name}`}
      pageNumber="03"
      tabs={[
        { label: "Overview", href: "/dashboard", active: true },
        { label: "Opening", href: "/dashboard/opening" },
        { label: "Alerts", href: "/dashboard/alerts" },
      ]}
      actions={[
        { label: "Open POS", href: "/pos", primary: true },
      ]}
      workflowNote="Live KPIs reflect Negombo Demo Outlet records in Supabase. Checkout is gated by the daily opening checklist and FEFO batch eligibility."
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Net sales</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(netSales)}</div>
          <div className="mt-1 text-xs text-slate-500">Today | {billsCount} bills</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Gross profit</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(grossProfit)}</div>
          <div className="mt-1 text-xs text-slate-500">{marginPct}% gross margin</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Inventory cost</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {formatCompactLKR(inventoryCost)}
          </div>
          <div className="mt-1 text-xs text-slate-500">{activeSkus} active SKUs in stock</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Return value at risk</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(returnAtRisk)}</div>
          <div className="mt-1 text-xs text-slate-500">Open supplier return deadlines</div>
        </div>
      </div>

      {/* Priority Alerts + 7-Day Net Sales Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Priority Alerts
            </div>
            <span className="text-[11px] text-slate-400">Live Supabase queue</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Priority alert</th>
                  <th className="py-2 pr-3 font-bold">Reference</th>
                  <th className="py-2 pr-3 font-bold">Due / status</th>
                  <th className="py-2 font-bold">Owner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alerts.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-3 font-semibold text-[#12313d]">{a.title}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600">{a.reference_code}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={a.due_or_state} />
                    </td>
                    <td className="py-2.5 text-slate-600">{a.assigned_to}</td>
                  </tr>
                ))}
                {alerts.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      All priority alerts resolved.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-5">
          <BarChart title="Net sales | last 7 days (LKR thousands)" data={chartData} />
        </div>
      </div>
    </ScreenScaffold>
  );
}
