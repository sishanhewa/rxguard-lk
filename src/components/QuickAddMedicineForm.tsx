"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CatalogMedicine } from "@/lib/ocr/invoice-ocr";

interface QuickAddMedicineFormProps {
  outletId: string;
  defaultSupplierId?: string;
  initialName?: string;
  initialCost?: number;
  submitLabel?: string;
  onCreated: (med: CatalogMedicine) => void;
  onCancel: () => void;
}

const CATEGORIES = [
  "General Pharmacy",
  "Analgesic / OTC",
  "Antibiotic / RX",
  "Biologic / Cold-chain",
  "Cardiovascular / RX",
  "Controlled / RX",
  "Hydration / OTC",
  "Supplement / OTC",
  "Syrup / OTC",
];

export function QuickAddMedicineForm({
  outletId,
  defaultSupplierId,
  initialName = "",
  initialCost = 0,
  submitLabel = "Save to Catalog",
  onCreated,
  onCancel,
}: QuickAddMedicineFormProps) {
  const supabase = createClient();

  const cleanedInitial = initialName.replace(/,\s*1\s*[xX×]\s*1\b/g, "").trim();
  const initialRetail =
    initialCost > 0 ? Math.round(initialCost * 1.25 * 100) / 100 : 120;

  const [name, setName] = useState(cleanedInitial);
  const [genericName, setGenericName] = useState(cleanedInitial);
  const [category, setCategory] = useState("General Pharmacy");
  const [costPrice, setCostPrice] = useState<number>(initialCost);
  const [unitPrice, setUnitPrice] = useState<number>(initialRetail);
  const [dispensingRule, setDispensingRule] = useState<"OTC" | "RX" | "CONTROLLED">("OTC");
  const [storageProfile, setStorageProfile] = useState<"room" | "fridge">("room");
  const [barcode, setBarcode] = useState("");
  const [nmraRef, setNmraRef] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    if (!name.trim()) {
      setError("Medicine name is required.");
      return;
    }
    setSaving(true);
    setError(null);

    const rand = Math.floor(1000 + Math.random() * 8999);
    const { data: inserted, error: medErr } = await supabase
      .from("medicines")
      .insert({
        outlet_id: outletId,
        sku: `SKU-CAT-${rand}`,
        name: name.trim(),
        generic_name: genericName.trim() || name.trim(),
        barcode: barcode.trim() || `890${rand}${Math.floor(100 + Math.random() * 899)}`,
        category,
        is_rx_required: dispensingRule === "RX" || dispensingRule === "CONTROLLED",
        is_controlled: dispensingRule === "CONTROLLED",
        nmra_ref: nmraRef.trim() || `NMRA-${rand}`,
        storage_profile: storageProfile,
        cost_price: Math.max(0, Number(costPrice) || 0),
        unit_price: Math.max(0, Number(unitPrice) || 0),
        default_supplier_id: defaultSupplierId || null,
        active: true,
      })
      .select("id, name, generic_name, sku, cost_price, unit_price")
      .single();

    if (medErr || !inserted) {
      setError(medErr?.message ?? "Could not create medicine in catalog.");
      setSaving(false);
      return;
    }

    setSaving(false);
    onCreated(inserted as CatalogMedicine);
  }

  return (
    <div className="rounded-lg border border-[#0b7b79]/40 bg-white p-3 space-y-2.5 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wide text-[#0b7b79]">
          Add New Medicine to Catalog
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
        >
          Cancel
        </button>
      </div>

      {error && (
        <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Brand / Medicine Name *
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Adoxa 100mg Tablets"
            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs font-semibold"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Generic / Strength
          </label>
          <input
            type="text"
            value={genericName}
            onChange={(e) => setGenericName(e.target.value)}
            placeholder="e.g. Doxycycline 100mg"
            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Cost LKR
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={costPrice}
            onChange={(e) => {
              const nextCost = Math.max(0, Number(e.target.value) || 0);
              setCostPrice(nextCost);
              if (nextCost > 0) {
                setUnitPrice(Math.round(nextCost * 1.25 * 100) / 100);
              }
            }}
            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Retail Price LKR *
          </label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={unitPrice}
            onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))}
            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs font-semibold"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Dispensing Rule
          </label>
          <select
            value={dispensingRule}
            onChange={(e) => {
              const v = e.target.value as "OTC" | "RX" | "CONTROLLED";
              setDispensingRule(v);
              if (v === "CONTROLLED") setCategory("Controlled / RX");
            }}
            className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs font-semibold"
          >
            <option value="OTC">OTC (Counter)</option>
            <option value="RX">RX (Prescription)</option>
            <option value="CONTROLLED">Controlled (Sched. III)</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Storage
          </label>
          <select
            value={storageProfile}
            onChange={(e) => {
              const v = e.target.value as "room" | "fridge";
              setStorageProfile(v);
              if (v === "fridge") setCategory("Biologic / Cold-chain");
            }}
            className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs font-semibold"
          >
            <option value="room">Room (15–30 °C)</option>
            <option value="fridge">Fridge (2–8 °C)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            Barcode (optional)
          </label>
          <input
            type="text"
            value={barcode}
            onChange={(e) => setBarcode(e.target.value)}
            placeholder="Auto if blank"
            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs font-mono"
          />
        </div>
        <div>
          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
            NMRA Ref (optional)
          </label>
          <input
            type="text"
            value={nmraRef}
            onChange={(e) => setNmraRef(e.target.value)}
            placeholder="Auto if blank"
            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs font-mono"
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-[#dce7ea] px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="rounded bg-[#0b7b79] px-3 py-1 text-xs font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Saving..." : submitLabel}
        </button>
      </div>
    </div>
  );
}
