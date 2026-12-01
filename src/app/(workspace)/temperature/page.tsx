"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { BarChart } from "@/components/BarChart";
import { formatColomboTime } from "@/lib/format";

interface Device {
  id: string;
  outlet_id: string;
  device_code: string;
  name: string;
  min_temp: number;
  max_temp: number;
  current_temp: number;
  last_reading_at: string;
}

interface Reading {
  id: string;
  temperature: number;
  observed_at: string;
}

interface CheckRow {
  id: string;
  check_date: string;
  slot: string;
  room_temp: number;
  fr01_temp: number;
  fr02_temp: number;
  status: string;
}

export default function TemperatureCurrentPage() {
  const supabase = createClient();
  const [devices, setDevices] = useState<Device[]>([]);
  const [fr2Readings, setFr2Readings] = useState<Reading[]>([]);
  const [checks, setChecks] = useState<CheckRow[]>([]);
  const [simulating, setSimulating] = useState(false);

  async function load() {
    const [{ data: devs }, { data: chks }] = await Promise.all([
      supabase.from("storage_devices").select("*").order("device_code"),
      supabase.from("temperature_checks").select("*").order("check_date", { ascending: false }).order("slot", { ascending: true }).limit(2),
    ]);

    if (devs) {
      setDevices(devs as Device[]);
      const fr2 = devs.find((d) => d.device_code === "FR-02");
      if (fr2) {
        const { data: reads } = await supabase
          .from("temperature_readings")
          .select("id, temperature, observed_at")
          .eq("device_id", fr2.id)
          .order("observed_at", { ascending: true })
          .limit(10);
        if (reads) setFr2Readings(reads as Reading[]);
      }
    }
    if (chks) setChecks(chks as CheckRow[]);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function simulateIoTSample() {
    setSimulating(true);
    const fr2 = devices.find((d) => d.device_code === "FR-02");
    if (fr2) {
      const nextTemp = Number((5.2 + Math.random() * 4.5).toFixed(1));
      await supabase.from("temperature_readings").insert({
        outlet_id: fr2.outlet_id,
        device_id: fr2.id,
        temperature: nextTemp,
        source: "IoT",
      });
      await supabase
        .from("storage_devices")
        .update({ current_temp: nextTemp, last_reading_at: new Date().toISOString() })
        .eq("id", fr2.id);
    }
    await load();
    setSimulating(false);
  }

  const room = devices.find((d) => d.device_code === "ROOM-01");
  const fr1 = devices.find((d) => d.device_code === "FR-01");
  const fr2 = devices.find((d) => d.device_code === "FR-02");
  const doneToday = checks.filter((c) => c.status === "DONE").length;

  const chartData = fr2Readings.map((r) => ({
    label: formatColomboTime(r.observed_at),
    value: Number(r.temperature),
    alert: Number(r.temperature) > Number(fr2?.max_temp ?? 8),
  }));

  return (
    <ScreenScaffold
      title="Temperature / current readings"
      subtitle="Cold-chain monitoring / Live IoT sensors & daily review"
      pageNumber="15"
      tabs={[
        { label: "Current readings", href: "/temperature", active: true },
        { label: "History", href: "/temperature/history" },
        { label: "10 AM / 7 PM check", href: "/temperature/check" },
        { label: "Incidents", href: "/temperature/incidents" },
      ]}
      actions={[
        { label: "Log / confirm check", href: "/temperature/check", primary: true },
      ]}
      workflowNote="Continuous IoT readings plus mandatory staff review at 10:00 AM and 7:00 PM every day. Room limits must be configured to product and approved storage requirements."
    >
      <div className="flex justify-end">
        <button
          type="button"
          disabled={simulating}
          onClick={simulateIoTSample}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#0b7b79] bg-white px-3 py-1.5 text-xs font-bold text-[#0b7b79] hover:bg-[#e9f5f4] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${simulating ? "animate-spin" : ""}`} />
          Simulate Live IoT Sensor Ping
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {devices.map((d) => {
          const isAlert = Number(d.current_temp) > Number(d.max_temp) || Number(d.current_temp) < Number(d.min_temp);
          return (
            <div key={d.id} className="rounded-xl border border-[#dce7ea] bg-white p-4">
              <div className="text-xs text-slate-500">{d.name}</div>
              <div className={`mt-1 text-2xl font-extrabold ${isAlert ? "text-rose-700" : "text-[#12313d]"}`}>
                {Number(d.current_temp).toFixed(1)} °C
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {isAlert ? "ALERT" : "NORMAL"} | {d.min_temp}–{d.max_temp} °C
              </div>
            </div>
          );
        })}
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Daily checks</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {doneToday} / {Math.max(2, checks.length)} confirmed
          </div>
          <div className="mt-1 text-xs text-slate-500">10 AM & 7 PM checkpoints</div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Today&apos;s Scheduled Checkpoints
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Date</th>
                <th className="py-2 pr-3 font-bold">Time</th>
                <th className="py-2 pr-3 font-bold">Room / FR-01 / FR-02</th>
                <th className="py-2 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {checks.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-3 font-semibold text-[#12313d]">{c.check_date}</td>
                  <td className="py-3 pr-3">{c.slot}</td>
                  <td className="py-3 pr-3 font-mono text-slate-600">
                    {c.room_temp} / {c.fr01_temp} / {c.fr02_temp} °C
                  </td>
                  <td className="py-3">
                    <StatusBadge status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 text-[11px] text-slate-400">
            Active devices: {room?.device_code}, {fr1?.device_code}, {fr2?.device_code}
          </div>
        </div>

        <div className="xl:col-span-6">
          <BarChart
            title="Fridge 02 | sensor trend (°C) — 8.0 °C threshold"
            data={chartData}
            threshold={8}
            maxValue={10}
          />
        </div>
      </div>
    </ScreenScaffold>
  );
}
