import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { BarChart } from "@/components/BarChart";

export default async function OperationalAnalyticsPage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: summaries } = await supabase
    .from("daily_sales_summary")
    .select("*")
    .eq("outlet_id", outlet.id)
    .order("summary_date", { ascending: true })
    .limit(7);

  const chartData = (summaries ?? []).map((s) => ({
    label: s.label,
    value: s.bills_count,
  }));

  return (
    <ScreenScaffold
      title="Operational analytics"
      subtitle="Reports / Management performance scorecard"
      pageNumber="40"
      tabs={[
        { label: "Audit centre", href: "/reports" },
        { label: "KPI analytics", href: "/reports/analytics", active: true },
      ]}
      workflowNote="KPI examples combine synthetic baseline metrics with live completed bill counts from Supabase."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Stockout rate</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">4.0%</div>
          <div className="mt-1 text-xs text-slate-500">8 / 200 requested lines</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Return recovery</div>
          <div className="mt-1 text-2xl font-extrabold text-[#0b7b79]">73.3%</div>
          <div className="mt-1 text-xs text-slate-500">12,600 / 17,200 eligible closed</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Temperature checks</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">83.3%</div>
          <div className="mt-1 text-xs text-slate-500">5 / 6 required reviews</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Invoice match rate</div>
          <div className="mt-1 text-2xl font-extrabold text-[#0b7b79]">96%</div>
          <div className="mt-1 text-xs text-slate-500">24 / 25 receipts matched</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">KPI</th>
                <th className="py-2 pr-3 font-bold">Calculation</th>
                <th className="py-2 font-bold">Decision</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Gross margin</td>
                <td className="py-2.5 pr-3 font-mono">19,450 / 86,450 = 22.5%</td>
                <td className="py-2.5 text-slate-600">Review product mix</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Inventory turnover</td>
                <td className="py-2.5 pr-3 font-mono">Annualized COGS / avg cost stock</td>
                <td className="py-2.5 text-slate-600">Monitor slow-moving SKUs</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Expiry loss rate</td>
                <td className="py-2.5 pr-3 font-mono">Write-off cost / stock cost issued</td>
                <td className="py-2.5 text-slate-600">Reduce overstock</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Reorder coverage</td>
                <td className="py-2.5 pr-3 font-mono">Available / avg daily demand</td>
                <td className="py-2.5 text-slate-600">Prioritize shortages</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-3 font-semibold text-[#12313d]">Return turnaround</td>
                <td className="py-2.5 pr-3 font-mono">Days from approved return to credit</td>
                <td className="py-2.5 text-slate-600">Supplier follow-up</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-5">
          <BarChart title="Daily completed bills (7-day trend)" data={chartData} />
        </div>
      </div>
    </ScreenScaffold>
  );
}
