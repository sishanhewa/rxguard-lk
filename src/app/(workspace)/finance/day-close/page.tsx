"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

interface DailyClosing {
  id: string;
  outlet_id: string;
  closing_date: string;
  expected_cash: number;
  counted_cash: number;
  cash_difference: number;
  variance_reason: string | null;
  card_qr_expected: number;
  card_qr_observed: number;
  status: string;
  closed_by: string | null;
}

export default function DayClosePage() {
  const supabase = createClient();
  const [closing, setClosing] = useState<DailyClosing | null>(null);
  const [countedCash, setCountedCash] = useState("53150");
  const [varianceReason, setVarianceReason] = useState("");
  const [openIncidents, setOpenIncidents] = useState(1);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [{ data: cl }, { data: incs }] = await Promise.all([
      supabase.from("daily_closings").select("*").order("closing_date", { ascending: false }).limit(1).single(),
      supabase.from("temperature_incidents").select("id").neq("status", "RESOLVED"),
    ]);
    if (cl) {
      setClosing(cl as DailyClosing);
      setCountedCash(String(cl.counted_cash));
      setVarianceReason(cl.variance_reason ?? "");
    }
    setOpenIncidents(incs?.length ?? 0);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const expectedCash = Number(closing?.expected_cash ?? 53250);
  const diff = (Number(countedCash) || 0) - expectedCash;

  async function handleCloseDay(e: React.FormEvent) {
    e.preventDefault();
    if (!closing) return;
    if (openIncidents > 0) {
      setFeedback("BLOCKED: Resolve open temperature excursion incident(s) before closing day.");
      return;
    }
    if (diff !== 0 && !varianceReason.trim()) {
      setFeedback("Variance reason is required when cash difference is non-zero.");
      return;
    }
    const { data: authRes } = await supabase.auth.getUser();
    const actor = authRes.user?.email ?? "Manager";
    const { error } = await supabase
      .from("daily_closings")
      .update({
        counted_cash: Number(countedCash) || 0,
        cash_difference: diff,
        variance_reason: varianceReason.trim() || null,
        open_incidents_count: openIncidents,
        status: "CLOSED",
        closed_by: actor,
        closed_at: new Date().toISOString(),
      })
      .eq("id", closing.id);

    if (error) {
      setFeedback(error.message);
      return;
    }
    await supabase.from("audit_events").insert({
      outlet_id: closing.outlet_id,
      actor_name: actor,
      actor_role: "owner_manager",
      action: "DAILY_CLOSING_LOCKED",
      entity_type: "daily_closing",
      entity_id: closing.closing_date,
      details: { expected_cash: expectedCash, counted_cash: Number(countedCash), diff },
    });
    setFeedback("Day closed and register entries locked with audit trail.");
    load();
  }

  return (
    <ScreenScaffold
      title="Daily closing & reconciliation"
      subtitle="Finance / Closing checklist"
      pageNumber="36"
      tabs={[
        { label: "Finance", href: "/finance" },
        { label: "Day close", href: "/finance/day-close", active: true },
        { label: "Analytics", href: "/reports/analytics" },
      ]}
      workflowNote="Close only after required checks and variance approval; lock register entries while preserving amendment trail."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Expected cash</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(expectedCash)}</div>
          <div className="mt-1 text-xs text-slate-500">Opening float + cash sales</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Counted cash</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(countedCash)}</div>
          <div className="mt-1 text-xs text-slate-500">Drawer physical count</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Difference</div>
          <div className={`mt-1 text-2xl font-extrabold ${diff === 0 ? "text-emerald-700" : "text-rose-700"}`}>
            {formatLKR(diff)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {diff === 0 ? "Balanced" : "Reason required"}
          </div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Open alerts</div>
          <div className={`mt-1 text-2xl font-extrabold ${openIncidents > 0 ? "text-rose-700" : "text-emerald-700"}`}>
            {openIncidents}
          </div>
          <div className="mt-1 text-xs text-slate-500">Temperature incidents</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Control</th>
                <th className="py-2 pr-3 font-bold">Expected</th>
                <th className="py-2 pr-3 font-bold">Observed</th>
                <th className="py-2 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Cash drawer</td>
                <td className="py-3 pr-3">{expectedCash.toLocaleString()}</td>
                <td className="py-3 pr-3">{Number(countedCash || 0).toLocaleString()}</td>
                <td className="py-3">
                  <StatusBadge status={diff === 0 ? "MATCHED" : "REVIEW"} />
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Card / QR</td>
                <td className="py-3 pr-3">{Number(closing?.card_qr_expected ?? 43200).toLocaleString()}</td>
                <td className="py-3 pr-3">{Number(closing?.card_qr_observed ?? 43200).toLocaleString()}</td>
                <td className="py-3">
                  <StatusBadge status="MATCHED" />
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Temperature incidents</td>
                <td className="py-3 pr-3">0 open</td>
                <td className="py-3 pr-3">{openIncidents} open</td>
                <td className="py-3">
                  <StatusBadge status={openIncidents === 0 ? "DONE" : "BLOCKED"} />
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">Backup / sync</td>
                <td className="py-3 pr-3">Complete</td>
                <td className="py-3 pr-3">Complete</td>
                <td className="py-3">
                  <StatusBadge status="DONE" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <form
          onSubmit={handleCloseDay}
          className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Close & Lock Day
            </span>
            {closing && <StatusBadge status={closing.status} />}
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Physical cash count (LKR)
            </label>
            <input
              type="number"
              value={countedCash}
              onChange={(e) => setCountedCash(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Variance reason (if any)
            </label>
            <input
              type="text"
              value={varianceReason}
              onChange={(e) => setVarianceReason(e.target.value)}
              placeholder="Explain cash variance..."
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={closing?.status === "CLOSED"}
            className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer"
          >
            {closing?.status === "CLOSED" ? "Day Closed & Locked" : "Approve Reconciliation & Close Day"}
          </button>
        </form>
      </div>
    </ScreenScaffold>
  );
}
