"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

interface ReturnCase {
  id: string;
  outlet_id: string;
  case_no: string;
  batch_code: string;
  qty: number;
  unit_value: number;
  total_value: number;
  return_cutoff: string;
  reason: string;
  state: "DRAFT" | "COLLECTION" | "CREDITED" | "REJECTED";
  credit_note_ref: string | null;
  evidence_note: string | null;
  supplier: { name: string } | null;
}

function ReturnDetailInner() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const supabase = createClient();

  const [cases, setCases] = useState<ReturnCase[]>([]);
  const [selected, setSelected] = useState<ReturnCase | null>(null);
  const [creditRef, setCreditRef] = useState("");
  const [evidence, setEvidence] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetId?: string | null) {
    const { data } = await supabase
      .from("supplier_returns")
      .select("*, supplier:suppliers(name)")
      .order("case_no", { ascending: false });
    const list = (data ?? []) as unknown as ReturnCase[];
    setCases(list);
    const chosen = list.find((c) => c.id === targetId) ?? list[0] ?? null;
    setSelected(chosen);
    if (chosen) {
      setCreditRef(chosen.credit_note_ref ?? "");
      setEvidence(chosen.evidence_note ?? "");
    }
  }

  useEffect(() => {
    load(idParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam]);

  async function updateState(nextState: ReturnCase["state"]) {
    if (!selected) return;
    if (nextState === "CREDITED" && !creditRef.trim()) {
      setFeedback("Enter supplier credit note reference before recognizing credit.");
      return;
    }
    const { error } = await supabase
      .from("supplier_returns")
      .update({
        state: nextState,
        credit_note_ref: creditRef.trim() || null,
        evidence_note: evidence.trim() || null,
      })
      .eq("id", selected.id);

    if (error) {
      setFeedback(error.message);
    } else {
      setFeedback(`Case ${selected.case_no} updated to ${nextState}.`);
      load(selected.id);
    }
  }

  return (
    <ScreenScaffold
      title="Return note / credit reconciliation"
      subtitle={`Expiry / ${selected?.case_no ?? "RT-011"}`}
      pageNumber="13"
      tabs={[
        { label: "Expiry monitor", href: "/expiry" },
        { label: "Returns", href: "/expiry/returns" },
        { label: "Disposal", href: "/expiry/disposal" },
      ]}
      workflowNote="Production sequence: approve request → segregate → supplier accepts → dispatch with proof → reconcile credit → close; rejected items remain on hold pending disposition."
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600">Select return case:</span>
        <select
          value={selected?.id ?? ""}
          onChange={(e) => load(e.target.value)}
          className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.case_no} — {c.batch_code} ({c.state})
            </option>
          ))}
        </select>
        {selected && <StatusBadge status={selected.state} />}
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Credit Reconciliation Form
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">Return case</label>
              <input
                readOnly
                value={selected.case_no}
                className="w-full rounded-lg border border-[#dce7ea] bg-slate-50 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">Supplier</label>
              <input
                readOnly
                value={selected.supplier?.name ?? "Distributor"}
                className="w-full rounded-lg border border-[#dce7ea] bg-slate-50 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Credit note reference
              </label>
              <input
                type="text"
                value={creditRef}
                onChange={(e) => setCreditRef(e.target.value)}
                placeholder="e.g. CN-DA-901"
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">Evidence note</label>
              <input
                type="text"
                value={evidence}
                onChange={(e) => setEvidence(e.target.value)}
                placeholder="Signed collection slip / dispatch proof"
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => updateState("COLLECTION")}
                className="rounded-lg border border-[#0b7b79] px-3 py-1.5 text-xs font-bold text-[#0b7b79] hover:bg-[#e9f5f4] cursor-pointer"
              >
                Mark Collection / Dispatch
              </button>
              <button
                type="button"
                onClick={() => updateState("CREDITED")}
                className="rounded-lg bg-[#0b7b79] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
              >
                Reconcile Credit
              </button>
              <button
                type="button"
                onClick={() => updateState("REJECTED")}
                className="rounded-lg border border-rose-300 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
              >
                Reject / Hold
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Item</th>
                  <th className="py-2 font-bold">Value / state</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 pr-3 text-slate-600">Batch / quantity</td>
                  <td className="py-3 font-semibold text-[#12313d]">
                    {selected.batch_code} / {selected.qty} units
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-slate-600">Return cutoff</td>
                  <td className="py-3 font-semibold">{selected.return_cutoff}</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-slate-600">Reason</td>
                  <td className="py-3">{selected.reason}</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-slate-600">Estimated credit</td>
                  <td className="py-3 font-bold text-[#0b7b79]">{formatLKR(selected.total_value)}</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 text-slate-600">Evidence</td>
                  <td className="py-3">{selected.evidence_note ?? "Pending"}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ScreenScaffold>
  );
}

export default function ReturnDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading return case...</div>}>
      <ReturnDetailInner />
    </Suspense>
  );
}
