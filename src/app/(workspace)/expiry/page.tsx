"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface ExpiryBatch {
  id: string;
  outlet_id: string;
  supplier_id: string | null;
  batch_code: string;
  qty_on_hand: number;
  cost_per_unit: number;
  expiry_date: string;
  return_cutoff_date: string | null;
  status: string;
  medicine: { name: string };
}

function getTimeBand(expiryDate: string, status: string): string {
  if (status === "EXPIRED") return "EXPIRED";
  const months =
    (new Date(expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30.4);
  if (months <= 0) return "EXPIRED";
  if (months <= 3) return "RED";
  if (months <= 6) return "YELLOW";
  if (months <= 12) return "GREEN";
  return ">12 mo";
}

function getReturnStatus(cutoff: string | null, status: string): string {
  if (status === "EXPIRED") return "BLOCKED";
  if (!cutoff) return "PLANNED";
  const days = (new Date(cutoff).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
  if (days < 0) return "MISSED";
  if (days <= 30) return "URGENT";
  return "PLANNED";
}

export default function ExpiryMonitorPage() {
  const supabase = createClient();
  const router = useRouter();
  const [batches, setBatches] = useState<ExpiryBatch[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("batches")
        .select("id, outlet_id, supplier_id, batch_code, qty_on_hand, cost_per_unit, expiry_date, return_cutoff_date, status, medicine:medicines(name)")
        .order("expiry_date", { ascending: true });
      if (data) setBatches(data as unknown as ExpiryBatch[]);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function createReturnCase(b: ExpiryBatch) {
    if (!b.supplier_id) {
      setFeedback("No supplier linked to this batch.");
      return;
    }
    const caseNo = `RT-${Math.floor(100 + Math.random() * 899)}`;
    const { error } = await supabase.from("supplier_returns").insert({
      outlet_id: b.outlet_id,
      case_no: caseNo,
      supplier_id: b.supplier_id,
      batch_id: b.id,
      batch_code: b.batch_code,
      qty: Math.max(1, b.qty_on_hand),
      unit_value: b.cost_per_unit,
      total_value: Math.max(1, b.qty_on_hand) * Number(b.cost_per_unit),
      return_cutoff: b.return_cutoff_date ?? b.expiry_date,
      reason: "Prepared from Expiry Monitor",
      state: "DRAFT",
      evidence_note: "Segregated pending supplier confirmation",
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    router.push("/expiry/returns");
  }

  const redCount = batches.filter((b) => getTimeBand(b.expiry_date, b.status) === "RED").length;
  const yellowCount = batches.filter((b) => getTimeBand(b.expiry_date, b.status) === "YELLOW").length;
  const greenCount = batches.filter((b) => getTimeBand(b.expiry_date, b.status) === "GREEN").length;
  const cutoffSoon = batches.filter((b) => getReturnStatus(b.return_cutoff_date, b.status) === "URGENT").length;

  return (
    <ScreenScaffold
      title="Expiry monitor"
      subtitle="Batch expiry and distributor deadline engine"
      pageNumber="11"
      tabs={[
        { label: "Expiry monitor", href: "/expiry", active: true },
        { label: "Returns", href: "/expiry/returns" },
        { label: "Disposal", href: "/expiry/disposal" },
      ]}
      workflowNote="Calendar-month thresholds: expired on/after configured expiry cutoff; RED ≤3 months, YELLOW >3–6, GREEN >6–12, neutral >12. Supplier deadline = expiry minus agreed 3/6/12 months; alert 1 month before cutoff. Green is not a safety clearance."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-bold text-slate-500">RED | 0–3 mo</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">{redCount} batches</div>
          <div className="mt-1 text-xs text-slate-500">Near expiry</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-bold text-slate-500">YELLOW | &gt;3–6 mo</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{yellowCount} batches</div>
          <div className="mt-1 text-xs text-slate-500">Monitor</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-bold text-slate-500">GREEN | &gt;6–12 mo</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{greenCount} batches</div>
          <div className="mt-1 text-xs text-slate-500">Plan ahead</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs font-bold text-slate-500">Return cutoff soon</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">{cutoffSoon} batches</div>
          <div className="mt-1 text-xs text-slate-500">Within 30 days</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Medicine / batch</th>
                <th className="py-2 pr-3 font-bold">Expiry</th>
                <th className="py-2 pr-3 font-bold">Time band</th>
                <th className="py-2 pr-3 font-bold">Return cutoff</th>
                <th className="py-2 pr-3 font-bold">Return status</th>
                <th className="py-2 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => {
                const band = getTimeBand(b.expiry_date, b.status);
                const retStatus = getReturnStatus(b.return_cutoff_date, b.status);
                return (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#12313d]">
                      {b.medicine?.name} <span className="text-slate-400">/ {b.batch_code}</span>
                    </td>
                    <td className="py-2.5 pr-3">{b.expiry_date}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={band} />
                    </td>
                    <td className="py-2.5 pr-3">{b.return_cutoff_date ?? "—"}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={retStatus} />
                    </td>
                    <td className="py-2.5 text-right">
                      {retStatus !== "BLOCKED" && retStatus !== "MISSED" && (
                        <button
                          type="button"
                          onClick={() => createReturnCase(b)}
                          className="rounded border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                        >
                          Prepare return
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}
