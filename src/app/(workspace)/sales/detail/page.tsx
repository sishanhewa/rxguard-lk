"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatColomboDateTime } from "@/lib/format";

interface SaleDetail {
  id: string;
  outlet_id: string;
  receipt_no: string;
  cashier_name: string;
  payment_method: string;
  discount: number;
  net_total: number;
  status: string;
  reprint_count: number;
  created_at: string;
}

interface SaleLine {
  id: string;
  medicine_name: string;
  batch_code: string;
  qty: number;
  line_total: number;
}

function SalesDetailInner() {
  const searchParams = useSearchParams();
  const receiptParam = searchParams.get("receipt");
  const supabase = createClient();

  const [sales, setSales] = useState<SaleDetail[]>([]);
  const [selected, setSelected] = useState<SaleDetail | null>(null);
  const [lines, setLines] = useState<SaleLine[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetReceipt?: string | null) {
    const { data: list } = await supabase
      .from("sales")
      .select("*")
      .order("created_at", { ascending: false });
    const rows = (list ?? []) as SaleDetail[];
    setSales(rows);
    const chosen =
      rows.find((r) => r.receipt_no === targetReceipt) ??
      rows.find((r) => r.receipt_no === "POS-0125") ??
      rows[0] ??
      null;
    setSelected(chosen);
    if (chosen) {
      const { data: lRows } = await supabase
        .from("sale_lines")
        .select("*")
        .eq("sale_id", chosen.id);
      setLines((lRows ?? []) as SaleLine[]);
    }
  }

  useEffect(() => {
    load(receiptParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiptParam]);

  async function handleAuditedReprint() {
    if (!selected) return;
    const { data: authRes } = await supabase.auth.getUser();
    const nextCount = (selected.reprint_count ?? 0) + 1;
    await supabase
      .from("sales")
      .update({ reprint_count: nextCount })
      .eq("id", selected.id);
    await supabase.from("audit_events").insert({
      outlet_id: selected.outlet_id,
      actor_name: authRes.user?.email ?? "Staff",
      actor_role: "pharmacist",
      action: "RECEIPT_REPRINT",
      entity_type: "sale",
      entity_id: selected.receipt_no,
      details: { reprint_count: nextCount },
    });
    setFeedback(`Receipt reprint #${nextCount} logged to audit trail.`);
    load(selected.receipt_no);
    window.print();
  }

  return (
    <ScreenScaffold
      title="Receipt / sales detail"
      subtitle={`Sales / ${selected?.receipt_no ?? "POS-0125"}`}
      pageNumber="28"
      tabs={[
        { label: "Sales register", href: "/sales" },
        { label: "Receipt detail", href: "/sales/detail", active: true },
        { label: "Refund", href: "/sales/refund" },
      ]}
      actions={[
        {
          label: "Refund / reversal",
          href: selected ? `/sales/refund?receipt=${selected.receipt_no}` : "/sales/refund",
          primary: true,
        },
      ]}
      workflowNote="Completed transaction after approval. Reprints are audited; refunds are linked to the original sale and do not delete records."
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">Select receipt:</span>
          <select
            value={selected?.receipt_no ?? ""}
            onChange={(e) => load(e.target.value)}
            className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
          >
            {sales.map((s) => (
              <option key={s.id} value={s.receipt_no}>
                {s.receipt_no} — LKR {s.net_total} ({s.status})
              </option>
            ))}
          </select>
          {selected && <StatusBadge status={selected.status} />}
        </div>
        <button
          type="button"
          onClick={handleAuditedReprint}
          className="no-print inline-flex items-center gap-1.5 rounded-lg bg-[#0b7b79] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
        >
          <Printer className="h-3.5 w-3.5" />
          Audited Reprint ({selected?.reprint_count ?? 0})
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-2.5 text-xs">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Transaction Metadata
            </div>
            <div>
              <span className="text-slate-500">Receipt:</span>{" "}
              <span className="font-bold">{selected.receipt_no}</span>
            </div>
            <div>
              <span className="text-slate-500">Date and time:</span>{" "}
              <span className="font-semibold">{formatColomboDateTime(selected.created_at)}</span>
            </div>
            <div>
              <span className="text-slate-500">Payment:</span>{" "}
              <span className="font-semibold">{selected.payment_method}</span>
            </div>
            <div>
              <span className="text-slate-500">Pharmacist / Cashier:</span>{" "}
              <span className="font-semibold">{selected.cashier_name}</span>
            </div>
          </div>

          <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Line item</th>
                  <th className="py-2 pr-3 font-bold">Batch</th>
                  <th className="py-2 pr-3 font-bold">Qty</th>
                  <th className="py-2 text-right font-bold">Net LKR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#12313d]">{l.medicine_name}</td>
                    <td className="py-2.5 pr-3 font-mono">{l.batch_code}</td>
                    <td className="py-2.5 pr-3">{l.qty}</td>
                    <td className="py-2.5 text-right">{l.line_total}</td>
                  </tr>
                ))}
                <tr>
                  <td className="py-2.5 pr-3 text-slate-500">Discount</td>
                  <td />
                  <td />
                  <td className="py-2.5 text-right text-rose-700">-{selected.discount}</td>
                </tr>
                <tr className="border-t-2 border-[#dce7ea]">
                  <td className="py-3 font-extrabold">Net total</td>
                  <td />
                  <td />
                  <td className="py-3 text-right font-extrabold">{selected.net_total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ScreenScaffold>
  );
}

export default function SalesDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading receipt detail...</div>}>
      <SalesDetailInner />
    </Suspense>
  );
}
