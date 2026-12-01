"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

interface ForecastRow {
  medicine_id: string;
  name: string;
  available: number;
  avg_daily_sales: number;
  lead_time_days: number;
  cost_price: number;
  supplier_id: string | null;
  suggested_order: number;
}

interface PoRow {
  id: string;
  po_number: string;
  expected_receipt_date: string;
  status: string;
  total_amount: number;
  supplier: { name: string } | null;
}

export default function PurchaseOrdersPage() {
  const supabase = createClient();
  const router = useRouter();
  const [forecasts, setForecasts] = useState<ForecastRow[]>([]);
  const [pos, setPos] = useState<PoRow[]>([]);
  const [creating, setCreating] = useState(false);

  async function load() {
    const [{ data: meds }, { data: batches }, { data: poList }] = await Promise.all([
      supabase.from("medicines").select("*, supplier:suppliers(id, lead_time_days)"),
      supabase.from("batches").select("medicine_id, qty_on_hand, status"),
      supabase.from("purchase_orders").select("*, supplier:suppliers(name)").order("po_number", { ascending: false }),
    ]);

    const fRows: ForecastRow[] = (meds ?? []).map((m) => {
      const avail = (batches ?? [])
        .filter((b) => b.medicine_id === m.id && ["GREEN", "YELLOW", "RED"].includes(b.status))
        .reduce((s, b) => s + b.qty_on_hand, 0);
      const lead = (m.supplier as { lead_time_days?: number } | null)?.lead_time_days ?? 3;
      const target = m.avg_daily_sales * (lead + 4) + m.reorder_point;
      const suggested = Math.max(0, target - avail);
      return {
        medicine_id: m.id,
        name: m.name,
        available: avail,
        avg_daily_sales: m.avg_daily_sales,
        lead_time_days: lead,
        cost_price: Number(m.cost_price),
        supplier_id: m.default_supplier_id,
        suggested_order: suggested,
      };
    });

    setForecasts(fRows);
    setPos((poList ?? []) as unknown as PoRow[]);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createDraftPO() {
    const needed = forecasts.filter((f) => f.suggested_order > 0 && f.supplier_id);
    if (needed.length === 0) return;
    setCreating(true);
    const { data: outletRes } = await supabase.from("outlets").select("id").limit(1).single();
    if (!outletRes) return;

    const poNum = `PO-${Math.floor(100 + Math.random() * 899)}`;
    const firstSup = needed[0].supplier_id!;
    const lines = needed.filter((n) => n.supplier_id === firstSup).slice(0, 3);
    const total = lines.reduce((s, l) => s + l.suggested_order * l.cost_price, 0);

    const { data: newPo } = await supabase
      .from("purchase_orders")
      .insert({
        outlet_id: outletRes.id,
        po_number: poNum,
        supplier_id: firstSup,
        expected_receipt_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
        status: "DRAFT",
        total_amount: total,
      })
      .select()
      .single();

    if (newPo) {
      await supabase.from("purchase_order_lines").insert(
        lines.map((l) => ({
          outlet_id: outletRes.id,
          po_id: newPo.id,
          medicine_id: l.medicine_id,
          medicine_name: l.name,
          qty: l.suggested_order,
          unit_cost: l.cost_price,
          line_total: l.suggested_order * l.cost_price,
        }))
      );
      router.push(`/suppliers/po-review?id=${newPo.id}`);
    }
    setCreating(false);
  }

  const lowCount = forecasts.filter((f) => f.suggested_order > 0).length;
  const draftCount = pos.filter((p) => p.status === "DRAFT").length;
  const suggestedSpend = forecasts.reduce((s, f) => s + f.suggested_order * f.cost_price, 0);

  return (
    <ScreenScaffold
      title="Demand forecast & purchase orders"
      subtitle="Supply / Reorder recommendations"
      pageNumber="21"
      tabs={[
        { label: "Supply records", href: "/suppliers" },
        { label: "Supplier policy", href: "/suppliers/policy" },
        { label: "Purchase orders", href: "/suppliers/purchase-orders", active: true },
      ]}
      workflowNote="Recommendation = max(0, demand during lead time + review period + safety stock − available − confirmed inbound). Forecast is advisory; manager approves purchase."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Reorder SKUs</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{lowCount} SKUs</div>
          <div className="mt-1 text-xs text-slate-500">Days of cover alert</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Draft POs</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{draftCount}</div>
          <div className="mt-1 text-xs text-slate-500">Human approval required</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Suggested spend</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {formatLKR(suggestedSpend)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Advisory replenishment</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Reorder Forecast Table
            </span>
            <button
              type="button"
              disabled={creating}
              onClick={createDraftPO}
              className="rounded-lg bg-[#0b7b79] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              {creating ? "Generating..." : "Generate Draft PO"}
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Medicine</th>
                <th className="py-2 pr-3 font-bold">Available</th>
                <th className="py-2 pr-3 font-bold">Avg daily</th>
                <th className="py-2 pr-3 font-bold">Lead time</th>
                <th className="py-2 font-bold">Suggested order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {forecasts.map((f) => (
                <tr key={f.medicine_id}>
                  <td className="py-2.5 pr-3 font-semibold text-[#12313d]">{f.name}</td>
                  <td className="py-2.5 pr-3">{f.available}</td>
                  <td className="py-2.5 pr-3">{f.avg_daily_sales}</td>
                  <td className="py-2.5 pr-3">{f.lead_time_days} days</td>
                  <td className="py-2.5 font-bold text-[#0b7b79]">{f.suggested_order}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Purchase Orders Queue
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">PO</th>
                <th className="py-2 pr-3 font-bold">Supplier</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 text-right font-bold">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pos.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3 font-bold text-[#12313d]">{p.po_number}</td>
                  <td className="py-2.5 pr-3">{p.supplier?.name}</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="py-2.5 text-right">
                    <Link
                      href={`/suppliers/po-review?id=${p.id}`}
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
      </div>
    </ScreenScaffold>
  );
}
