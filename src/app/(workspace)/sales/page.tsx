"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { BarChart } from "@/components/BarChart";
import { formatColomboTime, formatLKR } from "@/lib/format";

interface SaleRow {
  id: string;
  receipt_no: string;
  cashier_name: string;
  net_total: number;
  payment_method: string;
  status: string;
  created_at: string;
}

export default function SalesRegisterPage() {
  const supabase = createClient();
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [summary, setSummary] = useState<{
    net_sales: number;
    bills_count: number;
    cash_total: number;
    card_total: number;
    qr_total: number;
  } | null>(null);
  const [methodFilter, setMethodFilter] = useState("ALL");

  useEffect(() => {
    async function load() {
      const [{ data: sRows }, { data: sumRow }] = await Promise.all([
        supabase.from("sales").select("*").order("created_at", { ascending: false }).limit(25),
        supabase
          .from("daily_sales_summary")
          .select("*")
          .order("summary_date", { ascending: false })
          .limit(1)
          .single(),
      ]);
      if (sRows) setSales(sRows as SaleRow[]);
      if (sumRow) setSummary(sumRow);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = sales.filter((s) => methodFilter === "ALL" || s.payment_method === methodFilter);
  const netSales = Number(summary?.net_sales ?? 86450);
  const bills = summary?.bills_count ?? 124;
  const avgBill = bills > 0 ? netSales / bills : 0;
  const cashTotal = Number(summary?.cash_total ?? 43250);
  const cardTotal = Number(summary?.card_total ?? 32000);
  const qrTotal = Number(summary?.qr_total ?? 11200);

  return (
    <ScreenScaffold
      title="Sales register"
      subtitle="Sales / Transactions and payment methods"
      pageNumber="27"
      tabs={[
        { label: "Sales register", href: "/sales", active: true },
        { label: "Receipt detail", href: "/sales/detail" },
        { label: "Refund", href: "/sales/refund" },
      ]}
      actions={[
        { label: "New bill", href: "/pos", primary: true },
      ]}
      workflowNote="Sales register supports cashier, payment, receipt and refund filters. Live POS checkouts update both the transaction list and daily payment totals."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Today net sales</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(netSales)}</div>
          <div className="mt-1 text-xs text-slate-500">{bills} bills</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Average bill</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(avgBill)}</div>
          <div className="mt-1 text-xs text-slate-500">Net sales / bills</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Cash</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(cashTotal)}</div>
          <div className="mt-1 text-xs text-slate-500">
            {netSales > 0 ? ((cashTotal / netSales) * 100).toFixed(1) : "0"}% share
          </div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Card / QR</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {formatLKR(cardTotal + qrTotal)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {netSales > 0 ? (((cardTotal + qrTotal) / netSales) * 100).toFixed(1) : "0"}% share
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Recent Transactions
            </span>
            <select
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="rounded-lg border border-[#dce7ea] px-2.5 py-1 text-xs"
            >
              <option value="ALL">All methods</option>
              <option value="CASH">CASH</option>
              <option value="CARD">CARD</option>
              <option value="QR">QR</option>
            </select>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Bill</th>
                <th className="py-2 pr-3 font-bold">Time</th>
                <th className="py-2 pr-3 font-bold">Net LKR</th>
                <th className="py-2 pr-3 font-bold">Payment / status</th>
                <th className="py-2 text-right font-bold">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3 font-bold text-[#12313d]">{s.receipt_no}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{formatColomboTime(s.created_at)}</td>
                  <td className="py-2.5 pr-3 font-semibold">{Number(s.net_total).toLocaleString()}</td>
                  <td className="py-2.5 pr-3">
                    <span className="font-semibold">{s.payment_method}</span>{" "}
                    {s.status !== "COMPLETED" && <StatusBadge status={s.status} />}
                  </td>
                  <td className="py-2.5 text-right">
                    <Link
                      href={`/sales/detail?receipt=${s.receipt_no}`}
                      className="text-[#0b7b79] font-bold hover:underline"
                    >
                      Detail
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-5">
          <BarChart
            title="Net sales by payment method | LKR thousands"
            data={[
              { label: "Cash", value: Number((cashTotal / 1000).toFixed(2)) },
              { label: "Card", value: Number((cardTotal / 1000).toFixed(2)) },
              { label: "QR", value: Number((qrTotal / 1000).toFixed(2)) },
            ]}
          />
        </div>
      </div>
    </ScreenScaffold>
  );
}
