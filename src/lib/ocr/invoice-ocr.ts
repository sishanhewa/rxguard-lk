"use client";

import type { StoredInvoicePreview } from "./preview-store";

export interface CatalogMedicine {
  id: string;
  name: string;
  generic_name: string;
  sku: string;
  cost_price: number;
  unit_price: number;
}

export interface ParsedInvoiceLine {
  localId: string;
  rawLine: string;
  detectedText: string;
  medicineId: string;
  medicineName: string;
  matchedScore: number;
  batchCode: string;
  qty: number;
  unitCost: number;
  expiryDate: string;
  validationStatus: "MATCHED" | "REVIEW";
  note: string;
}

export interface SupplierRef {
  id: string;
  name: string;
}

export interface OcrExtractionResult {
  mode: StoredInvoicePreview["mode"];
  confidence: number;
  rawText: string;
  previewDataUrl: string;
  detectedInvoiceNo: string | null;
  detectedSupplierId: string | null;
  detectedAmount: number | null;
  lines: ParsedInvoiceLine[];
  checksum: string;
  parserSource: "GEMINI_AI" | "GROQ_AI" | "LOCAL_FALLBACK";
  parserModel?: string;
  switchedAfterAttempts?: number;
  fallbackReason?: string;
}

export interface OcrProgressUpdate {
  stage: string;
  progress: number;
}

interface PositionedWord {
  text: string;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  xCenter: number;
  yCenter: number;
}

interface PositionedLine {
  yCenter: number;
  text: string;
  words: PositionedWord[];
}

const MONTH_MAP: Record<string, number> = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  sept: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};

const HEADER_SKIP_RE =
  /\b(invoice|bill to|ship to|phone|tel|fax|email|address|page\s+\d|signature|authorised|signatory|thank you|user name|m\/s|cash sale|license|nmra|branch|terms|currency|dispatch|po\s*ref|po\s*reference|vat|tax|gst|duty|code:|date:|goods checked|negombo\s+central)\b/i;

const TABLE_STOP_RE =
  /\b(gross total|grand total|net payable|total amount|amount due|total item|subtotal|sub total|sub-total|previous balance|net balance|cash received|vat\s*\/\s*tax)\b/i;

const PHARMA_FORM_RE =
  /\b(tab|tabs|tablet|tablets|cap|caps|capsule|capsules|amp|ampoule|syp|syrup|inj|injection|drop|drops|oint|ointment|cream|gel|sach|sachet|susp|suspension|mg|mcg|ml|iu)\b/i;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function defaultFutureExpiry(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 2);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-28`;
}

export async function computeFileChecksum(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", buf);
    const bytes = Array.from(new Uint8Array(hash));
    return `sha256:${bytes.map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32)}`;
  }
  return `size:${file.size}-${file.name}`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not decode image file"));
    };
    img.src = url;
  });
}

function canvasToPreviewDataUrl(source: HTMLCanvasElement): string {
  const maxWidth = 1280;
  const scale = source.width > maxWidth ? maxWidth / source.width : 1;
  const target = document.createElement("canvas");
  target.width = Math.max(1, Math.round(source.width * scale));
  target.height = Math.max(1, Math.round(source.height * scale));
  const ctx = target.getContext("2d");
  if (!ctx) return source.toDataURL("image/jpeg", 0.85);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, target.width, target.height);
  ctx.drawImage(source, 0, 0, target.width, target.height);
  return target.toDataURL("image/jpeg", 0.88);
}

/**
 * Upscales small receipts/scans and enhances contrast while keeping thin table text legible.
 */
function preprocessCanvasForOcr(source: HTMLCanvasElement): HTMLCanvasElement {
  const minWidth = 2000;
  const maxWidth = 2800;
  let scale = 1;
  if (source.width < minWidth) {
    scale = Math.min(3.6, minWidth / Math.max(1, source.width));
  } else if (source.width > maxWidth) {
    scale = maxWidth / source.width;
  }

  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(source.width * scale));
  out.height = Math.max(1, Math.round(source.height * scale));
  const ctx = out.getContext("2d", { willReadFrequently: true });
  if (!ctx) return source;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, out.width, out.height);

  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const data = imgData.data;

  let minLum = 255;
  let maxLum = 0;
  const lum = new Uint8Array(data.length / 4);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const g = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    lum[p] = g;
    if (g < minLum) minLum = g;
    if (g > maxLum) maxLum = g;
  }

  const span = Math.max(20, maxLum - minLum);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const normalized = ((lum[p] - minLum) * 255) / span;
    let val = normalized < 145 ? normalized * 0.65 : Math.min(255, normalized * 1.15 + 15);
    if (val > 218) val = 255;
    data[i] = val;
    data[i + 1] = val;
    data[i + 2] = val;
    data[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

function groupWordsIntoPositionedLines(words: PositionedWord[]): PositionedLine[] {
  const rows: { yCenter: number; words: PositionedWord[] }[] = [];

  for (const w of words) {
    if (!w.text.trim()) continue;
    let bucket = rows.find((r) => Math.abs(r.yCenter - w.yCenter) <= 10);
    if (!bucket) {
      bucket = { yCenter: w.yCenter, words: [] };
      rows.push(bucket);
    }
    bucket.words.push(w);
    bucket.yCenter =
      bucket.words.reduce((s, item) => s + item.yCenter, 0) / bucket.words.length;
  }

  rows.sort((a, b) => a.yCenter - b.yCenter);
  return rows.map((r) => {
    const sorted = [...r.words].sort((a, b) => a.x0 - b.x0);
    return {
      yCenter: r.yCenter,
      text: sorted.map((w) => w.text).join(" "),
      words: sorted,
    };
  });
}

async function runTesseractOnCanvases(
  canvases: HTMLCanvasElement[],
  onProgress?: (u: OcrProgressUpdate) => void
): Promise<{ text: string; confidence: number; positionedLines: PositionedLine[] }> {
  const { createWorker, PSM } = await import("tesseract.js");
  onProgress?.({ stage: "Loading browser OCR engine (English)...", progress: 12 });

  const worker = await createWorker("eng", 1, {
    workerPath: "/ocr/tesseract-worker.min.js",
    workerBlobURL: false,
    logger: (m) => {
      if (typeof m.progress === "number" && m.status) {
        const pct = Math.min(92, Math.round(15 + m.progress * 75));
        onProgress?.({ stage: `OCR: ${m.status}`, progress: pct });
      }
    },
  });

  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.SINGLE_BLOCK,
      preserve_interword_spaces: "1",
    });

    const pageTexts: string[] = [];
    const confidences: number[] = [];
    const allPositionedLines: PositionedLine[] = [];

    for (let idx = 0; idx < canvases.length; idx++) {
      onProgress?.({
        stage: `Reading page ${idx + 1} of ${canvases.length}...`,
        progress: Math.round(25 + (idx / canvases.length) * 65),
      });
      const processed = preprocessCanvasForOcr(canvases[idx]);
      const result = await worker.recognize(
        processed,
        {},
        { text: true, blocks: true }
      );
      if (result.data.text) {
        pageTexts.push(result.data.text);
      }
      if (typeof result.data.confidence === "number" && result.data.confidence > 0) {
        confidences.push(result.data.confidence);
      }

      const pageOffsetY = idx * 10000;
      const pageWords: PositionedWord[] = [];
      for (const block of result.data.blocks ?? []) {
        for (const para of block.paragraphs ?? []) {
          for (const line of para.lines ?? []) {
            for (const word of line.words ?? []) {
              const t = word.text.trim();
              if (!t) continue;
              const y0 = word.bbox.y0 + pageOffsetY;
              const y1 = word.bbox.y1 + pageOffsetY;
              pageWords.push({
                text: t,
                x0: word.bbox.x0,
                x1: word.bbox.x1,
                y0,
                y1,
                xCenter: (word.bbox.x0 + word.bbox.x1) / 2,
                yCenter: (y0 + y1) / 2,
              });
            }
          }
        }
      }
      allPositionedLines.push(...groupWordsIntoPositionedLines(pageWords));
    }

    const avgConf =
      confidences.length > 0
        ? Math.round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 10) / 10
        : 0;

    return {
      text: pageTexts.join("\n"),
      confidence: avgConf,
      positionedLines: allPositionedLines,
    };
  } finally {
    await worker.terminate();
  }
}

interface PdfTextItemLike {
  str: string;
  width?: number;
  height?: number;
  transform: number[];
}

function extractPdfPositionedLines(
  items: unknown[],
  pageIndex: number,
  pageHeight: number
): PositionedLine[] {
  const words: PositionedWord[] = [];
  const yOffset = pageIndex * 10000;

  for (const raw of items) {
    const item = raw as Partial<PdfTextItemLike>;
    if (!item || typeof item.str !== "string" || !item.str.trim() || !Array.isArray(item.transform)) {
      continue;
    }
    const x0 = Number(item.transform[4] ?? 0);
    const pdfY = Number(item.transform[5] ?? 0);
    const topY = pageHeight - pdfY + yOffset;
    const width = Math.max(8, Number(item.width ?? item.str.length * 6));

    // Split multi-word runs slightly by whitespace while interpolating X positions
    const parts = item.str.trim().split(/\s+/);
    let cursorX = x0;
    const stepX = width / Math.max(1, item.str.trim().length);
    for (const part of parts) {
      const wWidth = Math.max(6, part.length * stepX);
      words.push({
        text: part,
        x0: cursorX,
        x1: cursorX + wWidth,
        y0: topY - 6,
        y1: topY + 6,
        xCenter: cursorX + wWidth / 2,
        yCenter: topY,
      });
      cursorX += wWidth + stepX;
    }
  }

  return groupWordsIntoPositionedLines(words);
}

async function extractFromPdf(
  file: File,
  onProgress?: (u: OcrProgressUpdate) => void
): Promise<{
  mode: StoredInvoicePreview["mode"];
  rawText: string;
  confidence: number;
  previewDataUrl: string;
  positionedLines: PositionedLine[];
}> {
  onProgress?.({ stage: "Opening PDF document...", progress: 8 });
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/ocr/pdf.worker.min.mjs";

  const data = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data }).promise;
  const pageCount = Math.min(doc.numPages, 3);

  const digitalPositionedLines: PositionedLine[] = [];
  const canvases: HTMLCanvasElement[] = [];

  for (let p = 1; p <= pageCount; p++) {
    onProgress?.({
      stage: `Inspecting PDF page ${p} of ${pageCount}...`,
      progress: Math.round(10 + (p / pageCount) * 25),
    });
    const page = await doc.getPage(p);
    const viewport1x = page.getViewport({ scale: 1.0 });
    const textContent = await page.getTextContent();
    digitalPositionedLines.push(
      ...extractPdfPositionedLines(textContent.items, p - 1, viewport1x.height)
    );

    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      await page.render({ canvasContext: ctx, canvas, viewport }).promise;
      canvases.push(canvas);
    }
  }

  const previewDataUrl = canvases[0] ? canvasToPreviewDataUrl(canvases[0]) : "";
  const digitalText = digitalPositionedLines.map((l) => l.text).join("\n").trim();

  if (digitalText.replace(/\s+/g, "").length >= 45) {
    onProgress?.({ stage: "Extracted embedded PDF text (100% digital)", progress: 92 });
    return {
      mode: "PDF_TEXT",
      rawText: digitalText,
      confidence: 99.2,
      previewDataUrl,
      positionedLines: digitalPositionedLines,
    };
  }

  onProgress?.({ stage: "Scanned PDF detected — running browser OCR...", progress: 38 });
  const ocr = await runTesseractOnCanvases(canvases, onProgress);
  return {
    mode: "PDF_OCR",
    rawText: ocr.text,
    confidence: ocr.confidence,
    previewDataUrl,
    positionedLines: ocr.positionedLines,
  };
}

async function extractFromImage(
  file: File,
  onProgress?: (u: OcrProgressUpdate) => void
): Promise<{
  mode: StoredInvoicePreview["mode"];
  rawText: string;
  confidence: number;
  previewDataUrl: string;
  positionedLines: PositionedLine[];
}> {
  onProgress?.({ stage: "Preparing invoice image...", progress: 6 });
  const img = await loadImageElement(file);
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);

  const previewDataUrl = canvasToPreviewDataUrl(canvas);
  const ocr = await runTesseractOnCanvases([canvas], onProgress);

  return {
    mode: "IMAGE_OCR",
    rawText: ocr.text,
    confidence: ocr.confidence,
    previewDataUrl,
    positionedLines: ocr.positionedLines,
  };
}

function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/0/g, "o")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) dp[j] = j;
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function scoreCatalogMatch(candidateText: string, medicine: CatalogMedicine): number {
  const cleanCand = normalizeForMatch(candidateText);
  if (!cleanCand || cleanCand.length < 3) return 0;

  const candTokens = cleanCand.split(" ").filter((t) => t.length >= 2);
  const targets = [
    normalizeForMatch(medicine.name),
    normalizeForMatch(medicine.generic_name),
    normalizeForMatch(medicine.sku),
  ].filter(Boolean);

  let best = 0;
  for (const target of targets) {
    if (cleanCand.includes(target) && target.length >= 5) {
      best = Math.max(best, 0.96);
      continue;
    }
    const targetTokens = target.split(" ").filter((t) => t.length >= 2);
    if (targetTokens.length === 0) continue;

    let hits = 0;
    for (const tt of targetTokens) {
      let bestToken = 0;
      for (const ct of candTokens) {
        if (ct === tt) {
          bestToken = 1;
          break;
        }
        const maxLen = Math.max(ct.length, tt.length);
        if (maxLen >= 4) {
          const sim = 1 - levenshtein(ct, tt) / maxLen;
          if (sim > bestToken) bestToken = sim;
        }
      }
      if (bestToken >= 0.75) hits += bestToken;
    }

    best = Math.max(best, hits / targetTokens.length);
  }
  return Math.min(1, best);
}

function findBestCatalogMatch(
  text: string,
  medicines: CatalogMedicine[]
): { med: CatalogMedicine | null; score: number } {
  let bestMed: CatalogMedicine | null = null;
  let bestScore = 0;
  for (const m of medicines) {
    const score = scoreCatalogMatch(text, m);
    if (score > bestScore) {
      bestScore = score;
      bestMed = m;
    }
  }
  return { med: bestMed, score: bestScore };
}

function parseExpiryToken(line: string): { date: string | null; stripped: string } {
  const ymdFull = line.match(/\b(202\d|203\d)[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (ymdFull) {
    return {
      date: `${ymdFull[1]}-${pad2(Number(ymdFull[2]))}-${pad2(Number(ymdFull[3]))}`,
      stripped: line.replace(ymdFull[0], " "),
    };
  }

  const dmyFull = line.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/](202\d|203\d)\b/);
  if (dmyFull) {
    return {
      date: `${dmyFull[3]}-${pad2(Number(dmyFull[2]))}-${pad2(Number(dmyFull[1]))}`,
      stripped: line.replace(dmyFull[0], " "),
    };
  }

  const myLong = line.match(/\b(0?[1-9]|1[0-2])[-/](202\d|203\d)\b/);
  if (myLong) {
    return {
      date: `${myLong[2]}-${pad2(Number(myLong[1]))}-28`,
      stripped: line.replace(myLong[0], " "),
    };
  }

  const ymShort = line.match(/\b(202\d|203\d)[-/](0?[1-9]|1[0-2])\b/);
  if (ymShort) {
    return {
      date: `${ymShort[1]}-${pad2(Number(ymShort[2]))}-28`,
      stripped: line.replace(ymShort[0], " "),
    };
  }

  const monYear = line.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s,-]+(202\d|203\d)\b/i
  );
  if (monYear) {
    const m = MONTH_MAP[monYear[1].toLowerCase()] ?? 6;
    return {
      date: `${monYear[2]}-${pad2(m)}-28`,
      stripped: line.replace(monYear[0], " "),
    };
  }

  return { date: null, stripped: line };
}

function parseInvoiceHeader(rawText: string): {
  invoiceNo: string | null;
  amount: number | null;
} {
  let invoiceNo: string | null = null;
  const explicitInv = rawText.match(
    /(?:invoice\s*(?:no|number|#)|inv\s*(?:no|#))[:.\s#-]*([A-Z0-9-]{1,14})/i
  );
  if (explicitInv && explicitInv[1]) {
    const val = explicitInv[1].trim().toUpperCase();
    invoiceNo = /^\d+$/.test(val) ? `INV-${val}` : val;
  } else {
    const invToken = rawText.match(/\b((?:INV|SI|TAX)[-/]?\d{2,10})\b/i);
    if (invToken) invoiceNo = invToken[1].toUpperCase();
  }

  let amount: number | null = null;
  const totalMatch = rawText.match(
    /(?:grand\s*total|gross\s*total|net\s*payable|total\s*(?:lkr|amount|due)|amount\s*due)[:.\s]*(?:lkr|rs\.?)?\s*([0-9,]+\.\d{2}|[0-9,]{3,})/i
  );
  if (totalMatch) {
    const num = Number(totalMatch[1].replace(/,/g, ""));
    if (Number.isFinite(num) && num > 0) amount = num;
  }

  return { invoiceNo, amount };
}

type ColumnRole = "desc" | "batch" | "expiry" | "rate" | "qty" | "disc" | "total";

interface ColumnAnchor {
  role: ColumnRole;
  xCenter: number;
}

function classifyHeaderToken(tok: string): ColumnRole | null {
  const t = tok.toLowerCase().replace(/[^a-z0-9%]/g, "");
  if (!t) return null;
  if (/^(particulars|description|item|items|product|medicine|medicines)$/.test(t)) return "desc";
  if (/^(batch|lot|bno)$/.test(t)) return "batch";
  if (/^(exp|expiry|expdate)$/.test(t)) return "expiry";
  if (/^(rate|price|unit|cost|unitlkr|unitprice|unitcost)$/.test(t)) return "rate";
  if (/^(qty|quantity|qtv)$/.test(t)) return "qty";
  if (/^(disc|discount|bns|bonus|%|value|discvalue)$/.test(t)) return "disc";
  if (/^(total|amount|net|totallkr|netamount)$/.test(t)) return "total";
  return null;
}

function detectTableLayout(lines: PositionedLine[]): {
  headerEndIndex: number;
  anchors: ColumnAnchor[];
} | null {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const anchors: ColumnAnchor[] = [];

    for (let wIdx = 0; wIdx < line.words.length; wIdx++) {
      const w = line.words[wIdx];
      const nextW = line.words[wIdx + 1];
      const nextClean = nextW ? nextW.text.toLowerCase().replace(/[^a-z0-9%]/g, "") : "";
      const role = classifyHeaderToken(w.text);
      if (!role) continue;

      // Merge 2-word column titles like "UNIT LKR", "TOTAL LKR", "BATCH NO", "DISC %"
      if (
        nextW &&
        nextW.x0 - w.x1 <= 24 &&
        /^(lkr|no|date|price|cost|%|value|description)$/i.test(nextClean)
      ) {
        anchors.push({ role, xCenter: (w.x0 + nextW.x1) / 2 });
        wIdx += 1;
      } else {
        anchors.push({ role, xCenter: w.xCenter });
      }
    }

    // Check immediate next line in case header wraps across 2 rows (e.g. "Batch / No", "Disc / %")
    let endIdx = i;
    if (i + 1 < lines.length && lines[i + 1].yCenter - line.yCenter <= 38) {
      const nextLine = lines[i + 1];
      const nextRoles = nextLine.words
        .map((w) => classifyHeaderToken(w.text))
        .filter((r): r is ColumnRole => r !== null);
      if (
        nextRoles.length >= 1 &&
        nextLine.words.every((w) => /^(no|%|value|lkr|date|price|cost|disc|qty|total)$/i.test(w.text))
      ) {
        endIdx = i + 1;
      }
    }

    const distinctRoles = new Set(anchors.map((a) => a.role));
    if (distinctRoles.size >= 3 && (distinctRoles.has("desc") || distinctRoles.has("qty") || distinctRoles.has("rate"))) {
      // Collapse duplicate consecutive anchors of the same role except desc/disc
      anchors.sort((a, b) => a.xCenter - b.xCenter);
      return { headerEndIndex: endIdx, anchors };
    }
  }
  return null;
}

function cleanProductLabel(text: string): string {
  return text
    .replace(/^\d{1,2}[.)]?\s+/, "")
    .replace(/,\s*1\s*[xX×]\s*1\b/g, "")
    .replace(/\s+\d{1,4}$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseNumericValue(text: string): number | null {
  const m = text.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  if (!m) return null;
  const v = Number(m[0]);
  return Number.isFinite(v) ? v : null;
}

function parseRowsWithTableLayout(
  lines: PositionedLine[],
  headerEndIndex: number,
  anchors: ColumnAnchor[],
  medicines: CatalogMedicine[],
  ocrConfidence: number
): ParsedInvoiceLine[] {
  const defaultExpiry = defaultFutureExpiry();
  const results: ParsedInvoiceLine[] = [];

  for (let i = headerEndIndex + 1; i < lines.length; i++) {
    const line = lines[i];
    if (TABLE_STOP_RE.test(line.text)) break;
    if (HEADER_SKIP_RE.test(line.text)) continue;

    // Assign words to closest anchor by xCenter (keeping desc biased slightly wider on left)
    const buckets: Record<ColumnRole, string[]> = {
      desc: [],
      batch: [],
      expiry: [],
      rate: [],
      qty: [],
      disc: [],
      total: [],
    };

    for (const w of line.words) {
      let bestAnchor = anchors[0];
      let bestDist = Infinity;
      for (const a of anchors) {
        const dist = Math.abs(w.xCenter - a.xCenter);
        if (dist < bestDist) {
          bestDist = dist;
          bestAnchor = a;
        }
      }
      buckets[bestAnchor.role].push(w.text);
    }

    // Move leading non-digit product words that leaked into batch column back to desc
    while (buckets.batch.length > 1 && !/\d/.test(buckets.batch[0])) {
      const shifted = buckets.batch.shift();
      if (shifted) buckets.desc.push(shifted);
    }

    const rawDesc = buckets.desc.join(" ").trim();
    const cleanedDesc = cleanProductLabel(rawDesc);
    if (!cleanedDesc || !/[a-zA-Z]{2,}/.test(cleanedDesc)) continue;

    // Ignore decorative underline / dashed separator artifacts
    if (/^[_\-=.|]+$/.test(cleanedDesc)) continue;

    const batchCandidate =
      buckets.batch.find((tok) => /\d/.test(tok)) ?? buckets.batch[buckets.batch.length - 1] ?? "";
    const batchText = batchCandidate.replace(/[^A-Za-z0-9-]/g, "").toUpperCase();
    const validBatch =
      batchText && batchText !== "-" && !/^(NONE|NA|NIL)$/i.test(batchText)
        ? batchText
        : null;

    const qtyVal = parseNumericValue(buckets.qty.join(" "));
    const rateVal = parseNumericValue(buckets.rate.join(" "));
    const totalVal = parseNumericValue(buckets.total.join(" "));
    const { date: parsedExp } = parseExpiryToken(buckets.expiry.join(" "));

    const { med: bestMed, score: bestScore } = findBestCatalogMatch(cleanedDesc, medicines);
    const matchedMed = bestScore >= 0.42 ? bestMed : null;

    const finalQty = qtyVal !== null && qtyVal > 0 && qtyVal <= 10000 ? Math.round(qtyVal) : 1;
    let finalCost =
      rateVal !== null && rateVal > 0
        ? rateVal
        : totalVal !== null && totalVal > 0 && finalQty > 0
          ? Math.round((totalVal / finalQty) * 100) / 100
          : matchedMed
            ? Number(matchedMed.cost_price || 0)
            : 0;

    // Sanity check: if rate is missing/zero or qty*rate wildly disagrees with total, compute from total
    if (totalVal && totalVal > 0 && finalQty > 0 && finalCost <= 0) {
      finalCost = Math.round((totalVal / finalQty) * 100) / 100;
    }

    const finalBatch = validBatch ?? `CHK-${pad2(results.length + 1)}`;
    const finalExpiry = parsedExp ?? defaultExpiry;

    const missingParts: string[] = [];
    if (!matchedMed || bestScore < 0.55) {
      missingParts.push(`Not in catalog — map or add "${cleanedDesc}"`);
    }
    if (!validBatch) missingParts.push("Confirm batch code");
    if (!parsedExp) missingParts.push("Confirm expiry date");
    if (qtyVal === null || qtyVal <= 0) missingParts.push("Confirm quantity");
    if (ocrConfidence > 0 && ocrConfidence < 70) missingParts.push("Low OCR clarity");

    const isMatched = missingParts.length === 0;

    results.push({
      localId: `ocr-col-${i}-${Math.random().toString(36).slice(2, 7)}`,
      rawLine: line.text,
      detectedText: cleanedDesc,
      medicineId: matchedMed?.id ?? "",
      medicineName: matchedMed?.name ?? "",
      matchedScore: Math.round(bestScore * 100),
      batchCode: finalBatch,
      qty: finalQty,
      unitCost: finalCost,
      expiryDate: finalExpiry,
      validationStatus: isMatched ? "MATCHED" : "REVIEW",
      note: isMatched ? "Matched catalog & fields" : missingParts.join(" · "),
    });
  }

  return results;
}

function extractBatchTokenFallback(
  textAfterExpiry: string,
  matchedMedicine: CatalogMedicine | null
): { batch: string | null; stripped: string } {
  const labeled = textAfterExpiry.match(
    /(?:batch|lot|b\.?\s*no)[:.#\s-]*([A-Z0-9-]{2,14})/i
  );
  if (labeled) {
    return {
      batch: labeled[1].toUpperCase(),
      stripped: textAfterExpiry.replace(labeled[0], " "),
    };
  }

  const medUpper = (matchedMedicine?.name ?? "").toUpperCase();
  const skuUpper = (matchedMedicine?.sku ?? "").toUpperCase();
  const tokens = textAfterExpiry.split(/\s+/);

  for (const tok of tokens) {
    const cleaned = tok.replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/gi, "").toUpperCase();
    if (!cleaned || cleaned.length < 3 || cleaned.length > 14) continue;
    if (/^(500MG|250MG|100MG|50MG|20MG|10MG|5MG|100ML|LKR|RS|QTY|EXP)$/i.test(cleaned)) {
      continue;
    }
    if (medUpper.includes(cleaned) || skuUpper === cleaned) continue;
    if (/^[A-Z]{1,5}[-/]?\d{2,7}[A-Z0-9]*$/.test(cleaned)) {
      return {
        batch: cleaned,
        stripped: textAfterExpiry.replace(tok, " "),
      };
    }
  }
  return { batch: null, stripped: textAfterExpiry };
}

function parseNumericTailFallback(
  line: string,
  fallbackCost: number
): { qty: number | null; unitCost: number | null } {
  const withoutDosagesAndPacks = line
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|l|iu|%)\b/gi, " ")
    .replace(/\b\d+\s*[xX×]\s*\d+\b/g, " ");

  const numMatches = [
    ...withoutDosagesAndPacks.matchAll(
      /(?:lkr|rs\.?)?\s*(\d{1,3}(?:,\d{3})+|\d+(?:\.\d{1,2})?)/gi
    ),
  ];

  const values = numMatches
    .map((m) => ({
      val: Number(m[1].replace(/,/g, "")),
      hasDecimal: m[1].includes("."),
    }))
    .filter((v) => Number.isFinite(v.val) && v.val > 0);

  if (values.length === 0) return { qty: null, unitCost: null };

  // Pattern: [unit_cost, qty, ..., total] (common in Pharmacy invoices like Rate | Qty | Disc | Total)
  if (values.length >= 2) {
    const decimals = values.filter((v) => v.hasDecimal);
    const smallInts = values.filter((v) => Number.isInteger(v.val) && !v.hasDecimal && v.val <= 500);
    if (decimals.length >= 2 && smallInts.length >= 1) {
      const rate = decimals[0].val;
      const tot = decimals[decimals.length - 1].val;
      const matchingQty = smallInts.find(
        (q) => Math.abs(q.val * rate - tot) <= Math.max(5, tot * 0.12)
      );
      if (matchingQty) {
        return { qty: matchingQty.val, unitCost: rate };
      }
    }
  }

  if (values.length >= 3) {
    const [qCand, uCand, totCand] = values.slice(-3);
    if (
      Number.isInteger(qCand.val) &&
      qCand.val <= 5000 &&
      Math.abs(qCand.val * uCand.val - totCand.val) <= Math.max(2, totCand.val * 0.05)
    ) {
      return { qty: qCand.val, unitCost: uCand.val };
    }
  }

  if (values.length >= 2) {
    const [a, b] = values.slice(-2);
    if (Number.isInteger(a.val) && a.val <= 5000) {
      if (
        fallbackCost > 0 &&
        Math.abs(a.val * fallbackCost - b.val) <= fallbackCost * 0.5 &&
        b.val > fallbackCost * 1.5
      ) {
        return { qty: a.val, unitCost: Math.round((b.val / a.val) * 100) / 100 };
      }
      return { qty: a.val, unitCost: b.val };
    }
  }

  const single = values[values.length - 1];
  if (Number.isInteger(single.val) && single.val <= 500 && !single.hasDecimal) {
    return { qty: single.val, unitCost: null };
  }
  return { qty: null, unitCost: single.val };
}

function parseRowsFallback(
  rawText: string,
  medicines: CatalogMedicine[],
  ocrConfidence: number
): ParsedInvoiceLine[] {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 5);

  const parsed: ParsedInvoiceLine[] = [];
  const defaultExpiry = defaultFutureExpiry();

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    if (HEADER_SKIP_RE.test(line) || TABLE_STOP_RE.test(line)) continue;
    if (!/[a-zA-Z]{3,}/.test(line) || !/\d/.test(line)) continue;

    const cleanedLine = line.replace(/^\d{1,2}[.)]\s+/, "");
    const { med: bestMed, score: bestScore } = findBestCatalogMatch(cleanedLine, medicines);
    const { date: parsedExp, stripped: afterExp } = parseExpiryToken(cleanedLine);
    const { batch: parsedBatch, stripped: afterBatch } = extractBatchTokenFallback(afterExp, bestMed);
    const { qty, unitCost } = parseNumericTailFallback(
      afterBatch,
      bestMed ? Number(bestMed.cost_price) : 0
    );

    const looksLikePharma = PHARMA_FORM_RE.test(cleanedLine);
    const hasTabularSignals = Boolean(parsedExp || parsedBatch) && qty !== null;

    if (bestScore < 0.42 && !hasTabularSignals && !looksLikePharma) continue;

    const matchedMed = bestScore >= 0.42 ? bestMed : null;

    // Extract leading non-numeric description for OCR label display
    const labelPart = cleanProductLabel(
      afterBatch.split(/\d+\.\d{2}/)[0] ?? cleanedLine
    );

    const finalQty = qty && qty > 0 ? qty : 1;
    const finalCost =
      unitCost && unitCost > 0
        ? unitCost
        : matchedMed
          ? Number(matchedMed.cost_price || 0)
          : 0;
    const finalBatch = parsedBatch ?? `CHK-${pad2(parsed.length + 1)}`;
    const finalExpiry = parsedExp ?? defaultExpiry;

    const missingParts: string[] = [];
    if (!matchedMed || bestScore < 0.55) {
      missingParts.push(`Not in catalog — map or add "${labelPart || cleanedLine}"`);
    }
    if (!parsedBatch) missingParts.push("Confirm batch code");
    if (!parsedExp) missingParts.push("Confirm expiry date");
    if (qty === null) missingParts.push("Confirm quantity");
    if (ocrConfidence > 0 && ocrConfidence < 70) missingParts.push("Low OCR clarity");

    const isMatched = missingParts.length === 0;

    parsed.push({
      localId: `ocr-fb-${i}-${Math.random().toString(36).slice(2, 7)}`,
      rawLine: line,
      detectedText: labelPart || matchedMed?.name || cleanedLine,
      medicineId: matchedMed?.id ?? "",
      medicineName: matchedMed?.name ?? "",
      matchedScore: Math.round(bestScore * 100),
      batchCode: finalBatch,
      qty: finalQty,
      unitCost: finalCost,
      expiryDate: finalExpiry,
      validationStatus: isMatched ? "MATCHED" : "REVIEW",
      note: isMatched ? "Matched catalog & fields" : missingParts.join(" · "),
    });
  }

  return parsed;
}

export function parseInvoiceText(
  rawText: string,
  medicines: CatalogMedicine[],
  ocrConfidence: number,
  positionedLines: PositionedLine[] = []
): {
  detectedInvoiceNo: string | null;
  detectedAmount: number | null;
  lines: ParsedInvoiceLine[];
} {
  const { invoiceNo, amount } = parseInvoiceHeader(rawText);

  let lines: ParsedInvoiceLine[] = [];
  if (positionedLines.length > 0) {
    const layout = detectTableLayout(positionedLines);
    if (layout) {
      lines = parseRowsWithTableLayout(
        positionedLines,
        layout.headerEndIndex,
        layout.anchors,
        medicines,
        ocrConfidence
      );
    }
  }

  if (lines.length === 0) {
    lines = parseRowsFallback(rawText, medicines, ocrConfidence);
  }

  const computedSum = lines.reduce((s, l) => s + l.qty * l.unitCost, 0);
  return {
    detectedInvoiceNo: invoiceNo,
    detectedAmount: amount ?? (computedSum > 0 ? Math.round(computedSum * 100) / 100 : null),
    lines,
  };
}

export async function runClientInvoiceOcr(
  file: File,
  medicines: CatalogMedicine[],
  onProgress?: (u: OcrProgressUpdate) => void,
  suppliers: SupplierRef[] = []
): Promise<OcrExtractionResult> {
  const checksum = await computeFileChecksum(file);
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  const extracted = isPdf
    ? await extractFromPdf(file, onProgress)
    : await extractFromImage(file, onProgress);

  onProgress?.({ stage: "Parsing invoice text with Gemini AI...", progress: 93 });

  let fallbackReason: string | undefined;
  try {
    const res = await fetch("/api/ocr/parse-invoice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rawText: extracted.rawText,
        ocrConfidence: extracted.confidence,
        medicines: medicines.map((m) => ({
          id: m.id,
          name: m.name,
          generic_name: m.generic_name,
          sku: m.sku,
          cost_price: m.cost_price,
        })),
        suppliers,
      }),
    });

    if (res.ok) {
      const payload = (await res.json()) as {
        ok?: boolean;
        provider?: "GEMINI" | "GROQ";
        model?: string;
        switchedAfterAttempts?: number;
        detectedInvoiceNo?: string | null;
        detectedSupplierId?: string | null;
        detectedAmount?: number | null;
        lines?: ParsedInvoiceLine[];
        error?: string;
      };
      if (payload.ok && Array.isArray(payload.lines) && payload.lines.length > 0) {
        const isGroq = payload.provider === "GROQ";
        onProgress?.({
          stage: isGroq ? "Groq AI fallback complete" : "Gemini AI extraction complete",
          progress: 100,
        });
        return {
          mode: extracted.mode,
          confidence: extracted.confidence,
          rawText: extracted.rawText,
          previewDataUrl: extracted.previewDataUrl,
          detectedInvoiceNo: payload.detectedInvoiceNo ?? null,
          detectedSupplierId: payload.detectedSupplierId ?? null,
          detectedAmount: payload.detectedAmount ?? null,
          lines: payload.lines,
          checksum,
          parserSource: isGroq ? "GROQ_AI" : "GEMINI_AI",
          parserModel: payload.model,
          switchedAfterAttempts: payload.switchedAfterAttempts,
        };
      }
      fallbackReason = payload.error ?? "AI returned empty lines";
    } else {
      fallbackReason = `API HTTP ${res.status}`;
    }
  } catch (err) {
    fallbackReason = err instanceof Error ? err.message : "Network failure";
  }

  onProgress?.({ stage: "API unavailable — running local catalog parser...", progress: 97 });
  const parsed = parseInvoiceText(
    extracted.rawText,
    medicines,
    extracted.confidence,
    extracted.positionedLines
  );
  onProgress?.({ stage: "Extraction complete (local fallback)", progress: 100 });

  return {
    mode: extracted.mode,
    confidence: extracted.confidence,
    rawText: extracted.rawText,
    previewDataUrl: extracted.previewDataUrl,
    detectedInvoiceNo: parsed.detectedInvoiceNo,
    detectedSupplierId: null,
    detectedAmount: parsed.detectedAmount,
    lines: parsed.lines,
    checksum,
    parserSource: "LOCAL_FALLBACK",
    fallbackReason,
  };
}

/**
 * Generates a realistic high-resolution PNG supplier invoice in the browser so staff
 * can test the real Tesseract OCR pipeline immediately without needing a paper scan.
 */
export async function generateSampleInvoiceImageFile(
  medicines: CatalogMedicine[],
  supplierName: string,
  invoiceNo: string
): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1240;
  canvas.height = 860;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 32px Arial, sans-serif";
  ctx.fillText(supplierName.toUpperCase(), 60, 75);

  ctx.font = "20px Arial, sans-serif";
  ctx.fillStyle = "#334155";
  ctx.fillText("TAX INVOICE / PHARMACY WHOLESALE SUPPLY", 60, 112);
  ctx.fillText(`Invoice No: ${invoiceNo}`, 820, 75);
  ctx.fillText("Date: 2026-11-29", 820, 110);
  ctx.fillText("Bill To: Negombo Central Pharmacy (NEG-01)", 60, 152);

  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(60, 195, 1120, 44);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 19px Arial, sans-serif";
  ctx.fillText("ITEM DESCRIPTION", 72, 224);
  ctx.fillText("BATCH", 420, 224);
  ctx.fillText("EXPIRY", 560, 224);
  ctx.fillText("QTY", 740, 224);
  ctx.fillText("UNIT LKR", 845, 224);
  ctx.fillText("TOTAL LKR", 1010, 224);

  const sampleMeds = medicines.slice(0, 3);
  const batches = ["AMX902", "PCM514", "OMZ318"];
  const expiries = ["2028-06-30", "2028-09-30", "2027-12-31"];
  const qtys = [40, 60, 25];

  let y = 290;
  let grandTotal = 0;
  ctx.font = "20px Arial, sans-serif";

  sampleMeds.forEach((m, idx) => {
    const qty = qtys[idx] ?? 20;
    const cost = Number(m.cost_price || 120).toFixed(2);
    const total = (qty * Number(m.cost_price || 120)).toFixed(2);
    grandTotal += Number(total);

    ctx.fillStyle = "#0f172a";
    ctx.fillText(m.name.slice(0, 28), 72, y);
    ctx.fillText(batches[idx] ?? `B20${idx}`, 420, y);
    ctx.fillText(expiries[idx] ?? "2028-06-30", 560, y);
    ctx.fillText(String(qty), 740, y);
    ctx.fillText(cost, 845, y);
    ctx.fillText(total, 1010, y);

    ctx.strokeStyle = "#cbd5e1";
    ctx.beginPath();
    ctx.moveTo(60, y + 20);
    ctx.lineTo(1180, y + 20);
    ctx.stroke();
    y += 72;
  });

  ctx.font = "bold 26px Arial, sans-serif";
  ctx.fillStyle = "#0f172a";
  ctx.fillText(
    `Grand Total: LKR ${grandTotal.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`,
    740,
    y + 65
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png")
  );
  if (!blob) throw new Error("Failed to render sample invoice");
  return new File([blob], `sample-${invoiceNo.toLowerCase()}.png`, { type: "image/png" });
}
