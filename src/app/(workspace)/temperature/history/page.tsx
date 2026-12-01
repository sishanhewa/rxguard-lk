"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { downloadCSV } from "@/lib/format";

interface CheckHistoryRow {
  id: string;
  check_date: string;
  slot: string;
  room_temp: number;
  fr01_temp: number;
  fr02_temp: number;
  source: string;
  status: string;
  reviewer_name: string | null;
}

export default function TemperatureHistoryPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<CheckHistoryRow[]>([]);
  const [statusFilter, setStatusFilter] = useState("ALL");

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from("temperature_checks")
        .select("*")
        .order("check_date", { ascending: false })
        .order("slot", { ascending: true });
      if (data) setRows(data as CheckHistoryRow[]);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = rows.filter((r) => statusFilter === "ALL" || r.status === statusFilter);
  const doneCount = rows.filter((r) => r.status === "DONE").length;
  const alertCount = rows.filter((r) => r.status === "ALERT" || r.status === "OPEN").length;
  const pct = rows.length > 0 ? ((doneCount / rows.length) * 100).toFixed(1) : "0.0";

  return (
    <ScreenScaffold
      title="Temperature history"
      subtitle="Temperature / Daily 10 AM and 7 PM checkpoints"
      pageNumber="16"
      tabs={[
        { label: "Current readings", href: "/temperature" },
        { label: "History", href: "/temperature/history", active: true },
        { label: "10 AM / 7 PM check", href: "/temperature/check" },
        { label: "Incidents", href: "/temperature/incidents" },
      ]}
      workflowNote="Filter by date, storage point and reading source. Keep original time-stamped sensor readings immutable; manual fallback records actual time and reason, not backdated readings."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Checkpoints logged</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{rows.length}</div>
          <div className="mt-1 text-xs text-slate-500">2 per day schedule</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Confirmed</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {doneCount} / {rows.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">{pct}% completion</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Excursions / Alerts</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">{alertCount}</div>
          <div className="mt-1 text-xs text-slate-500">FR-02 threshold breaches</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4 flex flex-col justify-between">
          <div className="text-xs text-slate-500">Export immutable log</div>
          <button
            type="button"
            onClick={() =>
              downloadCSV(
                "rxguard-temperature-history.csv",
                ["Date", "Slot", "Room C", "FR-01 C", "FR-02 C", "Source", "Status", "Reviewer"],
                filtered.map((r) => [
                  r.check_date,
                  r.slot,
                  r.room_temp,
                  r.fr01_temp,
                  r.fr02_temp,
                  r.source,
                  r.status,
                  r.reviewer_name ?? "",
                ])
              )
            }
            className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0b7b79] px-3 py-1.5 text-xs font-bold text-[#0b7b79] hover:bg-[#e9f5f4] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Checkpoint Audit History
          </span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#dce7ea] px-3 py-1.5 text-xs"
          >
            <option value="ALL">All statuses</option>
            <option value="DONE">DONE</option>
            <option value="ALERT">ALERT</option>
            <option value="OPEN">OPEN</option>
          </select>
        </div>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#dce7ea] text-slate-500">
              <th className="py-2 pr-3 font-bold">Date</th>
              <th className="py-2 pr-3 font-bold">Time</th>
              <th className="py-2 pr-3 font-bold">Room °C</th>
              <th className="py-2 pr-3 font-bold">FR-01 °C</th>
              <th className="py-2 pr-3 font-bold">FR-02 °C</th>
              <th className="py-2 pr-3 font-bold">Source</th>
              <th className="py-2 font-bold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <tr key={r.id}>
                <td className="py-2.5 pr-3 font-semibold">{r.check_date}</td>
                <td className="py-2.5 pr-3">{r.slot}</td>
                <td className="py-2.5 pr-3">{r.room_temp}</td>
                <td className="py-2.5 pr-3">{r.fr01_temp}</td>
                <td className={`py-2.5 pr-3 font-bold ${Number(r.fr02_temp) > 8 ? "text-rose-700" : ""}`}>
                  {r.fr02_temp}
                </td>
                <td className="py-2.5 pr-3 text-slate-500">{r.source}</td>
                <td className="py-2.5">
                  <StatusBadge status={r.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ScreenScaffold>
  );
}
