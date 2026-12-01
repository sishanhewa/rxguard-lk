"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatColomboDate, formatLKR } from "@/lib/format";

interface OpeningChecklist {
  id: string;
  outlet_id: string;
  check_date: string;
  opening_float: number;
  night_temp_status: "REVIEW" | "DONE";
  open_temp_alerts_status: "OPEN" | "DONE";
  recall_expiry_status: "REVIEW" | "DONE";
  cash_float_status: "REVIEW" | "DONE";
  pos_unlocked: boolean;
  verified_by: string | null;
}

export default function OpeningChecklistPage() {
  const supabase = createClient();
  const [checklist, setChecklist] = useState<OpeningChecklist | null>(null);
  const [sensorsOnline, setSensorsOnline] = useState({ online: 3, total: 3 });
  const [floatInput, setFloatInput] = useState("10000");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadData() {
    const [{ data: cl }, { data: devs }] = await Promise.all([
      supabase.from("opening_checklists").select("*").order("check_date", { ascending: false }).limit(1).single(),
      supabase.from("storage_devices").select("online"),
    ]);
    if (cl) {
      setChecklist(cl as OpeningChecklist);
      setFloatInput(String(cl.opening_float));
    }
    if (devs) {
      setSensorsOnline({
        online: devs.filter((d) => d.online).length,
        total: devs.length,
      });
    }
  }

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function markItem(field: keyof Pick<OpeningChecklist, "night_temp_status" | "open_temp_alerts_status" | "recall_expiry_status" | "cash_float_status">) {
    if (!checklist) return;
    setSaving(true);
    const updated = { ...checklist, [field]: "DONE" };
    const allDone =
      updated.night_temp_status === "DONE" &&
      updated.open_temp_alerts_status === "DONE" &&
      updated.recall_expiry_status === "DONE" &&
      updated.cash_float_status === "DONE";

    const { error } = await supabase
      .from("opening_checklists")
      .update({
        [field]: "DONE",
        opening_float: Number(floatInput) || 10000,
        pos_unlocked: allDone,
        verified_at: allDone ? new Date().toISOString() : null,
      })
      .eq("id", checklist.id);

    if (!error) {
      setFeedback(allDone ? "All opening controls passed — POS is now unlocked!" : "Checklist item confirmed.");
      await loadData();
    } else {
      setFeedback(error.message);
    }
    setSaving(false);
  }

  async function verifyAndUnlockAll() {
    if (!checklist) return;
    setSaving(true);
    const { data: userRes } = await supabase.auth.getUser();
    const { error } = await supabase
      .from("opening_checklists")
      .update({
        night_temp_status: "DONE",
        open_temp_alerts_status: "DONE",
        recall_expiry_status: "DONE",
        cash_float_status: "DONE",
        opening_float: Number(floatInput) || 10000,
        pos_unlocked: true,
        verified_by: userRes.user?.email ?? "Pharmacist on duty",
        verified_at: new Date().toISOString(),
      })
      .eq("id", checklist.id);

    if (!error) {
      await supabase.from("audit_events").insert({
        outlet_id: checklist.outlet_id,
        actor_name: userRes.user?.email ?? "Staff",
        actor_role: "pharmacist",
        action: "OPENING_CONTROLS_UNLOCKED",
        entity_type: "opening_checklist",
        entity_id: checklist.check_date,
        details: { opening_float: Number(floatInput) || 10000 },
      });
      setFeedback("Opening controls verified and POS billing unlocked.");
      await loadData();
    } else {
      setFeedback(error.message);
    }
    setSaving(false);
  }

  const rows: {
    key: keyof Pick<OpeningChecklist, "night_temp_status" | "open_temp_alerts_status" | "recall_expiry_status" | "cash_float_status">;
    label: string;
    status: string;
    actionRequired: string;
  }[] = checklist
    ? [
        {
          key: "night_temp_status",
          label: "Night temperature review",
          status: checklist.night_temp_status,
          actionRequired: "Review current and history",
        },
        {
          key: "open_temp_alerts_status",
          label: "Open temperature alerts",
          status: checklist.open_temp_alerts_status,
          actionRequired: "Resolve or acknowledge before release",
        },
        {
          key: "recall_expiry_status",
          label: "Recall / expiry queue",
          status: checklist.recall_expiry_status,
          actionRequired: "Assign outstanding items",
        },
        {
          key: "cash_float_status",
          label: "Cash float",
          status: checklist.cash_float_status,
          actionRequired: "Count and confirm",
        },
      ]
    : [];

  return (
    <ScreenScaffold
      title="Daily opening checklist"
      subtitle={`Opening controls / ${formatColomboDate()}`}
      pageNumber="05"
      tabs={[
        { label: "Overview", href: "/dashboard" },
        { label: "Opening", href: "/dashboard/opening", active: true },
        { label: "Alerts", href: "/dashboard/alerts" },
      ]}
      actions={
        checklist?.pos_unlocked
          ? [{ label: "Open POS", href: "/pos", primary: true }]
          : []
      }
      workflowNote="Actual first bill is blocked in PostgreSQL until opening controls pass (pos_unlocked = true). Confirm each check below or verify & unlock POS."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Opening float</div>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-xl font-extrabold text-[#12313d]">{formatLKR(floatInput)}</span>
            <input
              type="number"
              value={floatInput}
              onChange={(e) => setFloatInput(e.target.value)}
              className="w-24 rounded border border-[#dce7ea] px-2 py-1 text-xs"
            />
          </div>
          <div className="mt-1 text-xs text-slate-500">Count verified</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">POS gate status</div>
          <div className="mt-1.5">
            <StatusBadge status={checklist?.pos_unlocked ? "DONE" : "BLOCKED"} />
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {checklist?.pos_unlocked ? `Unlocked by ${checklist.verified_by ?? "Staff"}` : "First bill blocked until checks pass"}
          </div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Sensors</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {sensorsOnline.online} / {sensorsOnline.total} online
          </div>
          <div className="mt-1 text-xs text-slate-500">Cold-chain monitoring active</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Opening Controls Checklist
          </div>
          <button
            type="button"
            disabled={saving || checklist?.pos_unlocked}
            onClick={verifyAndUnlockAll}
            className="rounded-lg bg-[#0b7b79] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer"
          >
            {checklist?.pos_unlocked ? "POS Unlocked" : "Verify All & Unlock POS"}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Checklist</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 pr-3 font-bold">Action required</th>
                <th className="py-2 text-right font-bold">Sign-off</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="py-3 pr-3 font-semibold text-[#12313d]">{r.label}</td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-3 pr-3 text-slate-600">{r.actionRequired}</td>
                  <td className="py-3 text-right">
                    {r.status !== "DONE" ? (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => markItem(r.key)}
                        className="rounded-lg border border-[#0b7b79] px-3 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white transition-colors cursor-pointer"
                      >
                        Confirm check
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700">Confirmed</span>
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
