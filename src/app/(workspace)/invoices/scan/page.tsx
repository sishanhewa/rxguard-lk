"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, Loader2, Plus, Sparkles, Trash2, UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import {
  type CatalogMedicine,
  type OcrExtractionResult,
  type OcrProgressUpdate,
  type ParsedInvoiceLine,
  generateSampleInvoiceImageFile,
  runClientInvoiceOcr,
} from "@/lib/ocr/invoice-ocr";
import { saveInvoicePreview } from "@/lib/ocr/preview-store";

interface SupplierOption {
  id: string;
  outlet_id: string;
  name: string;
}

interface DraftInvoiceLine extends ParsedInvoiceLine {
  newName: string;
  newRetailPrice: number;
  newRule: "OTC" | "RX" | "CONTROLLED";
  newStorage: "room" | "fridge";
}

const MODE_LABELS: Record<OcrExtractionResult["mode"], string> = {
  PDF_TEXT: "Digital PDF Text (Zero-API)",
  PDF_OCR: "Scanned PDF → Browser OCR",
  IMAGE_OCR: "Image → Browser OCR (Tesseract)",
};

function cleanDisplayMedicineName(raw: string): string {
  return raw.replace(/,\s*1\s*[xX×]\s*1\b/g, "").trim();
}

function defaultRetailFromCost(cost: number): number {
  return cost > 0 ? Math.round(cost * 1.25 * 100) / 100 : 120;
}

function toDraftLines(lines: ParsedInvoiceLine[]): DraftInvoiceLine[] {
  return lines.map((l) => {
    const clean = cleanDisplayMedicineName(l.detectedText) || l.medicineName || "New Medicine";
    return {
      ...l,
      newName: clean,
      newRetailPrice: defaultRetailFromCost(l.unitCost),
      newRule: "OTC",
      newStorage: "room",
    };
  });
}

export default function ScanInvoicePage() {
  const supabase = createClient();
  const router = useRouter();

  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [medicines, setMedicines] = useState<CatalogMedicine[]>([]);
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState(`INV-${Math.floor(200 + Math.random() * 799)}`);
  const [fileName, setFileName] = useState("No file selected yet");
  const [mimeType, setMimeType] = useState("image/png");

  const [extracting, setExtracting] = useState(false);
  const [ocrProgress, setOcrProgress] = useState<OcrProgressUpdate | null>(null);
  const [ocrResult, setOcrResult] = useState<OcrExtractionResult | null>(null);
  const [draftLines, setDraftLines] = useState<DraftInvoiceLine[]>([]);
  const [showRawText, setShowRawText] = useState(false);

  const [savingMode, setSavingMode] = useState<"REVIEW" | "STOCK" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const [{ data: sups }, { data: meds }] = await Promise.all([
        supabase.from("suppliers").select("id, outlet_id, name").order("code"),
        supabase
          .from("medicines")
          .select("id, name, generic_name, sku, cost_price, unit_price")
          .eq("active", true)
          .order("name"),
      ]);
      if (sups && sups.length > 0) {
        setSuppliers(sups as SupplierOption[]);
        setSupplierId(sups[0].id);
      }
      if (meds) {
        setMedicines(meds as CatalogMedicine[]);
      }
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function processFile(file: File) {
    if (medicines.length === 0) {
      setError("Catalog medicines are still loading — please wait a second and try again.");
      return;
    }
    setError(null);
    setExtracting(true);
    setFileName(file.name);
    setMimeType(file.type || "application/octet-stream");
    setOcrProgress({ stage: "Starting client-side extraction...", progress: 4 });

    try {
      const res = await runClientInvoiceOcr(
        file,
        medicines,
        setOcrProgress,
        suppliers.map((s) => ({ id: s.id, name: s.name }))
      );
      setOcrResult(res);
      setDraftLines(toDraftLines(res.lines));
      if (res.detectedInvoiceNo) {
        setInvoiceNo(res.detectedInvoiceNo);
      }
      if (res.detectedSupplierId) {
        setSupplierId(res.detectedSupplierId);
      } else {
        const lowerRaw = res.rawText.toLowerCase();
        const matchedSupplier = suppliers.find((s) => {
          const coreName = s.name.split("(")[0].trim().toLowerCase();
          return coreName.length >= 4 && lowerRaw.includes(coreName);
        });
        if (matchedSupplier) {
          setSupplierId(matchedSupplier.id);
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to run client-side OCR";
      setError(message);
    } finally {
      setExtracting(false);
    }
  }

  async function handleGenerateAndScanSample() {
    if (medicines.length === 0) return;
    const sup = suppliers.find((s) => s.id === supplierId);
    const sampleInv = `INV-${Math.floor(300 + Math.random() * 699)}`;
    setInvoiceNo(sampleInv);
    const sampleFile = await generateSampleInvoiceImageFile(
      medicines,
      sup?.name ?? "Lanka Pharma Distributors",
      sampleInv
    );
    await processFile(sampleFile);
  }

  function updateDraftLine(localId: string, patch: Partial<DraftInvoiceLine>) {
    setDraftLines((prev) =>
      prev.map((l) => (l.localId === localId ? { ...l, ...patch } : l))
    );
  }

  function addBlankLine() {
    const firstMed = medicines[0];
    if (!firstMed) return;
    const cost = Number(firstMed.cost_price || 0);
    setDraftLines((prev) => [
      ...prev,
      {
        localId: `manual-${Date.now()}`,
        rawLine: "Manual addition",
        detectedText: firstMed.name,
        medicineId: firstMed.id,
        medicineName: firstMed.name,
        matchedScore: 100,
        batchCode: `NEW-${Math.floor(100 + Math.random() * 899)}`,
        qty: 20,
        unitCost: cost,
        expiryDate: "2028-06-30",
        validationStatus: "REVIEW",
        note: "Added manually",
        newName: firstMed.name,
        newRetailPrice: defaultRetailFromCost(cost),
        newRule: "OTC",
        newStorage: "room",
      },
    ]);
  }

  function removeDraftLine(localId: string) {
    setDraftLines((prev) => prev.filter((l) => l.localId !== localId));
  }

  const activeSupplier = suppliers.find((s) => s.id === supplierId) ?? suppliers[0];
  const totalDraftAmount = draftLines.reduce((s, l) => s + l.qty * l.unitCost, 0);
  const newMedicineCount = draftLines.filter((l) => !l.medicineId).length;

  /**
   * Auto-creates any unmapped medicines in Supabase catalog in one pass, saves the invoice,
   * and either opens /invoices/ocr for review OR approves + posts verified stock directly.
   */
  async function handleSaveInvoice({ postStraightToStock }: { postStraightToStock: boolean }) {
    if (!activeSupplier || !invoiceNo.trim()) return;
    if (draftLines.length === 0) {
      setError("Upload an invoice or add at least one medicine line before saving.");
      return;
    }

    const emptyNewName = draftLines.find((l) => !l.medicineId && !l.newName.trim());
    if (emptyNewName) {
      setError("Every new medicine line needs a name before saving.");
      return;
    }

    setSavingMode(postStraightToStock ? "STOCK" : "REVIEW");
    setError(null);

    try {
      // 1. Batch-create any unlisted medicines automatically (deduplicated by lowercased name)
      const createdByKey = new Map<string, CatalogMedicine>();
      const resolvedLines: DraftInvoiceLine[] = [];

      for (const l of draftLines) {
        if (l.medicineId) {
          resolvedLines.push(l);
          continue;
        }

        const key = l.newName.trim().toLowerCase();
        const existingExistingCatalog = medicines.find(
          (m) => m.name.trim().toLowerCase() === key
        );
        if (existingExistingCatalog) {
          resolvedLines.push({
            ...l,
            medicineId: existingExistingCatalog.id,
            medicineName: existingExistingCatalog.name,
          });
          continue;
        }

        let created = createdByKey.get(key);
        if (!created) {
          const rand = Math.floor(1000 + Math.random() * 8999);
          const cleanName = l.newName.trim();
          const { data: medRow, error: medErr } = await supabase
            .from("medicines")
            .insert({
              outlet_id: activeSupplier.outlet_id,
              sku: `SKU-OCR-${rand}`,
              name: cleanName,
              generic_name: cleanName,
              barcode: `890${rand}${Math.floor(100 + Math.random() * 899)}`,
              category:
                l.newStorage === "fridge"
                  ? "Biologic / Cold-chain"
                  : l.newRule === "CONTROLLED"
                    ? "Controlled / RX"
                    : l.newRule === "RX"
                      ? "Antibiotic / RX"
                      : "General Pharmacy",
              is_rx_required: l.newRule === "RX" || l.newRule === "CONTROLLED",
              is_controlled: l.newRule === "CONTROLLED",
              nmra_ref: `NMRA-${rand}`,
              storage_profile: l.newStorage,
              cost_price: Math.max(0, Number(l.unitCost) || 0),
              unit_price: Math.max(0, Number(l.newRetailPrice) || defaultRetailFromCost(l.unitCost)),
              default_supplier_id: activeSupplier.id,
              active: true,
            })
            .select("id, name, generic_name, sku, cost_price, unit_price")
            .single();

          if (medErr || !medRow) {
            setError(medErr?.message ?? `Failed to auto-create "${cleanName}" in catalog.`);
            setSavingMode(null);
            return;
          }
          created = medRow as CatalogMedicine;
          createdByKey.set(key, created);
        }

        resolvedLines.push({
          ...l,
          medicineId: created.id,
          medicineName: created.name,
        });
      }

      if (createdByKey.size > 0) {
        setMedicines((prev) => [...prev, ...Array.from(createdByKey.values())]);
      }

      // 2. Save invoice header (duplicate check preserved)
      const roundedAmount = Math.round(totalDraftAmount * 100) / 100;
      const { data: inv, error: invErr } = await supabase
        .from("supplier_invoices")
        .insert({
          outlet_id: activeSupplier.outlet_id,
          invoice_no: invoiceNo.trim(),
          supplier_id: activeSupplier.id,
          amount: roundedAmount > 0 ? roundedAmount : 0,
          file_name: fileName,
          checksum: ocrResult?.checksum ?? `manual:${fileName}-${invoiceNo.trim()}`,
          ocr_confidence: ocrResult ? ocrResult.confidence : 100,
          status: postStraightToStock ? "MATCHED" : "REVIEW",
        })
        .select()
        .single();

      if (invErr || !inv) {
        setError(
          invErr?.message.includes("duplicate")
            ? `Duplicate invoice number detected (${invoiceNo}): blocked before posting!`
            : invErr?.message ?? "Failed to save invoice."
        );
        setSavingMode(null);
        return;
      }

      // 3. Insert invoice lines (all marked MATCHED if posting straight to stock)
      const { error: linesErr } = await supabase.from("supplier_invoice_lines").insert(
        resolvedLines.map((l) => ({
          outlet_id: activeSupplier.outlet_id,
          invoice_id: inv.id,
          medicine_id: l.medicineId,
          medicine_name: l.medicineName,
          batch_code: l.batchCode.trim() || "VERIFY",
          qty: Math.max(1, Math.round(l.qty)),
          unit_cost: Number(l.unitCost) || 0,
          expiry_date: l.expiryDate || "2028-06-30",
          validation_status: postStraightToStock ? "MATCHED" : l.validationStatus,
          posting_state: "PENDING",
        }))
      );

      if (linesErr) {
        setError(linesErr.message);
        setSavingMode(null);
        return;
      }

      if (ocrResult?.previewDataUrl) {
        await saveInvoicePreview({
          key: inv.id,
          fileName,
          mimeType,
          previewDataUrl: ocrResult.previewDataUrl,
          rawText: ocrResult.rawText,
          mode: ocrResult.mode,
          confidence: ocrResult.confidence,
          createdAt: Date.now(),
        });
      }

      // 4. Optional 1-click direct stock posting via post_goods_receipt RPC
      if (postStraightToStock) {
        const grnNo = `GRN-${Math.floor(1000 + Math.random() * 8999)}`;
        const { error: grnErr } = await supabase.rpc("post_goods_receipt", {
          p_invoice_id: inv.id,
          p_grn_no: grnNo,
        });
        if (grnErr) {
          setError(`Invoice saved, but GRN posting failed: ${grnErr.message}`);
          router.push(`/invoices/grn?invoice=${inv.id}`);
          return;
        }
        router.push(`/invoices/grn?invoice=${inv.id}`);
      } else {
        router.push(`/invoices/ocr?id=${inv.id}`);
      }
    } finally {
      setSavingMode(null);
    }
  }

  return (
    <ScreenScaffold
      title="Scan / upload supplier invoice"
      subtitle="Invoices / Fast OCR intake & 1-click catalog stock"
      pageNumber="24"
      tabs={[
        { label: "Invoice list", href: "/invoices" },
        { label: "Scan invoice", href: "/invoices/scan", active: true },
        { label: "OCR review", href: "/invoices/ocr" },
        { label: "Goods receipt", href: "/invoices/grn" },
      ]}
      workflowNote="New medicines not yet in your catalog auto-create when you save—no per-row popup clicking needed. Use Approve & Post Straight to Stock for 1-click stocking."
    >
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSaveInvoice({ postStraightToStock: true });
          }}
          className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              1. Upload & Extract in Browser
            </div>
            <button
              type="button"
              disabled={extracting || medicines.length === 0}
              onClick={handleGenerateAndScanSample}
              className="inline-flex items-center gap-1 rounded-md border border-[#0b7b79]/40 bg-[#e9f5f4] px-2 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#d7eeec] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-3 w-3" />
              Test with sample PNG
            </button>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">
              Select PDF or invoice photo
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-dashed border-[#0b7b79] bg-[#e9f5f4]/50 px-3 py-3 text-xs cursor-pointer hover:bg-[#e9f5f4]">
              <UploadCloud className="h-4 w-4 text-[#0b7b79] shrink-0" />
              <span className="truncate font-semibold text-[#12313d]">{fileName}</span>
              <input
                type="file"
                accept=".pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void processFile(f);
                }}
              />
            </label>
          </div>

          {extracting && ocrProgress && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-teal-900">
                <span className="flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0b7b79]" />
                  {ocrProgress.stage}
                </span>
                <span>{ocrProgress.progress}%</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-teal-100 overflow-hidden">
                <div
                  className="h-full bg-[#0b7b79] transition-all duration-200"
                  style={{ width: `${ocrProgress.progress}%` }}
                />
              </div>
            </div>
          )}

          {ocrResult && !extracting && (
            <div className="rounded-lg border border-[#dce7ea] bg-slate-50 p-2.5 text-[11px] space-y-1.5">
              <div className="flex items-center justify-between font-bold text-[#12313d]">
                <span>{MODE_LABELS[ocrResult.mode]}</span>
                <span className="text-[#0b7b79]">{ocrResult.confidence}% confidence</span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1">
                {ocrResult.parserSource === "GEMINI_AI" || ocrResult.parserSource === "GROQ_AI" ? (
                  <span
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                      ocrResult.parserSource === "GROQ_AI"
                        ? "bg-sky-50 border-sky-200 text-sky-800"
                        : "bg-emerald-50 border-emerald-200 text-emerald-800"
                    }`}
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    {ocrResult.parserSource === "GROQ_AI" ? "Groq AI Fallback" : "Gemini AI Parser"} (
                    {ocrResult.parserModel ?? "free tier"}
                    {ocrResult.switchedAfterAttempts && ocrResult.switchedAfterAttempts > 0
                      ? ` · switched after ${ocrResult.switchedAfterAttempts} busy`
                      : ""}
                    )
                  </span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1 rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
                    title={ocrResult.fallbackReason}
                  >
                    Local Parser Fallback
                  </span>
                )}
              </div>
              {ocrResult.fallbackReason && (
                <div className="text-[10px] text-amber-700 truncate" title={ocrResult.fallbackReason}>
                  Fallback reason: {ocrResult.fallbackReason}
                </div>
              )}
              <div className="text-slate-500 truncate">Checksum: {ocrResult.checksum}</div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#12313d] mb-1">Supplier</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Invoice number
              </label>
              <input
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Computed total (LKR)
              </label>
              <div className="rounded-lg border border-[#dce7ea] bg-slate-50 px-3 py-2 text-xs font-bold text-[#12313d]">
                {totalDraftAmount.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </div>
            </div>
          </div>

          {newMedicineCount > 0 && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-[11px] font-semibold text-teal-900">
              {newMedicineCount} unlisted medicine{newMedicineCount > 1 ? "s" : ""} will be{" "}
              <strong>auto-added to your catalog</strong> automatically on save.
            </div>
          )}

          <div className="space-y-2 pt-0.5">
            <button
              type="submit"
              disabled={savingMode !== null || extracting || draftLines.length === 0}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0b7b79] py-2.5 px-3 text-xs font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              {savingMode === "STOCK"
                ? "Auto-Adding & Posting Stock..."
                : `Approve & Post Straight to Stock (${draftLines.length} lines)`}
            </button>

            <button
              type="button"
              disabled={savingMode !== null || extracting || draftLines.length === 0}
              onClick={() => void handleSaveInvoice({ postStraightToStock: false })}
              className="w-full rounded-lg border border-[#dce7ea] bg-slate-50 py-2 px-3 text-xs font-bold text-[#12313d] hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            >
              {savingMode === "REVIEW"
                ? "Saving Draft for 3-Way Match..."
                : "Save for 3-Way Match Review Instead"}
            </button>
          </div>
        </form>

        <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                2. Preview & Extracted Invoice Lines
              </div>
              <div className="text-[11px] text-slate-500">
                Edit batch, qty, or cost inline. Unlisted items stay ready to auto-create on save.
              </div>
            </div>
            <div className="flex items-center gap-2">
              {ocrResult?.rawText && (
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#dce7ea] px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  <FileText className="h-3 w-3" />
                  {showRawText ? "Hide raw OCR" : "Raw OCR text"}
                </button>
              )}
              <button
                type="button"
                onClick={addBlankLine}
                disabled={medicines.length === 0}
                className="inline-flex items-center gap-1 rounded-md border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#e9f5f4] cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Add line
              </button>
            </div>
          </div>

          {ocrResult?.previewDataUrl && (
            <div className="rounded-lg border border-[#dce7ea] bg-slate-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ocrResult.previewDataUrl}
                alt="Uploaded invoice preview"
                className="max-h-52 w-full object-contain rounded"
              />
            </div>
          )}

          {showRawText && ocrResult?.rawText && (
            <pre className="max-h-36 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-2.5 text-[11px] text-slate-100 whitespace-pre-wrap">
              {ocrResult.rawText}
            </pre>
          )}

          {draftLines.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              Select a supplier invoice PDF/image (or click <strong>Test with sample PNG</strong>) to
              extract medicine rows in your browser.
            </div>
          ) : (
            <div className="space-y-2.5">
              {draftLines.map((l, idx) => {
                const isNew = !l.medicineId;
                return (
                  <div
                    key={l.localId}
                    className={`rounded-lg border p-3 space-y-2 ${
                      isNew
                        ? "border-[#0b7b79]/40 bg-[#f5fbfa]"
                        : "border-[#dce7ea] bg-slate-50/60"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                          <span>LINE {idx + 1}</span>
                          {l.detectedText && l.detectedText !== l.medicineName && (
                            <span className="truncate text-[#0b7b79]" title={l.detectedText}>
                              · OCR read: &ldquo;{l.detectedText}&rdquo;
                            </span>
                          )}
                        </div>
                        <select
                          value={l.medicineId}
                          onChange={(e) => {
                            if (!e.target.value) {
                              updateDraftLine(l.localId, {
                                medicineId: "",
                                medicineName: "",
                                validationStatus: "REVIEW",
                              });
                              return;
                            }
                            const chosen = medicines.find((m) => m.id === e.target.value);
                            if (chosen) {
                              updateDraftLine(l.localId, {
                                medicineId: chosen.id,
                                medicineName: chosen.name,
                              });
                            }
                          }}
                          className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1.5 text-xs font-semibold text-[#12313d]"
                        >
                          <option value="">
                            + Auto-create new in catalog: &ldquo;{l.newName}&rdquo;
                          </option>
                          {medicines.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateDraftLine(l.localId, {
                              validationStatus:
                                l.validationStatus === "MATCHED" ? "REVIEW" : "MATCHED",
                            })
                          }
                          className="cursor-pointer"
                          title="Click to toggle status"
                        >
                          <StatusBadge status={isNew ? "NEW CATALOG" : l.validationStatus} />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeDraftLine(l.localId)}
                          className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Remove row"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {isNew && (
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 rounded-md border border-[#0b7b79]/25 bg-white p-2">
                        <div className="sm:col-span-5">
                          <label className="block text-[10px] font-bold text-[#0b7b79] mb-0.5">
                            New Catalog Name
                          </label>
                          <input
                            type="text"
                            value={l.newName}
                            onChange={(e) => updateDraftLine(l.localId, { newName: e.target.value })}
                            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs font-semibold"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Retail LKR
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={l.newRetailPrice}
                            onChange={(e) =>
                              updateDraftLine(l.localId, {
                                newRetailPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-full rounded border border-[#dce7ea] px-2 py-1 text-xs font-semibold"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Rule
                          </label>
                          <select
                            value={l.newRule}
                            onChange={(e) =>
                              updateDraftLine(l.localId, {
                                newRule: e.target.value as DraftInvoiceLine["newRule"],
                              })
                            }
                            className="w-full rounded border border-[#dce7ea] bg-white px-1.5 py-1 text-xs"
                          >
                            <option value="OTC">OTC</option>
                            <option value="RX">RX</option>
                            <option value="CONTROLLED">Ctrl</option>
                          </select>
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                            Storage
                          </label>
                          <select
                            value={l.newStorage}
                            onChange={(e) =>
                              updateDraftLine(l.localId, {
                                newStorage: e.target.value as DraftInvoiceLine["newStorage"],
                              })
                            }
                            className="w-full rounded border border-[#dce7ea] bg-white px-1.5 py-1 text-xs"
                          >
                            <option value="room">Room (15–30 °C)</option>
                            <option value="fridge">Fridge (2–8 °C)</option>
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Batch
                        </label>
                        <input
                          type="text"
                          value={l.batchCode}
                          onChange={(e) =>
                            updateDraftLine(l.localId, { batchCode: e.target.value })
                          }
                          className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Qty
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={l.qty}
                          onChange={(e) =>
                            updateDraftLine(l.localId, {
                              qty: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs"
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
                          value={l.unitCost}
                          onChange={(e) => {
                            const nextCost = Math.max(0, Number(e.target.value) || 0);
                            updateDraftLine(l.localId, {
                              unitCost: nextCost,
                              ...(isNew ? { newRetailPrice: defaultRetailFromCost(nextCost) } : {}),
                            });
                          }}
                          className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Expiry
                        </label>
                        <input
                          type="date"
                          value={l.expiryDate}
                          onChange={(e) =>
                            updateDraftLine(l.localId, { expiryDate: e.target.value })
                          }
                          className="w-full rounded border border-[#dce7ea] bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span className="truncate">{l.note}</span>
                      <span className="font-bold text-[#12313d] shrink-0">
                        Line total: LKR {(l.qty * l.unitCost).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ScreenScaffold>
  );
}
