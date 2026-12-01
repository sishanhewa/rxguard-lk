"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface TimelineEvent {
  time: string;
  action: string;
  status: string;
}

interface Incident {
  id: string;
  outlet_id: string;
  incident_code: string;
  peak_temp: number;
  configured_max: number;
  affected_units: number;
  status: string;
  timeline: TimelineEvent[];
  disposition_note: string | null;
  resolved_by: string | null;
}

export default function TemperatureIncidentsPage() {
  const supabase = createClient();
  const [incident, setIncident] = useState<Incident | null>(null);
  const [disposition, setDisposition] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase
      .from("temperature_incidents")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    if (data) {
      setIncident(data as Incident);
      setDisposition(data.disposition_note ?? "");
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function resolveIncident(actionType: "RELEASE" | "DISPOSE") {
    if (!incident) return;
    if (!disposition.trim()) {
      setFeedback("Pharmacist must record stability assessment & justification before disposition.");
      return;
    }

    const { data: authRes } = await supabase.auth.getUser();
    const actor = authRes.user?.email ?? "Pharmacist";
    const nextTimeline = [
      ...incident.timeline,
      {
        time: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }),
        action:
          actionType === "RELEASE"
            ? `Stability verified & batch released: ${disposition.trim()}`
            : `Marked for write-off/disposal: ${disposition.trim()}`,
        status: "RESOLVED",
      },
    ];

    const { error } = await supabase
      .from("temperature_incidents")
      .update({
        status: "RESOLVED",
        disposition_note: disposition.trim(),
        resolved_by: actor,
        resolved_at: new Date().toISOString(),
        timeline: nextTimeline,
      })
      .eq("id", incident.id);

    if (error) {
      setFeedback(error.message);
      return;
    }

    if (actionType === "RELEASE") {
      await supabase
        .from("batches")
        .update({ status: "GREEN" })
        .eq("outlet_id", incident.outlet_id)
        .eq("batch_code", "C210");
    }

    await supabase.from("audit_events").insert({
      outlet_id: incident.outlet_id,
      actor_name: actor,
      actor_role: "pharmacist",
      action: "TEMP_INCIDENT_DISPOSITION",
      entity_type: "temperature_incident",
      entity_id: incident.incident_code,
      details: { decision: actionType, note: disposition.trim() },
    });

    setFeedback(`Incident ${incident.incident_code} resolved (${actionType}).`);
    load();
  }

  return (
    <ScreenScaffold
      title="Temperature excursion / corrective action"
      subtitle={`Temperature / Incident ${incident?.incident_code ?? "TC-006"}`}
      pageNumber="18"
      tabs={[
        { label: "Current readings", href: "/temperature" },
        { label: "History", href: "/temperature/history" },
        { label: "10 AM / 7 PM check", href: "/temperature/check" },
        { label: "Incidents", href: "/temperature/incidents", active: true },
      ]}
      workflowNote="Do not automatically release affected medicines when temperature returns to normal. Pharmacist assesses product-specific stability and documents authorized disposition."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Affected fridge</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">FR-02</div>
          <div className="mt-1 text-xs text-rose-700 font-semibold">
            Peak {incident?.peak_temp ?? 9.1} °C
          </div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Configured maximum</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {incident?.configured_max ?? 8.0} °C
          </div>
          <div className="mt-1 text-xs text-slate-500">Cold-chain upper band</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Affected stock</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {incident?.affected_units ?? 14} units
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Status: <StatusBadge status={incident?.status ?? "OPEN"} />
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4 space-y-4">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Excursion Timeline & Corrective Evidence
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#dce7ea] text-slate-500">
              <th className="py-2 pr-3 font-bold">Event time</th>
              <th className="py-2 pr-3 font-bold">Action / evidence</th>
              <th className="py-2 font-bold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(incident?.timeline ?? []).map((ev, i) => (
              <tr key={i}>
                <td className="py-3 pr-3 font-semibold text-[#12313d]">{ev.time}</td>
                <td className="py-3 pr-3">{ev.action}</td>
                <td className="py-3">
                  <StatusBadge status={ev.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {incident?.status !== "RESOLVED" && (
          <div className="border-t border-[#dce7ea] pt-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={disposition}
              onChange={(e) => setDisposition(e.target.value)}
              placeholder="Document pharmacist stability assessment & manufacturer guidance..."
              className="flex-1 min-w-[260px] rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => resolveIncident("DISPOSE")}
              className="rounded-lg border border-rose-300 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
            >
              Hold for Disposal
            </button>
            <button
              type="button"
              onClick={() => resolveIncident("RELEASE")}
              className="rounded-lg bg-[#0b7b79] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              Authorize Stability & Release
            </button>
          </div>
        )}
      </div>
    </ScreenScaffold>
  );
}
