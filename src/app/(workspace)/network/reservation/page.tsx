"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatColomboDateTime } from "@/lib/format";

interface ReservationRow {
  id: string;
  reservation_ref: string;
  partner_name: string;
  medicine_name: string;
  qty: number;
  hold_minutes: number;
  status: string;
  expires_at: string;
  created_at: string;
}

function ReservationInner() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const supabase = createClient();

  const [list, setList] = useState<ReservationRow[]>([]);
  const [selected, setSelected] = useState<ReservationRow | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetId?: string | null) {
    const { data } = await supabase
      .from("partner_reservations")
      .select("*")
      .order("created_at", { ascending: false });
    const rows = (data ?? []) as ReservationRow[];
    setList(rows);
    setSelected(rows.find((r) => r.id === targetId) ?? rows[0] ?? null);
  }

  useEffect(() => {
    load(idParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam]);

  async function updateStatus(nextStatus: "COMPLETED" | "RELEASED") {
    if (!selected) return;
    await supabase
      .from("partner_reservations")
      .update({ status: nextStatus })
      .eq("id", selected.id);
    setFeedback(`Reservation ${selected.reservation_ref} marked ${nextStatus}.`);
    load(selected.id);
  }

  return (
    <ScreenScaffold
      title="Partner reservation / referral"
      subtitle={`Network / Request ${selected?.reservation_ref ?? "RSV-008"}`}
      pageNumber="33"
      tabs={[
        { label: "Partner search", href: "/network" },
        { label: "Reservation", href: "/network/reservation", active: true },
      ]}
      workflowNote="Accepted stock is reserved for agreed period; release on timeout. Customer attends partner pharmacy, where normal checks and local billing apply; no cross-outlet customer data."
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-slate-600">Select reservation:</span>
        <select
          value={selected?.id ?? ""}
          onChange={(e) => load(e.target.value)}
          className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          {list.map((r) => (
            <option key={r.id} value={r.id}>
              {r.reservation_ref} — {r.partner_name} ({r.status})
            </option>
          ))}
        </select>
        {selected && <StatusBadge status={selected.status} />}
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-2.5 text-xs">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Reservation Summary
            </div>
            <div>
              <span className="text-slate-500">Partner:</span>{" "}
              <span className="font-bold">{selected.partner_name}</span>
            </div>
            <div>
              <span className="text-slate-500">Medicine / qty:</span>{" "}
              <span className="font-semibold">
                {selected.medicine_name} / {selected.qty}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Reference:</span>{" "}
              <span className="font-mono font-bold">{selected.reservation_ref}</span>
            </div>
            <div>
              <span className="text-slate-500">Hold period:</span>{" "}
              <span>{selected.hold_minutes} minutes</span>
            </div>
            {selected.status === "ACCEPTED" && (
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => updateStatus("COMPLETED")}
                  className="flex-1 rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Confirm Collection
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus("RELEASED")}
                  className="flex-1 rounded-lg border border-rose-300 py-2 text-xs font-bold text-rose-700 cursor-pointer"
                >
                  Release Hold
                </button>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Stage</th>
                  <th className="py-2 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 pr-3 font-semibold text-[#12313d]">Request sent</td>
                  <td className="py-3">{formatColomboDateTime(selected.created_at)}</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-semibold">Partner response</td>
                  <td className="py-3">
                    <StatusBadge status={selected.status} />
                  </td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-semibold">Hold expires</td>
                  <td className="py-3">{formatColomboDateTime(selected.expires_at)}</td>
                </tr>
                <tr>
                  <td className="py-3 pr-3 font-semibold">Customer collection</td>
                  <td className="py-3 text-slate-600">
                    {selected.status === "COMPLETED"
                      ? "Collected at partner outlet"
                      : selected.status === "RELEASED"
                      ? "Hold released back to partner stock"
                      : "Pending; original prescription required at partner counter"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ScreenScaffold>
  );
}

export default function PartnerReservationPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading reservation...</div>}>
      <ReservationInner />
    </Suspense>
  );
}
