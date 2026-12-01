"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

interface SaleRow {
  id: string;
  receipt_no: string;
  net_total: number;
  status: string;
}

function RefundInner() {
  const searchParams = useSearchParams();
  const receiptParam = searchParams.get("receipt");
  const supabase = createClient();

  const [sales, setSales] = useState<SaleRow[]>([]);
  const [selected, setSelected] = useState<SaleRow | null>(null);
  const [reason, setReason] = useState("Patient adverse reaction / unopened return");
  const [amount, setAmount] = useState("1200");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetReceipt?: string | null) {
    const { data } = await supabase
      .from("sales")
      .select("id, receipt_no, net_total, status")
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as SaleRow[];
    setSales(rows);
    const chosen =
      rows.find((r) => r.receipt_no === targetReceipt) ??
      rows.find((r) => r.receipt_no === "POS-0125") ??
      rows[0] ??
      null;
    setSelected(chosen);
    if (chosen) setAmount(String(chosen.net_total));
  }

  useEffect(() => {
    load(receiptParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiptParam]);

  async function handleRefund(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFeedback(null);
    const { data, error } = await supabase.rpc("process_sale_refund", {
      p_sale_id: selected.id,
      p_refund_amount: Number(amount),
      p_reason: reason.trim(),
    });
    if (error) {
      setFeedback(error.message);
    } else {
      setFeedback(
        `Reversal ${data?.status} processed for ${data?.receipt_no}. Returned stock placed into Quarantine Register (never auto-restocked).`
      );
      load(selected.receipt_no);
    }
    setSaving(false);
  }

  return (
    <ScreenScaffold
      title="Refund / sale reversal"
      subtitle={`Sales / Original receipt ${selected?.receipt_no ?? "POS-0125"}`}
      pageNumber="29"
      tabs={[
        { label: "Sales register", href: "/sales" },
        { label: "Receipt detail", href: "/sales/detail" },
        { label: "Refund", href: "/sales/refund", active: true },
      ]}
      workflowNote="Do not automatically restock returned medicine. Reversal creates linked financial and quarantine entries; original sale remains visible."
    >
      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={handleRefund}
          className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Reversal Request
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Original sale</label>
            <select
              value={selected?.receipt_no ?? ""}
              onChange={(e) => load(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            >
              {sales.map((s) => (
                <option key={s.id} value={s.receipt_no}>
                  {s.receipt_no} — {formatLKR(s.net_total)} ({s.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Return reason</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Authorized refund amount (LKR)
            </label>
            <input
              type="number"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={saving || selected?.status === "REFUNDED"}
            className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Processing Reversal..." : "Authorize Refund & Quarantine Stock"}
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Review item</th>
                <th className="py-2 font-bold">Decision required</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Original sale</td>
                <td className="py-3">
                  {selected?.receipt_no} / {formatLKR(selected?.net_total ?? 0)}{" "}
                  {selected && <StatusBadge status={selected.status} />}
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold">Refund amount</td>
                <td className="py-3">Authorized partial / full reversal</td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold">Returned medicine</td>
                <td className="py-3">Quarantine pending pharmacist disposition (never auto-restocked)</td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold">Audit</td>
                <td className="py-3">Reason, approver, time and payment reversal logged</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}

export default function SaleRefundPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading refund view...</div>}>
      <RefundInner />
    </Suspense>
  );
}
