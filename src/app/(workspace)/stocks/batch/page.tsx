"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatColomboDateTime, formatLKR } from "@/lib/format";

interface BatchDetail {
  id: string;
  outlet_id: string;
  batch_code: string;
  qty_on_hand: number;
  cost_per_unit: number;
  expiry_date: string;
  return_cutoff_date: string | null;
  status: string;
  medicine: { name: string };
}

interface MovementRow {
  id: string;
  created_at: string;
  movement_type: string;
  qty_delta: number;
  balance_after: number;
  reference_code: string;
  reason: string | null;
  actor_name: string;
}

function BatchDetailInner() {
  const searchParams = useSearchParams();
  const batchIdParam = searchParams.get("id");
  const supabase = createClient();

  const [allBatches, setAllBatches] = useState<BatchDetail[]>([]);
  const [selected, setSelected] = useState<BatchDetail | null>(null);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [adjDelta, setAdjDelta] = useState("-1");
  const [adjReason, setAdjReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetId?: string | null) {
    const { data: list } = await supabase
      .from("batches")
      .select("id, outlet_id, batch_code, qty_on_hand, cost_per_unit, expiry_date, return_cutoff_date, status, medicine:medicines(name)")
      .order("batch_code");

    const normalized = (list ?? []) as unknown as BatchDetail[];
    setAllBatches(normalized);

    const chosen =
      normalized.find((b) => b.id === targetId) ??
      normalized.find((b) => b.batch_code === "V104") ??
      normalized[0] ??
      null;
    setSelected(chosen);

    if (chosen) {
      const { data: movs } = await supabase
        .from("stock_movements")
        .select("*")
        .eq("batch_id", chosen.id)
        .order("created_at", { ascending: false });
      setMovements((movs ?? []) as MovementRow[]);
    }
  }

  useEffect(() => {
    load(batchIdParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchIdParam]);

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const delta = parseInt(adjDelta, 10);
    if (Number.isNaN(delta) || delta === 0) {
      setFeedback("Enter a non-zero integer adjustment.");
      return;
    }
    if (!adjReason.trim()) {
      setFeedback("Reason is required for permanent stock adjustments.");
      return;
    }
    const nextQty = selected.qty_on_hand + delta;
    if (nextQty < 0) {
      setFeedback("Stock cannot go negative.");
      return;
    }

    const { data: userRes } = await supabase.auth.getUser();
    const actor = userRes.user?.email ?? "Authorized staff";

    const { error } = await supabase
      .from("batches")
      .update({ qty_on_hand: nextQty })
      .eq("id", selected.id);

    if (error) {
      setFeedback(error.message);
      return;
    }

    await supabase.from("stock_movements").insert({
      outlet_id: selected.outlet_id,
      batch_id: selected.id,
      movement_type: "adjustment",
      qty_delta: delta,
      balance_after: nextQty,
      reference_code: `ADJ-${Date.now().toString().slice(-4)}`,
      reason: adjReason.trim(),
      actor_name: actor,
    });

    await supabase.from("audit_events").insert({
      outlet_id: selected.outlet_id,
      actor_name: actor,
      actor_role: "pharmacist",
      action: "STOCK_ADJUSTMENT",
      entity_type: "batch",
      entity_id: selected.batch_code,
      details: { qty_delta: delta, balance_after: nextQty, reason: adjReason.trim() },
    });

    setAdjReason("");
    setFeedback(`Recorded permanent adjustment (${delta > 0 ? `+${delta}` : delta}) for batch ${selected.batch_code}.`);
    load(selected.id);
  }

  const daysRemaining = selected
    ? Math.ceil((new Date(selected.expiry_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : 0;

  return (
    <ScreenScaffold
      title="Batch detail & stock movements"
      subtitle={`Stocks / ${selected?.medicine?.name ?? "..."} / ${selected?.batch_code ?? ""}`}
      pageNumber="10"
      tabs={[
        { label: "Inventory", href: "/stocks" },
        { label: "Batch detail", href: "/stocks/batch", active: true },
      ]}
      workflowNote="Adjustments require reason, authorization and a permanent stock-movement record. Missed return deadline does not automatically imply expired stock."
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600">Select batch:</span>
        <select
          value={selected?.id ?? ""}
          onChange={(e) => load(e.target.value)}
          className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          {allBatches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.medicine?.name} / {b.batch_code} ({b.status})
            </option>
          ))}
        </select>
        {selected && <StatusBadge status={selected.status} />}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Physical stock</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {selected?.qty_on_hand ?? 0} units
          </div>
          <div className="mt-1 text-xs text-slate-500">Batch {selected?.batch_code}</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Cost per unit</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {formatLKR(selected?.cost_per_unit ?? 0)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Cost basis</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Expiry</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {selected?.expiry_date ?? "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">{daysRemaining} days remaining</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Return cutoff</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {selected?.return_cutoff_date ?? "—"}
          </div>
          <div className="mt-1 text-xs text-slate-500">Supplier return window</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Immutable Stock Movement Ledger
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Date / time</th>
                  <th className="py-2 pr-3 font-bold">Movement</th>
                  <th className="py-2 pr-3 font-bold">Qty</th>
                  <th className="py-2 pr-3 font-bold">Reference</th>
                  <th className="py-2 font-bold">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 text-slate-600">{formatColomboDateTime(m.created_at)}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[#12313d] capitalize">
                      {m.movement_type.replace("_", " ")}
                      {m.reason ? <div className="text-[11px] font-normal text-slate-400">{m.reason}</div> : null}
                    </td>
                    <td className={`py-2.5 pr-3 font-bold ${m.qty_delta >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {m.qty_delta >= 0 ? `+${m.qty_delta}` : m.qty_delta}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600">{m.reference_code}</td>
                    <td className="py-2.5 font-bold">{m.balance_after}</td>
                  </tr>
                ))}
                {movements.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400">
                      No movements recorded yet for this batch.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <form
          onSubmit={handleAdjustStock}
          className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Authorized Stock Adjustment
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Quantity delta (+ or -)
            </label>
            <input
              type="number"
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Mandatory reason
            </label>
            <input
              type="text"
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="e.g. Cycle count discrepancy / damaged blister"
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
          >
            Post Adjustment & Audit Log
          </button>
        </form>
      </div>
    </ScreenScaffold>
  );
}

export default function BatchDetailPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading batch detail...</div>}>
      <BatchDetailInner />
    </Suspense>
  );
}
