"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface PartnerStockRow {
  id: string;
  outlet_id: string;
  partner_id: string;
  medicine_name: string;
  available_qty: number;
  updated_label: string;
  status: string;
  partner: {
    id: string;
    name: string;
    distance_km: number;
  };
}

export default function PartnerNetworkPage() {
  const supabase = createClient();
  const router = useRouter();
  const [rows, setRows] = useState<PartnerStockRow[]>([]);
  const [outletsCount, setOutletsCount] = useState(6);
  const [reqCount, setReqCount] = useState(1);
  const [acceptedCount, setAcceptedCount] = useState(1);
  const [searchMed, setSearchMed] = useState("Alprazolam 0.5 mg (Schedule III)");
  const [qtyWanted, setQtyWanted] = useState("2");
  const [maxRadius, setMaxRadius] = useState("5");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [{ data: ps }, { data: po }, { data: res }] = await Promise.all([
        supabase.from("partner_stock").select("*, partner:partner_outlets(id, name, distance_km)"),
        supabase.from("partner_outlets").select("id"),
        supabase.from("partner_reservations").select("status"),
      ]);
      if (ps) setRows(ps as unknown as PartnerStockRow[]);
      if (po) setOutletsCount(po.length);
      if (res) {
        setReqCount(res.length);
        setAcceptedCount(res.filter((r) => r.status === "ACCEPTED" || r.status === "COMPLETED").length);
      }
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = rows.filter((r) => {
    const q = searchMed.trim().toLowerCase();
    const matchesMed = !q || r.medicine_name.toLowerCase().includes(q);
    const withinRadius = Number(r.partner?.distance_km ?? 99) <= (Number(maxRadius) || 10);
    return matchesMed && withinRadius;
  });

  async function reserveAtPartner(row: PartnerStockRow) {
    const qty = Math.max(1, Number(qtyWanted) || 1);
    if (row.available_qty < qty) {
      setFeedback(`Partner ${row.partner.name} only has ${row.available_qty} units.`);
      return;
    }
    const ref = `RSV-${Math.floor(100 + Math.random() * 899)}`;
    const { data: created, error } = await supabase
      .from("partner_reservations")
      .insert({
        outlet_id: row.outlet_id,
        reservation_ref: ref,
        partner_id: row.partner.id,
        partner_name: row.partner.name,
        medicine_name: row.medicine_name,
        qty,
        hold_minutes: 60,
        status: "ACCEPTED",
      })
      .select()
      .single();

    if (error) {
      setFeedback(error.message);
      return;
    }
    router.push(`/network/reservation?id=${created.id}`);
  }

  return (
    <ScreenScaffold
      title="Partner pharmacy stock network"
      subtitle="Network / Nearby partner availability (fictional outlets)"
      pageNumber="32"
      tabs={[
        { label: "Partner search", href: "/network", active: true },
        { label: "Reservation", href: "/network/reservation" },
      ]}
      workflowNote="Only eligible stock, quantity and distance visible; no supplier cost, retail price or patient data shared across outlets."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Connected outlets</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{outletsCount}</div>
          <div className="mt-1 text-xs text-slate-500">Local partner cluster</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Requests logged</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{reqCount}</div>
          <div className="mt-1 text-xs text-slate-500">Reservations / referrals</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Accepted</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{acceptedCount}</div>
          <div className="mt-1 text-xs text-slate-500">
            {reqCount > 0 ? Math.round((acceptedCount / reqCount) * 100) : 100}% acceptance
          </div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Availability Search
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Medicine search</label>
            <input
              type="text"
              value={searchMed}
              onChange={(e) => setSearchMed(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Requested quantity
            </label>
            <input
              type="number"
              min={1}
              value={qtyWanted}
              onChange={(e) => setQtyWanted(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Radius (km)</label>
            <input
              type="number"
              min={1}
              value={maxRadius}
              onChange={(e) => setMaxRadius(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Partner outlet</th>
                <th className="py-2 pr-3 font-bold">Medicine</th>
                <th className="py-2 pr-3 font-bold">Distance</th>
                <th className="py-2 pr-3 font-bold">Available qty</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 text-right font-bold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td className="py-2.5 pr-3 font-bold text-[#12313d]">{r.partner?.name}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{r.medicine_name}</td>
                  <td className="py-2.5 pr-3">{r.partner?.distance_km} km</td>
                  <td className="py-2.5 pr-3 font-semibold">{r.available_qty}</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-2.5 text-right">
                    {r.available_qty > 0 && (
                      <button
                        type="button"
                        onClick={() => reserveAtPartner(r)}
                        className="rounded border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                      >
                        Reserve
                      </button>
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
