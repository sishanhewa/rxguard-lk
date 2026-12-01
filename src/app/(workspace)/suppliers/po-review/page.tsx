"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

interface PoDetail {
  id: string;
  outlet_id: string;
  po_number: string;
  expected_receipt_date: string;
  status: string;
  total_amount: number;
  approved_by: string | null;
  supplier: { name: string } | null;
}

interface PoLine {
  id: string;
  medicine_name: string;
  qty: number;
  unit_cost: number;
  line_total: number;
}

function PoReviewInner() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const supabase = createClient();

  const [po, setPo] = useState<PoDetail | null>(null);
  const [lines, setLines] = useState<PoLine[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetId?: string | null) {
    const query = supabase
      .from("purchase_orders")
      .select("*, supplier:suppliers(name)")
      .order("po_number", { ascending: false });
    const { data: list } = await query;
    const chosen =
      (list ?? []).find((p) => p.id === targetId) ??
      (list ?? []).find((p) => p.po_number === "PO-0042") ??
      (list ?? [])[0] ??
      null;
    setPo(chosen as unknown as PoDetail | null);
    if (chosen) {
      const { data: lData } = await supabase
        .from("purchase_order_lines")
        .select("*")
        .eq("po_id", chosen.id);
      setLines((lData ?? []) as PoLine[]);
    }
  }

  useEffect(() => {
    load(idParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam]);

  async function approvePo() {
    if (!po) return;
    const { data: authRes } = await supabase.auth.getUser();
    const actor = authRes.user?.email ?? "Manager";
    const { error } = await supabase
      .from("purchase_orders")
      .update({ status: "APPROVED", approved_by: actor })
      .eq("id", po.id);
    if (error) {
      setFeedback(error.message);
      return;
    }
    await supabase.from("audit_events").insert({
      outlet_id: po.outlet_id,
      actor_name: actor,
      actor_role: "owner_manager",
      action: "PO_APPROVED",
      entity_type: "purchase_order",
      entity_id: po.po_number,
      details: { total_amount: po.total_amount },
    });
    setFeedback(`Purchase order ${po.po_number} approved and ready for invoice linking.`);
    load(po.id);
  }

  return (
    <ScreenScaffold
      title="Purchase order review"
      subtitle={`Suppliers / ${po?.po_number ?? "PO-0042"}`}
      pageNumber="22"
      tabs={[
        { label: "Supply records", href: "/suppliers" },
        { label: "Supplier policy", href: "/suppliers/policy" },
        { label: "Purchase orders", href: "/suppliers/purchase-orders" },
      ]}
      actions={[
        { label: "Receive invoice", href: "/invoices/scan", primary: true },
      ]}
      workflowNote="Approval and dispatch require manager permission. Next step links a scanned supplier invoice to the approved PO for three-way match."
    >
      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      {po && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                PO Header
              </span>
              <StatusBadge status={po.status} />
            </div>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-slate-500">PO ID:</span>{" "}
                <span className="font-bold">{po.po_number}</span>
              </div>
              <div>
                <span className="text-slate-500">Supplier:</span>{" "}
                <span className="font-semibold">{po.supplier?.name}</span>
              </div>
              <div>
                <span className="text-slate-500">Expected receipt:</span>{" "}
                <span className="font-semibold">{po.expected_receipt_date}</span>
              </div>
              <div>
                <span className="text-slate-500">Total:</span>{" "}
                <span className="font-bold text-[#0b7b79]">{formatLKR(po.total_amount)}</span>
              </div>
            </div>
            {po.status === "DRAFT" && (
              <button
                type="button"
                onClick={approvePo}
                className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
              >
                Approve Purchase Order
              </button>
            )}
          </div>

          <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Product</th>
                  <th className="py-2 pr-3 font-bold">Qty</th>
                  <th className="py-2 pr-3 font-bold">Cost LKR</th>
                  <th className="py-2 text-right font-bold">Line LKR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lines.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-3 font-semibold text-[#12313d]">{l.medicine_name}</td>
                    <td className="py-3 pr-3">{l.qty}</td>
                    <td className="py-3 pr-3">{l.unit_cost}</td>
                    <td className="py-3 text-right font-semibold">{l.line_total}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-[#dce7ea]">
                  <td className="py-3 font-extrabold">TOTAL</td>
                  <td />
                  <td />
                  <td className="py-3 text-right font-extrabold">{po.total_amount}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ScreenScaffold>
  );
}

export default function PoReviewPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading PO review...</div>}>
      <PoReviewInner />
    </Suspense>
  );
}
