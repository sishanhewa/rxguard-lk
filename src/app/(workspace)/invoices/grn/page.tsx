"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface InvOpt {
  id: string;
  invoice_no: string;
  status: string;
}

interface InvLine {
  id: string;
  medicine_name: string;
  batch_code: string;
  qty: number;
  unit_cost: number;
  validation_status: string;
  posting_state: string;
}

function GrnInner() {
  const searchParams = useSearchParams();
  const invParam = searchParams.get("invoice");
  const supabase = createClient();

  const [invoices, setInvoices] = useState<InvOpt[]>([]);
  const [selectedInvId, setSelectedInvId] = useState<string>("");
  const [lines, setLines] = useState<InvLine[]>([]);
  const [grnNo, setGrnNo] = useState(`GRN-${Math.floor(100 + Math.random() * 899)}`);
  const [posting, setPosting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetInv?: string | null) {
    const { data: invs } = await supabase
      .from("supplier_invoices")
      .select("id, invoice_no, status")
      .order("created_at", { ascending: false });
    const list = (invs ?? []) as InvOpt[];
    setInvoices(list);
    const chosenId = targetInv || list[0]?.id || "";
    setSelectedInvId(chosenId);
    if (chosenId) {
      const { data: lData } = await supabase
        .from("supplier_invoice_lines")
        .select("*")
        .eq("invoice_id", chosenId);
      setLines((lData ?? []) as InvLine[]);
    }
  }

  useEffect(() => {
    load(invParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invParam]);

  async function handlePostGrn() {
    if (!selectedInvId) return;
    setPosting(true);
    setFeedback(null);
    const { data, error } = await supabase.rpc("post_goods_receipt", {
      p_invoice_id: selectedInvId,
      p_grn_no: grnNo,
    });
    if (error) {
      setFeedback(error.message);
    } else {
      setFeedback(
        `GRN ${data?.grn_no} processed: ${data?.accepted_lines} line(s) posted to stock, ${data?.held_lines} line(s) held pending verification.`
      );
      setGrnNo(`GRN-${Math.floor(100 + Math.random() * 899)}`);
      await load(selectedInvId);
    }
    setPosting(false);
  }

  const total = lines.reduce((s, l) => s + l.qty * Number(l.unit_cost), 0);

  return (
    <ScreenScaffold
      title="Goods receipt / stock posting"
      subtitle="Invoices / Atomic GRN posting"
      pageNumber="26"
      tabs={[
        { label: "Invoice list", href: "/invoices" },
        { label: "Scan invoice", href: "/invoices/scan" },
        { label: "OCR review", href: "/invoices/ocr" },
        { label: "Goods receipt", href: "/invoices/grn", active: true },
      ]}
      workflowNote="Only verified accepted lines post to available stock. Held lines tracked separately; atomic transaction links invoice, batch, supplier policy, quantity and ledger."
    >
      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Receipt Header
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">GRN number</label>
            <input
              type="text"
              value={grnNo}
              onChange={(e) => setGrnNo(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Supplier invoice</label>
            <select
              value={selectedInvId}
              onChange={(e) => load(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            >
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.invoice_no} ({i.status})
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={posting}
            onClick={handlePostGrn}
            className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
          >
            {posting ? "Posting Atomic GRN..." : "Post Verified Lines to Stock"}
          </button>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Medicine / batch</th>
                <th className="py-2 pr-3 font-bold">Received</th>
                <th className="py-2 pr-3 font-bold">Unit cost</th>
                <th className="py-2 pr-3 font-bold">Total LKR</th>
                <th className="py-2 font-bold">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((l) => (
                <tr key={l.id}>
                  <td className="py-3 pr-3 font-semibold text-[#12313d]">
                    {l.medicine_name} / {l.batch_code}
                  </td>
                  <td className="py-3 pr-3">{l.qty}</td>
                  <td className="py-3 pr-3">{l.unit_cost}</td>
                  <td className="py-3 pr-3 font-semibold">
                    {(l.qty * Number(l.unit_cost)).toLocaleString()}
                  </td>
                  <td className="py-3">
                    <StatusBadge
                      status={
                        l.posting_state === "ACCEPTED"
                          ? "ACCEPTED"
                          : l.validation_status === "MATCHED"
                          ? "MATCHED"
                          : "HOLD until verified"
                      }
                    />
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-[#dce7ea]">
                <td className="py-3 font-extrabold">Invoice total</td>
                <td />
                <td />
                <td className="py-3 font-extrabold">{total.toLocaleString()}</td>
                <td className="py-3">
                  <StatusBadge status="RECONCILE" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}

export default function GrnPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading GRN...</div>}>
      <GrnInner />
    </Suspense>
  );
}
