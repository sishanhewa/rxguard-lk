"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface RecallRow {
  id: string;
  notice_code: string;
  batch_code: string;
  affected_qty: number;
  recovered_qty: number;
  verification_source: string;
  status: string;
}

interface BatchOpt {
  id: string;
  batch_code: string;
  qty_on_hand: number;
  status: string;
  medicine: { name: string };
}

export default function RecallsPage() {
  const supabase = createClient();
  const [recalls, setRecalls] = useState<RecallRow[]>([]);
  const [batches, setBatches] = useState<BatchOpt[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [noticeCode, setNoticeCode] = useState(`RC-${Math.floor(100 + Math.random() * 899)}`);
  const [source, setSource] = useState("NMRA Verified Circular");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [{ data: rData }, { data: bData }] = await Promise.all([
      supabase.from("recall_notices").select("*").order("created_at", { ascending: false }),
      supabase.from("batches").select("id, batch_code, qty_on_hand, status, medicine:medicines(name)").order("batch_code"),
    ]);
    if (rData) setRecalls(rData as RecallRow[]);
    if (bData) {
      const list = bData as unknown as BatchOpt[];
      setBatches(list);
      if (!selectedBatchId && list[0]) setSelectedBatchId(list[0].id);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function issueRecall(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBatchId || !noticeCode.trim()) return;
    const { data, error } = await supabase.rpc("trigger_batch_recall", {
      p_notice_code: noticeCode.trim(),
      p_batch_id: selectedBatchId,
      p_verification_source: source.trim(),
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback(
      `Recall ${data?.notice_code} activated! Batch ${data?.batch_code} is now BLOCKED from POS sales and logged in Quarantine.`
    );
    setNoticeCode(`RC-${Math.floor(100 + Math.random() * 899)}`);
    load();
  }

  async function closeRecall(r: RecallRow) {
    const { error } = await supabase
      .from("recall_notices")
      .update({ status: "CLOSED", disposition_note: "Reconciled & closed by pharmacist" })
      .eq("id", r.id);
    if (error) setFeedback(error.message);
    else {
      setFeedback(`Recall notice ${r.notice_code} closed.`);
      load();
    }
  }

  const activeCount = recalls.filter((r) => r.status === "BLOCKED").length;
  const affectedUnits = recalls
    .filter((r) => r.status === "BLOCKED")
    .reduce((s, r) => s + r.affected_qty, 0);
  const recoveredUnits = recalls
    .filter((r) => r.status === "BLOCKED")
    .reduce((s, r) => s + r.recovered_qty, 0);

  return (
    <ScreenScaffold
      title="Regulatory alerts & batch recalls"
      subtitle="Compliance / Verified notice workflow"
      pageNumber="34"
      tabs={[
        { label: "Recall notices", href: "/recalls", active: true },
        { label: "Disposal", href: "/expiry/disposal" },
      ]}
      workflowNote="Only verified notice sources trigger production blocks; record evidence, timestamp, quantity reconciliation and final disposition."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Active notices</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">{activeCount}</div>
          <div className="mt-1 text-xs text-slate-500">Blocking POS dispensing</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Affected stock</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{affectedUnits} units</div>
          <div className="mt-1 text-xs text-slate-500">Blocked</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Recovered</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {recoveredUnits} / {affectedUnits}
          </div>
          <div className="mt-1 text-xs text-slate-500">Awaiting disposition</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={issueRecall}
          className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Verify & Block Batch Recall
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Notice code</label>
            <input
              type="text"
              value={noticeCode}
              onChange={(e) => setNoticeCode(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Affected batch</label>
            <select
              value={selectedBatchId}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            >
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.medicine?.name} / {b.batch_code} ({b.qty_on_hand} units, {b.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Verification source
            </label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-rose-700 py-2 text-xs font-bold text-white hover:bg-rose-800 cursor-pointer"
          >
            Trigger Verified Recall Block
          </button>
        </form>

        <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Notice</th>
                <th className="py-2 pr-3 font-bold">Batch</th>
                <th className="py-2 pr-3 font-bold">Qty</th>
                <th className="py-2 pr-3 font-bold">Verification</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recalls.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-3 font-bold text-[#12313d]">{r.notice_code}</td>
                  <td className="py-3 pr-3 font-mono">{r.batch_code}</td>
                  <td className="py-3 pr-3">{r.affected_qty}</td>
                  <td className="py-3 pr-3 text-slate-600">{r.verification_source}</td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-3 text-right">
                    {r.status === "BLOCKED" && (
                      <button
                        type="button"
                        onClick={() => closeRecall(r)}
                        className="rounded border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                      >
                        Close notice
                      </button>
                    )}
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
