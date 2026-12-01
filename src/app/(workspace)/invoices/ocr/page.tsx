"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, FileText, Plus, ZoomIn, ZoomOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { type CatalogMedicine } from "@/lib/ocr/invoice-ocr";
import {
  type StoredInvoicePreview,
  loadInvoicePreview,
} from "@/lib/ocr/preview-store";

interface InvoiceRow {
  id: string;
  outlet_id: string;
  invoice_no: string;
  file_name: string | null;
  ocr_confidence: number;
  amount: number;
  status: string;
}

interface InvoiceLine {
  id: string;
  medicine_id: string;
  medicine_name: string;
  batch_code: string;
  qty: number;
  unit_cost: number;
  expiry_date: string;
  validation_status: string;
  posting_state: string;
}

const MODE_LABELS: Record<StoredInvoicePreview["mode"], string> = {
  PDF_TEXT: "Digital PDF text layer",
  PDF_OCR: "Scanned PDF browser OCR",
  IMAGE_OCR: "Image browser OCR (Tesseract)",
};

function OcrVerifyInner() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const supabase = createClient();

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [medicines, setMedicines] = useState<CatalogMedicine[]>([]);
  const [selected, setSelected] = useState<InvoiceRow | null>(null);
  const [lines, setLines] = useState<InvoiceLine[]>([]);
  const [dirtyIds, setDirtyIds] = useState<Record<string, boolean>>({});
  const [preview, setPreview] = useState<StoredInvoicePreview | null>(null);
  const [zoomed, setZoomed] = useState(false);
  const [showRawText, setShowRawText] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  async function load(targetId?: string | null) {
    const [{ data: invs }, { data: meds }] = await Promise.all([
      supabase
        .from("supplier_invoices")
        .select("id, outlet_id, invoice_no, file_name, ocr_confidence, amount, status")
        .order("created_at", { ascending: false }),
      supabase
        .from("medicines")
        .select("id, name, generic_name, sku, cost_price, unit_price")
        .eq("active", true)
        .order("name"),
    ]);

    setMedicines((meds ?? []) as CatalogMedicine[]);
    const list = (invs ?? []) as InvoiceRow[];
    setInvoices(list);
    const chosen = list.find((i) => i.id === targetId) ?? list[0] ?? null;
    setSelected(chosen);
    setDirtyIds({});

    if (chosen) {
      const [{ data: lData }, cachedPreview] = await Promise.all([
        supabase
          .from("supplier_invoice_lines")
          .select("*")
          .eq("invoice_id", chosen.id)
          .order("medicine_name"),
        loadInvoicePreview(chosen.id),
      ]);
      setLines((lData ?? []) as InvoiceLine[]);
      setPreview(cachedPreview);
    } else {
      setLines([]);
      setPreview(null);
    }
  }

  useEffect(() => {
    void load(idParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam]);

  function editLocalLine(lineId: string, patch: Partial<InvoiceLine>) {
    setLines((prev) => prev.map((l) => (l.id === lineId ? { ...l, ...patch } : l)));
    setDirtyIds((prev) => ({ ...prev, [lineId]: true }));
  }

  async function syncInvoiceAmount(invoiceId: string, updatedLines: InvoiceLine[]) {
    const newTotal =
      Math.round(
        updatedLines.reduce((s, l) => s + Number(l.qty) * Number(l.unit_cost), 0) * 100
      ) / 100;
    await supabase
      .from("supplier_invoices")
      .update({ amount: newTotal })
      .eq("id", invoiceId);
    setSelected((prev) => (prev && prev.id === invoiceId ? { ...prev, amount: newTotal } : prev));
  }

  async function saveLine(line: InvoiceLine, overrideStatus?: "MATCHED" | "REVIEW") {
    if (!selected) return;
    setSavingId(line.id);
    const nextStatus = overrideStatus ?? line.validation_status;

    const { error } = await supabase
      .from("supplier_invoice_lines")
      .update({
        medicine_id: line.medicine_id,
        medicine_name: line.medicine_name,
        batch_code: line.batch_code.trim() || "VERIFY",
        qty: Math.max(1, Math.round(Number(line.qty) || 1)),
        unit_cost: Number(line.unit_cost) || 0,
        expiry_date: line.expiry_date,
        validation_status: nextStatus,
      })
      .eq("id", line.id);

    if (error) {
      setFeedback(`Error updating line: ${error.message}`);
      setSavingId(null);
      return;
    }

    const updatedLines = lines.map((l) =>
      l.id === line.id ? { ...l, validation_status: nextStatus } : l
    );
    setLines(updatedLines);
    setDirtyIds((prev) => {
      const next = { ...prev };
      delete next[line.id];
      return next;
    });
    await syncInvoiceAmount(selected.id, updatedLines);

    setFeedback(`Saved ${line.medicine_name} (${line.batch_code}) — status: ${nextStatus}.`);
    setSavingId(null);
  }

  async function addMissingLine() {
    if (!selected || medicines.length === 0) return;
    const med = medicines[0];
    const { data: inserted, error } = await supabase
      .from("supplier_invoice_lines")
      .insert({
        outlet_id: selected.outlet_id,
        invoice_id: selected.id,
        medicine_id: med.id,
        medicine_name: med.name,
        batch_code: `NEW-${Math.floor(100 + Math.random() * 899)}`,
        qty: 10,
        unit_cost: Number(med.cost_price || 0),
        expiry_date: "2028-06-30",
        validation_status: "REVIEW",
        posting_state: "PENDING",
      })
      .select()
      .single();

    if (error) {
      setFeedback(`Could not add line: ${error.message}`);
      return;
    }

    if (inserted) {
      const nextLines = [...lines, inserted as InvoiceLine];
      setLines(nextLines);
      await syncInvoiceAmount(selected.id, nextLines);
      setFeedback(`Added new line for ${med.name}. Edit details and click Verify Match.`);
    }
  }

  async function verifyAllRemaining() {
    if (!selected) return;
    const toVerify = lines.filter(
      (l) => l.posting_state !== "ACCEPTED" && l.validation_status !== "MATCHED"
    );
    if (toVerify.length === 0) return;

    setSavingId("ALL");
    const ids = toVerify.map((l) => l.id);
    const { error } = await supabase
      .from("supplier_invoice_lines")
      .update({ validation_status: "MATCHED" })
      .in("id", ids);

    if (error) {
      setFeedback(`Error approving lines: ${error.message}`);
      setSavingId(null);
      return;
    }

    setLines((prev) =>
      prev.map((l) => (ids.includes(l.id) ? { ...l, validation_status: "MATCHED" } : l))
    );
    setFeedback(`Approved all ${ids.length} line(s) — ready for Goods Receipt!`);
    setSavingId(null);
  }

  const matchedCount = lines.filter((l) => l.validation_status === "MATCHED").length;
  const exceptionCount = lines.length - matchedCount;

  return (
    <ScreenScaffold
      title="OCR verification & three-way match"
      subtitle={`Invoices / Side-by-side review (${selected?.invoice_no ?? ""})`}
      pageNumber="25"
      tabs={[
        { label: "Invoice list", href: "/invoices" },
        { label: "Scan invoice", href: "/invoices/scan" },
        { label: "OCR review", href: "/invoices/ocr", active: true },
        { label: "Goods receipt", href: "/invoices/grn" },
      ]}
      actions={[
        {
          label: "Proceed to goods receipt",
          href: selected ? `/invoices/grn?invoice=${selected.id}` : "/invoices/grn",
          primary: true,
        },
      ]}
      workflowNote="Compare the scanned invoice on the left with extracted fields on the right. Correct any misread batch, quantity, cost, or expiry inline before posting GRN stock."
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-600">Select invoice:</span>
          <select
            value={selected?.id ?? ""}
            onChange={(e) => void load(e.target.value)}
            className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
          >
            {invoices.map((i) => (
              <option key={i.id} value={i.id}>
                {i.invoice_no} ({i.status})
              </option>
            ))}
          </select>
        </div>
        {selected && (
          <div className="text-xs font-bold text-[#12313d]">
            Invoice Total: LKR {Number(selected.amount || 0).toLocaleString()}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">OCR confidence</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {selected?.ocr_confidence ?? 0}%
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {preview ? MODE_LABELS[preview.mode] : "Browser intake record"}
          </div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Matched lines</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">
            {matchedCount} / {lines.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Ready for GRN posting</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Exceptions</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{exceptionCount}</div>
          <div className="mt-1 text-xs text-slate-500">Held until verified</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Original Document Side-by-Side Preview */}
        <div className="lg:col-span-4 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Original Document
            </div>
            <div className="flex items-center gap-1.5">
              {preview?.rawText && (
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="inline-flex items-center gap-1 rounded border border-[#dce7ea] px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <FileText className="h-3 w-3" />
                  {showRawText ? "Image" : "Text"}
                </button>
              )}
              {preview?.previewDataUrl && !showRawText && (
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="inline-flex items-center gap-1 rounded border border-[#dce7ea] px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  {zoomed ? <ZoomOut className="h-3 w-3" /> : <ZoomIn className="h-3 w-3" />}
                  {zoomed ? "Fit" : "Zoom"}
                </button>
              )}
            </div>
          </div>

          {preview ? (
            showRawText ? (
              <pre className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] text-slate-100 whitespace-pre-wrap">
                {preview.rawText || "No raw OCR text recorded."}
              </pre>
            ) : (
              <div className="max-h-[460px] overflow-auto rounded-lg border border-[#dce7ea] bg-slate-50 p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview.previewDataUrl}
                  alt={preview.fileName}
                  className={zoomed ? "w-[175%] max-w-none rounded" : "w-full rounded"}
                />
              </div>
            )
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-xs text-slate-500 space-y-1">
              <div className="font-semibold text-[#12313d]">
                {selected?.file_name ?? "No local image cached"}
              </div>
              <div>
                Side-by-side image previews are stored locally in the uploading browser. Compare
                against the paper invoice or upload a fresh scan on <strong>Scan invoice</strong>.
              </div>
            </div>
          )}
        </div>

        {/* Right: Editable Three-Way Match Lines */}
        <div className="lg:col-span-8 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Editable Extracted Lines
            </div>
            <div className="flex items-center gap-2">
              {exceptionCount > 0 && (
                <button
                  type="button"
                  disabled={savingId === "ALL"}
                  onClick={() => void verifyAllRemaining()}
                  className="inline-flex items-center gap-1 rounded-md bg-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer"
                >
                  <Check className="h-3 w-3" />
                  Verify All ({exceptionCount})
                </button>
              )}
              <button
                type="button"
                onClick={addMissingLine}
                disabled={!selected || medicines.length === 0}
                className="inline-flex items-center gap-1 rounded-md border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#e9f5f4] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add missing line
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {lines.map((l, idx) => {
              const isDirty = Boolean(dirtyIds[l.id]);
              const isPosted = l.posting_state === "ACCEPTED";
              return (
                <div
                  key={l.id}
                  className="rounded-lg border border-[#dce7ea] bg-slate-50/60 p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-[10px] font-bold text-slate-500">
                        LINE {idx + 1} · Line total: LKR{" "}
                        {(Number(l.qty) * Number(l.unit_cost)).toLocaleString()}
                      </div>
                      <select
                        disabled={isPosted}
                        value={l.medicine_id}
                        onChange={(e) => {
                          const chosen = medicines.find((m) => m.id === e.target.value);
                          if (chosen) {
                            editLocalLine(l.id, {
                              medicine_id: chosen.id,
                              medicine_name: chosen.name,
                            });
                          }
                        }}
                        className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1.5 text-xs font-semibold text-[#12313d] disabled:bg-slate-100"
                      >
                        {medicines.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <StatusBadge status={isPosted ? "POSTED" : l.validation_status} />
                      {!isPosted && isDirty && (
                        <button
                          type="button"
                          disabled={savingId === l.id}
                          onClick={() => void saveLine(l)}
                          className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          <Check className="h-3 w-3" />
                          Save
                        </button>
                      )}
                      {!isPosted && (
                        <button
                          type="button"
                          disabled={savingId === l.id}
                          onClick={() =>
                            void saveLine(
                              l,
                              l.validation_status === "MATCHED" ? "REVIEW" : "MATCHED"
                            )
                          }
                          className="rounded border border-[#0b7b79] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                        >
                          {l.validation_status === "MATCHED" ? "Unmatch" : "Verify Match"}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Batch
                      </label>
                      <input
                        type="text"
                        disabled={isPosted}
                        value={l.batch_code}
                        onChange={(e) => editLocalLine(l.id, { batch_code: e.target.value })}
                        className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs font-mono disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Qty
                      </label>
                      <input
                        type="number"
                        min={1}
                        disabled={isPosted}
                        value={l.qty}
                        onChange={(e) =>
                          editLocalLine(l.id, {
                            qty: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Unit Cost LKR
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        disabled={isPosted}
                        value={l.unit_cost}
                        onChange={(e) =>
                          editLocalLine(l.id, {
                            unit_cost: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Expiry
                      </label>
                      <input
                        type="date"
                        disabled={isPosted}
                        value={l.expiry_date}
                        onChange={(e) => editLocalLine(l.id, { expiry_date: e.target.value })}
                        className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs disabled:bg-slate-100"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ScreenScaffold>
  );
}

export default function OcrVerifyPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading OCR match...</div>}>
      <OcrVerifyInner />
    </Suspense>
  );
}
