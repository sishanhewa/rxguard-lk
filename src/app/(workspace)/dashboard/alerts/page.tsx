"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface AlertRow {
  id: string;
  outlet_id: string;
  title: string;
  reference_code: string;
  severity: "RED" | "YELLOW";
  due_or_state: string;
  assigned_to: string;
  category: string;
  acknowledged: boolean;
  resolved: boolean;
  resolution_note: string | null;
}

export default function AlertsCentrePage() {
  const supabase = createClient();
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [assignee, setAssignee] = useState("Pharmacist");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function loadAlerts() {
    const { data } = await supabase
      .from("alerts")
      .select("*")
      .order("resolved", { ascending: true })
      .order("severity", { ascending: true });
    if (data) setAlerts(data as AlertRow[]);
  }

  useEffect(() => {
    loadAlerts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function acknowledgeAlert(alert: AlertRow) {
    await supabase
      .from("alerts")
      .update({ acknowledged: true, assigned_to: assignee })
      .eq("id", alert.id);
    setFeedback(`Acknowledged ${alert.title} and assigned to ${assignee}.`);
    loadAlerts();
  }

  async function resolveAlert(alert: AlertRow) {
    if (!note.trim()) {
      setFeedback("Evidence note is required before resolving an alert.");
      return;
    }
    const { data: userData } = await supabase.auth.getUser();
    await supabase
      .from("alerts")
      .update({
        resolved: true,
        due_or_state: "RESOLVED",
        resolution_note: note.trim(),
      })
      .eq("id", alert.id);

    await supabase.from("audit_events").insert({
      outlet_id: alert.outlet_id,
      actor_name: userData.user?.email ?? "Staff",
      actor_role: "pharmacist",
      action: "ALERT_RESOLVED",
      entity_type: "alert",
      entity_id: alert.reference_code,
      details: { title: alert.title, evidence: note.trim() },
    });

    setNote("");
    setSelectedId(null);
    setFeedback(`Resolved ${alert.title} with logged evidence.`);
    loadAlerts();
  }

  const urgentCount = alerts.filter((a) => !a.resolved && a.severity === "RED").length;
  const reviewCount = alerts.filter((a) => !a.resolved && a.severity === "YELLOW").length;
  const resolvedCount = alerts.filter((a) => a.resolved).length;

  return (
    <ScreenScaffold
      title="Alert centre & task queue"
      subtitle="Dashboard / Prioritized operating exceptions"
      pageNumber="37"
      tabs={[
        { label: "Overview", href: "/dashboard" },
        { label: "Opening", href: "/dashboard/opening" },
        { label: "Alerts", href: "/dashboard/alerts", active: true },
      ]}
      workflowNote="Prioritize by safety, return deadlines and stock risk. Acknowledge, assign and resolve with evidence; alerts do not disappear simply because viewed."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Urgent</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">{urgentCount}</div>
          <div className="mt-1 text-xs text-slate-500">Return / cold-chain / recall</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Review</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{reviewCount}</div>
          <div className="mt-1 text-xs text-slate-500">Assigned tasks</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Resolved with evidence</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{resolvedCount}</div>
          <div className="mt-1 text-xs text-slate-500">Audited closures</div>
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
            Operating Exceptions Queue
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500">Assign to:</span>
            <select
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              className="rounded-lg border border-[#dce7ea] px-2.5 py-1 text-xs"
            >
              <option value="Pharmacist">Pharmacist</option>
              <option value="Manager">Manager</option>
              <option value="Stock officer">Stock officer</option>
              <option value="Superintendent">Superintendent</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Alert</th>
                <th className="py-2 pr-3 font-bold">Severity</th>
                <th className="py-2 pr-3 font-bold">Due / state</th>
                <th className="py-2 pr-3 font-bold">Assigned to</th>
                <th className="py-2 text-right font-bold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alerts.map((a) => (
                <tr key={a.id} className={a.resolved ? "opacity-60" : ""}>
                  <td className="py-3 pr-3">
                    <div className="font-semibold text-[#12313d]">{a.title}</div>
                    <div className="text-[11px] text-slate-400">
                      Ref: {a.reference_code} {a.acknowledged ? "• Acknowledged" : ""}
                      {a.resolution_note ? ` • Evidence: ${a.resolution_note}` : ""}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={a.severity} />
                  </td>
                  <td className="py-3 pr-3">
                    <StatusBadge status={a.due_or_state} />
                  </td>
                  <td className="py-3 pr-3 text-slate-600">{a.assigned_to}</td>
                  <td className="py-3 text-right space-x-2">
                    {!a.resolved && (
                      <>
                        <button
                          type="button"
                          onClick={() => acknowledgeAlert(a)}
                          className="rounded border border-[#dce7ea] px-2.5 py-1 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
                        >
                          Acknowledge
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedId(selectedId === a.id ? null : a.id)}
                          className="rounded border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                        >
                          Resolve
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selectedId && (
          <div className="rounded-lg border border-[#dce7ea] bg-slate-50 p-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Enter required verification / resolution evidence..."
              className="flex-1 min-w-[240px] rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                const target = alerts.find((x) => x.id === selectedId);
                if (target) resolveAlert(target);
              }}
              className="rounded-lg bg-[#0b7b79] px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              Confirm Resolution
            </button>
          </div>
        )}
      </div>
    </ScreenScaffold>
  );
}
