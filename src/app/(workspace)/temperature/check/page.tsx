"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface DeviceRow {
  id: string;
  device_code: string;
  name: string;
  min_temp: number;
  max_temp: number;
  current_temp: number;
}

export default function ConfirmTempCheckPage() {
  const supabase = createClient();
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [slot, setSlot] = useState<"10:00 AM" | "7:00 PM">("7:00 PM");
  const [source, setSource] = useState<"IoT" | "MANUAL_FALLBACK">("IoT");
  const [roomVal, setRoomVal] = useState("25.1");
  const [fr1Val, setFr1Val] = useState("4.6");
  const [fr2Val, setFr2Val] = useState("9.1");
  const [reviewer, setReviewer] = useState("Sanduni Silva");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [{ data: devs }, { data: authRes }] = await Promise.all([
        supabase.from("storage_devices").select("*").order("device_code"),
        supabase.auth.getUser(),
      ]);
      if (devs) {
        setDevices(devs as DeviceRow[]);
        const r = devs.find((d) => d.device_code === "ROOM-01");
        const f1 = devs.find((d) => d.device_code === "FR-01");
        const f2 = devs.find((d) => d.device_code === "FR-02");
        if (r) setRoomVal(String(r.current_temp));
        if (f1) setFr1Val(String(f1.current_temp));
        if (f2) setFr2Val(String(f2.current_temp));
      }
      if (authRes.user?.email) setReviewer(authRes.user.email);
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submitCheck(e: React.FormEvent) {
    e.preventDefault();
    const { data: outletRes } = await supabase.from("outlets").select("id").limit(1).single();
    if (!outletRes) return;

    const rNum = Number(roomVal);
    const f1Num = Number(fr1Val);
    const f2Num = Number(fr2Val);
    const hasAlert = rNum < 15 || rNum > 30 || f1Num < 2 || f1Num > 8 || f2Num < 2 || f2Num > 8;
    const today = new Date().toISOString().slice(0, 10);

    const { error } = await supabase.from("temperature_checks").upsert(
      {
        outlet_id: outletRes.id,
        check_date: today,
        slot,
        room_temp: rNum,
        fr01_temp: f1Num,
        fr02_temp: f2Num,
        source,
        status: hasAlert ? "ALERT" : "DONE",
        reviewer_name: reviewer,
        confirmed_at: new Date().toISOString(),
      },
      { onConflict: "outlet_id,check_date,slot" }
    );

    if (error) {
      setFeedback(error.message);
      return;
    }

    setFeedback(
      hasAlert
        ? "Check saved with ALERT status: Out-of-range reading remains an open excursion incident, not a safe check!"
        : `Scheduled ${slot} temperature check confirmed as DONE.`
    );
  }

  return (
    <ScreenScaffold
      title="Confirm scheduled temperature check"
      subtitle="Temperature / 10:00 AM & 7:00 PM daily review"
      pageNumber="17"
      tabs={[
        { label: "Current readings", href: "/temperature" },
        { label: "History", href: "/temperature/history" },
        { label: "10 AM / 7 PM check", href: "/temperature/check", active: true },
        { label: "Incidents", href: "/temperature/incidents" },
      ]}
      workflowNote="Save check with staff identity and timestamp. Out-of-range reading remains an incident, not a completed safe check. Never overwrite sensor data."
    >
      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <form
          onSubmit={submitCheck}
          className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
        >
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Checkpoint Sign-Off
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Scheduled checkpoint
            </label>
            <select
              value={slot}
              onChange={(e) => setSlot(e.target.value as "10:00 AM" | "7:00 PM")}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            >
              <option value="10:00 AM">10:00 AM (daily recurring)</option>
              <option value="7:00 PM">7:00 PM (daily recurring)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Source</label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as "IoT" | "MANUAL_FALLBACK")}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            >
              <option value="IoT">IoT automatic sensor feed</option>
              <option value="MANUAL_FALLBACK">Manual fallback (sensor offline)</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">Room °C</label>
              <input
                type="number"
                step="0.1"
                value={roomVal}
                onChange={(e) => setRoomVal(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">FR-01 °C</label>
              <input
                type="number"
                step="0.1"
                value={fr1Val}
                onChange={(e) => setFr1Val(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-500 mb-1">FR-02 °C</label>
              <input
                type="number"
                step="0.1"
                value={fr2Val}
                onChange={(e) => setFr2Val(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Reviewer</label>
            <input
              type="text"
              readOnly
              value={reviewer}
              className="w-full rounded-lg border border-[#dce7ea] bg-slate-50 px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
          >
            Save Scheduled Check
          </button>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Storage point</th>
                <th className="py-2 pr-3 font-bold">Reading</th>
                <th className="py-2 pr-3 font-bold">Configured band</th>
                <th className="py-2 font-bold">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {devices.map((d, i) => {
                const val = i === 0 ? Number(fr1Val) : i === 1 ? Number(fr2Val) : Number(roomVal);
                const out = val < d.min_temp || val > d.max_temp;
                return (
                  <tr key={d.id}>
                    <td className="py-3 pr-3 font-semibold text-[#12313d]">{d.name}</td>
                    <td className="py-3 pr-3 font-mono">{val.toFixed(1)} °C</td>
                    <td className="py-3 pr-3 text-slate-600">
                      {d.min_temp}–{d.max_temp} °C
                    </td>
                    <td className="py-3">
                      <StatusBadge status={out ? "ALERT" : "NORMAL"} />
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
