import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface CatalogMedicineInput {
  id: string;
  name: string;
  generic_name: string;
  sku: string;
  cost_price: number;
}

interface SupplierInput {
  id: string;
  name: string;
}

interface ParseRequestBody {
  rawText?: string;
  ocrConfidence?: number;
  medicines?: CatalogMedicineInput[];
  suppliers?: SupplierInput[];
}

interface AiParsedLineRaw {
  detectedText?: unknown;
  medicineId?: unknown;
  batchCode?: unknown;
  qty?: unknown;
  unitCost?: unknown;
  expiryDate?: unknown;
  note?: unknown;
}

interface AiParsedResponseRaw {
  invoiceNo?: unknown;
  supplierId?: unknown;
  totalAmount?: unknown;
  lines?: unknown;
}

const GEMINI_FREE_CHAIN = [
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemma-4-26b-a4b-it",
];

const GROQ_FREE_CHAIN = [
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-20b",
];

function buildGeminiChain(preferred?: string): string[] {
  const ordered = preferred ? [preferred, ...GEMINI_FREE_CHAIN] : [...GEMINI_FREE_CHAIN];
  return Array.from(new Set(ordered.map((m) => m.trim()).filter(Boolean)));
}

function defaultFutureExpiry(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-28`;
}

function normalizeExpiry(raw: unknown): { date: string; hadValidDate: boolean } {
  if (typeof raw !== "string") return { date: defaultFutureExpiry(), hadValidDate: false };
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return { date: s, hadValidDate: true };
  }
  const ym = s.match(/^(\d{4})[-/](\d{1,2})$/);
  if (ym) {
    return { date: `${ym[1]}-${ym[2].padStart(2, "0")}-28`, hadValidDate: true };
  }
  const my = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (my) {
    return { date: `${my[2]}-${my[1].padStart(2, "0")}-28`, hadValidDate: true };
  }
  return { date: defaultFutureExpiry(), hadValidDate: false };
}

function extractJsonObject(rawText: string): AiParsedResponseRaw | null {
  const stripped = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(stripped) as AiParsedResponseRaw;
  } catch {
    const start = stripped.indexOf("{");
    const end = stripped.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(stripped.slice(start, end + 1)) as AiParsedResponseRaw;
      } catch {
        return null;
      }
    }
    return null;
  }
}

type ProviderResult =
  | { ok: true; parsed: AiParsedResponseRaw; model: string; provider: "GEMINI" | "GROQ" }
  | { ok: false; error: string; retryable: boolean };

async function callGeminiModel(
  model: string,
  apiKey: string,
  prompt: string
): Promise<ProviderResult> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const isGemma = model.startsWith("gemma-");
  const generationConfig: Record<string, unknown> = { temperature: 0 };
  if (!isGemma) generationConfig.responseMimeType = "application/json";

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(5000),
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const retryable = [404, 408, 429, 500, 502, 503, 504].includes(res.status);
      return {
        ok: false,
        error: `${model} HTTP ${res.status}: ${errText.slice(0, 120)}`,
        retryable,
      };
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = text.trim() ? extractJsonObject(text) : null;
    const lines = parsed && Array.isArray(parsed.lines) ? parsed.lines : [];
    if (!parsed || lines.length === 0) {
      return { ok: false, error: `${model} returned 0 usable lines`, retryable: true };
    }

    return { ok: true, parsed, model, provider: "GEMINI" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { ok: false, error: `${model} failed: ${msg}`, retryable: true };
  }
}

async function callGroqModel(
  model: string,
  apiKey: string,
  prompt: string
): Promise<ProviderResult> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(6000),
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const retryable = [404, 408, 429, 500, 502, 503, 504].includes(res.status);
      return {
        ok: false,
        error: `Groq ${model} HTTP ${res.status}: ${errText.slice(0, 120)}`,
        retryable,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = json.choices?.[0]?.message?.content ?? "";
    const parsed = text.trim() ? extractJsonObject(text) : null;
    const lines = parsed && Array.isArray(parsed.lines) ? parsed.lines : [];
    if (!parsed || lines.length === 0) {
      return { ok: false, error: `Groq ${model} returned 0 usable lines`, retryable: true };
    }

    return { ok: true, parsed, model, provider: "GROQ" };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return { ok: false, error: `Groq ${model} failed: ${msg}`, retryable: true };
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const geminiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    const groqKey = process.env.GROQ_API_KEY?.trim() ?? "";

    if (!geminiKey && !groqKey) {
      return NextResponse.json({
        ok: false,
        error: "Neither GEMINI_API_KEY nor GROQ_API_KEY is configured",
      });
    }

    const body = (await request.json()) as ParseRequestBody;
    const rawText = typeof body.rawText === "string" ? body.rawText.trim() : "";
    const ocrConfidence = Number(body.ocrConfidence ?? 0);
    const medicines = Array.isArray(body.medicines) ? body.medicines : [];
    const suppliers = Array.isArray(body.suppliers) ? body.suppliers : [];

    if (rawText.length < 10 || medicines.length === 0) {
      return NextResponse.json({
        ok: false,
        error: "Insufficient OCR text or medicine catalog",
      });
    }

    const catalogSummary = medicines.map((m) => ({
      id: m.id,
      name: m.name,
      generic: m.generic_name,
      sku: m.sku,
      cost: m.cost_price,
    }));

    const supplierSummary = suppliers.map((s) => ({
      id: s.id,
      name: s.name,
    }));

    const prompt = `You are a Sri Lankan pharmacy invoice extraction assistant.
Parse ONLY the raw OCR text below into clean structured JSON.

Rules:
1. Extract "invoiceNo" (string or null; keep printed prefix/code, or null if absent), "supplierId" (best matching id from Suppliers list or null), and "totalAmount" (grand/gross/net total number or null).
2. Extract ONLY real medicine/product line items into "lines". NEVER include header lines, "Bill To", buyer pharmacy name ("Negombo Central Pharmacy"), address, license numbers, PO reference, "Subtotal", "VAT", "Tax", "Discount", "Previous Balance", "Net Balance", or "Grand Total" rows.
3. For each item in "lines":
   - "detectedText": exact product/medicine name printed on that row (clean OCR garbage if obvious, keep strength like 500mg or 100MG).
   - "medicineId": matching id from Medicines Catalog ONLY if it is genuinely that medicine (exact or obvious OCR typo like Am0xicillin -> Amoxicillin). If the printed item is NOT in the Medicines Catalog, return "" (empty string). NEVER invent a wrong catalog match!
   - "batchCode": printed batch/lot code (letters and/or digits like "AMX902" or "2212"). Return "" if absent or "-".
   - "qty": positive integer quantity bought (do NOT use strength like 500mg, pack size like 1x1, or price). If missing/unreadable return 1.
   - "unitCost": ALWAYS use the printed unit Rate / Unit Price column value directly as a number (do NOT divide discounted Total by Qty unless Rate column is missing/unreadable). If missing return 0.
   - "expiryDate": normalized "YYYY-MM-DD" if printed on the invoice (for MM/YYYY use YYYY-MM-28). Return "" if no expiry date appears.
   - "note": brief reason if batch, expiry, qty, unitCost, or catalog match needs review, otherwise "Matched catalog & fields".

Return strictly valid JSON with shape:
{
  "invoiceNo": string | null,
  "supplierId": string | null,
  "totalAmount": number | null,
  "lines": [
    {
      "detectedText": string,
      "medicineId": string,
      "batchCode": string,
      "qty": number,
      "unitCost": number,
      "expiryDate": string,
      "note": string
    }
  ]
}

Suppliers:
${JSON.stringify(supplierSummary)}

Medicines Catalog:
${JSON.stringify(catalogSummary)}

Raw OCR Text:
"""
${rawText.slice(0, 12000)}
"""`;

    const attemptErrors: string[] = [];
    let winner: { parsed: AiParsedResponseRaw; model: string; provider: "GEMINI" | "GROQ" } | null =
      null;

    if (geminiKey) {
      const geminiChain = buildGeminiChain(process.env.GEMINI_MODEL);
      for (const model of geminiChain) {
        const attempt = await callGeminiModel(model, geminiKey, prompt);
        if (attempt.ok) {
          winner = { parsed: attempt.parsed, model: attempt.model, provider: "GEMINI" };
          break;
        }
        attemptErrors.push(attempt.error);
        if (!attempt.retryable) break;
      }
    }

    if (!winner && groqKey) {
      for (const model of GROQ_FREE_CHAIN) {
        const attempt = await callGroqModel(model, groqKey, prompt);
        if (attempt.ok) {
          winner = { parsed: attempt.parsed, model: attempt.model, provider: "GROQ" };
          break;
        }
        attemptErrors.push(attempt.error);
        if (!attempt.retryable) break;
      }
    }

    if (!winner) {
      return NextResponse.json({
        ok: false,
        error: `All AI providers busy/unavailable (${attemptErrors[0] ?? "no providers succeeded"}). Using local fallback.`,
      });
    }

    const parsedRaw = winner.parsed;
    const rawLines = Array.isArray(parsedRaw.lines)
      ? (parsedRaw.lines as AiParsedLineRaw[])
      : [];

    const medMap = new Map(medicines.map((m) => [m.id, m]));
    const supplierSet = new Set(suppliers.map((s) => s.id));
    const providerLabel = winner.provider === "GROQ" ? "Groq AI" : "Gemini AI";

    const normalizedLines = rawLines.map((item, idx) => {
      const detectedText =
        typeof item.detectedText === "string" && item.detectedText.trim()
          ? item.detectedText.trim()
          : `Unlisted Item ${idx + 1}`;

      const rawMedId = typeof item.medicineId === "string" ? item.medicineId.trim() : "";
      const matchedMed = rawMedId ? medMap.get(rawMedId) ?? null : null;

      const rawBatch =
        typeof item.batchCode === "string" ? item.batchCode.trim().toUpperCase() : "";
      const hasValidBatch = Boolean(rawBatch && rawBatch !== "-" && rawBatch !== "N/A");
      const batchCode = hasValidBatch ? rawBatch : `CHK-${String(idx + 1).padStart(2, "0")}`;

      const rawQty = Number(item.qty);
      const hasValidQty = Number.isFinite(rawQty) && rawQty > 0 && rawQty <= 20000;
      const qty = hasValidQty ? Math.max(1, Math.round(rawQty)) : 1;

      const rawCost = Number(item.unitCost);
      const unitCost =
        Number.isFinite(rawCost) && rawCost > 0
          ? Math.round(rawCost * 100) / 100
          : matchedMed
            ? Number(matchedMed.cost_price || 0)
            : 0;

      const { date: expiryDate, hadValidDate } = normalizeExpiry(item.expiryDate);

      const issues: string[] = [];
      if (!matchedMed) issues.push(`Not in catalog — map or add "${detectedText}"`);
      if (!hasValidBatch) issues.push("Confirm batch code");
      if (!hadValidDate) issues.push("Confirm expiry date");
      if (!hasValidQty) issues.push("Confirm quantity");
      if (ocrConfidence > 0 && ocrConfidence < 70) issues.push("Low OCR clarity");

      const isMatched = issues.length === 0;

      return {
        localId: `ai-line-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        rawLine: detectedText,
        detectedText,
        medicineId: matchedMed?.id ?? "",
        medicineName: matchedMed?.name ?? "",
        matchedScore: matchedMed ? 95 : 0,
        batchCode,
        qty,
        unitCost,
        expiryDate,
        validationStatus: isMatched ? ("MATCHED" as const) : ("REVIEW" as const),
        note: isMatched ? `${providerLabel} matched catalog & fields` : issues.join(" · "),
      };
    });

    const detectedInvoiceNo =
      typeof parsedRaw.invoiceNo === "string" && parsedRaw.invoiceNo.trim()
        ? /^\d+$/.test(parsedRaw.invoiceNo.trim())
          ? `INV-${parsedRaw.invoiceNo.trim()}`
          : parsedRaw.invoiceNo.trim().toUpperCase()
        : null;

    const detectedSupplierId =
      typeof parsedRaw.supplierId === "string" && supplierSet.has(parsedRaw.supplierId)
        ? parsedRaw.supplierId
        : null;

    const parsedTotal = Number(parsedRaw.totalAmount);
    const computedSum = normalizedLines.reduce((s, l) => s + l.qty * l.unitCost, 0);
    const detectedAmount =
      Number.isFinite(parsedTotal) && parsedTotal > 0
        ? Math.round(parsedTotal * 100) / 100
        : Math.round(computedSum * 100) / 100;

    return NextResponse.json({
      ok: true,
      provider: winner.provider,
      model: winner.model,
      switchedAfterAttempts: attemptErrors.length,
      detectedInvoiceNo,
      detectedSupplierId,
      detectedAmount,
      lines: normalizedLines,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server parse failure";
    return NextResponse.json({ ok: false, error: message });
  }
}
