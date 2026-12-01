"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface DisposalRow {
  id: string;
  outlet_id: string;
  case_no: string;
  batch_code: string;
  qty: number;
  reason: string;
  status: string;
  disposal_route: string | null;
  witness_name: string | null;
  certificate_ref: string | null;
}

export default function QuarantineDisposalPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<DisposalRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [route, setRoute] = useState("Approved licensed incinerator");
  const [witness, setWitness] = useState("Superintendent pharmacist");
  const [certRef, setCertRef] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase.from("disposal_register").select("*").order("case_no");
    if (data) setRows(data as DisposalRow[]);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleDispose(row: DisposalRow) {
    if (!certRef.trim()) {
      setFeedback("Enter disposal certificate / witness reference.");
      return;
    }
    const { error } = await supabase
      .from("disposal_register")
      .update({
        status: "DISPOSED",
        disposal_route: route,
        witness_name: witness,
        certificate_ref: certRef.trim(),
      })
      .eq("id", row.id);

    if (error) {
      setFeedback(error.message);
      return;
    }

    await supabase.from("audit_events").insert({
      outlet_id: row.outlet_id,
      actor_name: witness,
      actor_role: "pharmacist",
      action: "QUARANTINE_DISPOSED",
      entity_type: "disposal",
      entity_id: row.case_no,
      details: { batch_code: row.batch_code, qty: row.qty, route, certificate_ref: certRef.trim() },
    });

    setActiveId(null);
    setCertRef("");
    setFeedback(`Disposal recorded for ${row.case_no} (${row.batch_code}).`);
    load();
  }

  const expiredUnits = rows
    .filter((r) => r.status !== "DISPOSED" && r.reason.toLowerCase().includes("expired"))
    .reduce((s, r) => s + r.qty, 0);
  const recallUnits = rows
    .filter((r) => r.status !== "DISPOSED" && r.reason.toLowerCase().includes("recall"))
    .reduce((s, r) => s + r.qty, 0);
  const coldHold = rows
    .filter((r) => r.status !== "DISPOSED" && r.reason.toLowerCase().includes("temperature"))
    .reduce((s, r) => s + r.qty, 0);

  return (
    <ScreenScaffold
      title="Quarantine & disposal register"
      subtitle="Expiry / Non-sellable stock"
      pageNumber="14"
      tabs={[
        { label: "Expiry monitor", href: "/expiry" },
        { label: "Returns", href: "/expiry/returns" },
        { label: "Disposal", href: "/expiry/disposal", active: true },
      ]}
      workflowNote="Record approved disposal route, certificate/witness, responsible person and inventory/financial posting. No sale or transfer of held stock."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Expired units</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{expiredUnits}</div>
          <div className="mt-1 text-xs text-slate-500">Blocked</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Recall units</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{recallUnits}</div>
          <div className="mt-1 text-xs text-slate-500">Blocked</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Cold-chain hold</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{coldHold}</div>
          <div className="mt-1 text-xs text-slate-500">Awaiting disposition</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4 space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Case</th>
                <th className="py-2 pr-3 font-bold">Batch</th>
                <th className="py-2 pr-3 font-bold">Qty</th>
                <th className="py-2 pr-3 font-bold">Reason</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 text-right font-bold">Disposition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-3 font-bold text-[#12313d]">{r.case_no}</td>
                  <td className="py-3 pr-3 font-mono">{r.batch_code}</td>
                  <td className="py-3 pr-3 font-semibold">{r.qty}</td>
                  <td className="py-3 pr-3">
                    {r.reason}
                    {r.certificate_ref && (
                      <div className="text-[11px] text-slate-400">
                        Cert: {r.certificate_ref} ({r.disposal_route})
                      </div>
                    )}
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-3 text-right">
                    {r.status !== "DISPOSED" && (
                      <button
                        type="button"
                        onClick={() => setActiveId(activeId === r.id ? null : r.id)}
                        className="rounded border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                      >
                        Record disposal
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {activeId && (
          <div className="rounded-lg border border-[#dce7ea] bg-slate-50 p-3 grid grid-cols-1 md:grid-cols-4 gap-2">
            <input
              type="text"
              value={route}
              onChange={(e) => setRoute(e.target.value)}
              placeholder="Disposal route"
              className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={witness}
              onChange={(e) => setWitness(e.target.value)}
              placeholder="Witness / responsible person"
              className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs"
            />
            <input
              type="text"
              value={certRef}
              onChange={(e) => setCertRef(e.target.value)}
              placeholder="Certificate ref (e.g. CERT-2026-01)"
              className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const target = rows.find((x) => x.id === activeId);
                if (target) handleDispose(target);
              }}
              className="rounded-lg bg-[#0b7b79] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Confirm Disposal
            </button>
          </div>
        )}
      </div>
    </ScreenScaffold>
  );
}
