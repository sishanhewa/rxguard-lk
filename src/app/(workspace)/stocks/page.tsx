"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { QuickAddMedicineForm } from "@/components/QuickAddMedicineForm";
import { formatCompactLKR } from "@/lib/format";

interface StockRow {
  id: string;
  batch_code: string;
  qty_on_hand: number;
  cost_per_unit: number;
  expiry_date: string;
  return_cutoff_date: string | null;
  status: string;
  medicine: {
    id: string;
    name: string;
    generic_name: string;
    barcode: string;
    reorder_point: number;
  };
  supplier: { name: string } | null;
}

interface CatalogItem {
  id: string;
  outlet_id: string;
  sku: string;
  name: string;
  generic_name: string;
  category: string;
  is_rx_required: boolean;
  storage_profile: string;
  cost_price: number;
  unit_price: number;
}

export default function StockInventoryPage() {
  const supabase = createClient();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [outletId, setOutletId] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [{ data: batchData }, { data: medData }, { data: outletData }] = await Promise.all([
      supabase
        .from("batches")
        .select(
          "id, batch_code, qty_on_hand, cost_per_unit, expiry_date, return_cutoff_date, status, medicine:medicines(id, name, generic_name, barcode, reorder_point), supplier:suppliers(name)"
        )
        .order("expiry_date", { ascending: true }),
      supabase
        .from("medicines")
        .select(
          "id, outlet_id, sku, name, generic_name, category, is_rx_required, storage_profile, cost_price, unit_price"
        )
        .eq("active", true)
        .order("name"),
      supabase.from("outlets").select("id").limit(1),
    ]);

    if (batchData) setRows(batchData as unknown as StockRow[]);
    if (medData) {
      const list = medData as CatalogItem[];
      setCatalog(list);
      if (list[0]?.outlet_id) setOutletId(list[0].outlet_id);
    }
    if (outletData && outletData[0]?.id) {
      setOutletId((prev) => prev || outletData[0].id);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = rows.filter((r) => {
    if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.medicine?.name.toLowerCase().includes(q) ||
      r.medicine?.generic_name.toLowerCase().includes(q) ||
      r.medicine?.barcode.toLowerCase().includes(q) ||
      r.batch_code.toLowerCase().includes(q) ||
      (r.supplier?.name ?? "").toLowerCase().includes(q)
    );
  });

  const batchQtyByMed = new Map<string, number>();
  for (const r of rows) {
    if (!r.medicine?.id) continue;
    batchQtyByMed.set(
      r.medicine.id,
      (batchQtyByMed.get(r.medicine.id) ?? 0) + r.qty_on_hand
    );
  }

  const zeroStockItems = catalog.filter((m) => {
    const qty = batchQtyByMed.get(m.id) ?? 0;
    if (qty > 0) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      m.name.toLowerCase().includes(q) ||
      m.generic_name.toLowerCase().includes(q) ||
      m.sku.toLowerCase().includes(q)
    );
  });

  const sellableSkus = new Set(
    rows
      .filter((r) => ["GREEN", "YELLOW", "RED"].includes(r.status) && r.qty_on_hand > 0)
      .map((r) => r.medicine?.id)
  ).size;
  const lowStockCount = rows.filter(
    (r) =>
      ["GREEN", "YELLOW", "RED"].includes(r.status) &&
      r.qty_on_hand < (r.medicine?.reorder_point ?? 30)
  ).length;
  const quarantinedUnits = rows
    .filter((r) => ["QUARANTINE", "RECALLED", "EXPIRED", "HOLD"].includes(r.status))
    .reduce((s, r) => s + r.qty_on_hand, 0);
  const totalCost = rows.reduce((s, r) => s + r.qty_on_hand * Number(r.cost_per_unit), 0);

  return (
    <ScreenScaffold
      title="Stock inventory"
      subtitle="Inventory / Batch-level stock and FEFO"
      pageNumber="09"
      tabs={[
        { label: "Inventory", href: "/stocks", active: true },
        { label: "Batch detail", href: "/stocks/batch" },
      ]}
      actions={[{ label: "Receive stock", href: "/invoices/scan", primary: true }]}
      workflowNote="Search by product, generic, barcode, batch or supplier. Register new medicines here or directly during invoice OCR intake before posting GRN stock."
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Sellable SKUs</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{sellableSkus} SKUs</div>
          <div className="mt-1 text-xs text-slate-500">Active eligible catalogue</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Low stock batches</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{lowStockCount}</div>
          <div className="mt-1 text-xs text-slate-500">Below reorder point</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Excluded / quarantined</div>
          <div className="mt-1 text-2xl font-extrabold text-rose-700">
            {quarantinedUnits} units
          </div>
          <div className="mt-1 text-xs text-slate-500">Blocked from POS sale</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Stock cost</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {formatCompactLKR(totalCost)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Batch cost basis</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      {showAddForm && outletId && (
        <QuickAddMedicineForm
          outletId={outletId}
          onCancel={() => setShowAddForm(false)}
          onCreated={(newMed) => {
            setShowAddForm(false);
            setFeedback(
              `Added "${newMed.name}" to catalog (0 units on hand). Scan a supplier invoice on Receive stock to post its first batch.`
            );
            void load();
          }}
        />
      )}

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search medicine, generic, barcode, batch, supplier..."
              className="w-full rounded-lg border border-[#dce7ea] pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[#dce7ea] px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">All statuses</option>
              <option value="GREEN">GREEN</option>
              <option value="YELLOW">YELLOW</option>
              <option value="RED">RED</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="QUARANTINE">QUARANTINE</option>
              <option value="RECALLED">RECALLED</option>
            </select>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              disabled={!outletId}
              className="inline-flex items-center gap-1 rounded-lg border border-[#0b7b79] bg-[#e9f5f4] px-3 py-2 text-xs font-bold text-[#0b7b79] hover:bg-[#d7eeec] disabled:opacity-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              New medicine
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Medicine / SKU</th>
                <th className="py-2 pr-3 font-bold">Batch</th>
                <th className="py-2 pr-3 font-bold">On hand</th>
                <th className="py-2 pr-3 font-bold">Expiry</th>
                <th className="py-2 pr-3 font-bold">Status</th>
                <th className="py-2 text-right font-bold">Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-semibold text-[#12313d]">{r.medicine?.name}</td>
                  <td className="py-2.5 pr-3 font-mono text-slate-600">{r.batch_code}</td>
                  <td className="py-2.5 pr-3 font-bold">{r.qty_on_hand}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{r.expiry_date}</td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-2.5 text-right">
                    <Link
                      href={`/stocks/batch?id=${r.id}`}
                      className="text-[#0b7b79] font-bold hover:underline"
                    >
                      Inspect
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {zeroStockItems.length > 0 && (
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Catalog items with 0 stock ({zeroStockItems.length})
              </div>
              <div className="text-[11px] text-slate-500">
                Registered medicines awaiting incoming delivery or GRN posting.
              </div>
            </div>
            <Link
              href="/invoices/scan"
              className="rounded-lg border border-[#0b7b79] px-3 py-1.5 text-xs font-bold text-[#0b7b79] hover:bg-[#e9f5f4]"
            >
              Scan invoice to stock
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Medicine</th>
                  <th className="py-2 pr-3 font-bold">SKU</th>
                  <th className="py-2 pr-3 font-bold">Rule / Storage</th>
                  <th className="py-2 pr-3 font-bold">Retail LKR</th>
                  <th className="py-2 pr-3 font-bold">Stock</th>
                  <th className="py-2 text-right font-bold">Next step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {zeroStockItems.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-3 font-semibold text-[#12313d]">{m.name}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-600">{m.sku}</td>
                    <td className="py-2.5 pr-3 text-slate-600">
                      {m.is_rx_required ? "RX" : "OTC"} · {m.storage_profile}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {Number(m.unit_price).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 font-bold text-amber-700">0 units</td>
                    <td className="py-2.5 text-right">
                      <Link
                        href="/invoices/scan"
                        className="text-[#0b7b79] font-bold hover:underline"
                      >
                        Receive stock →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </ScreenScaffold>
  );
}
