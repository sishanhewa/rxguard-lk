import os
import subprocess
from pathlib import Path
from PIL import Image, ImageEnhance, ImageFilter

OUT_DIR = Path(__file__).resolve().parent
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def render_html_to_pdf(html: str, pdf_path: Path) -> None:
    tmp_html = OUT_DIR / f"_tmp_{pdf_path.stem}.html"
    tmp_html.write_text(html, encoding="utf-8")
    try:
        subprocess.run(
            [
                CHROME,
                "--headless",
                "--disable-gpu",
                "--no-pdf-header-footer",
                f"--print-to-pdf={pdf_path}",
                f"file://{tmp_html}",
            ],
            check=True,
            capture_output=True,
        )
    finally:
        if tmp_html.exists():
            tmp_html.unlink()


def pdf_to_png(pdf_path: Path, png_path: Path, dpi: int = 175) -> None:
    subprocess.run(
        [
            "gs",
            "-dNOPAUSE",
            "-dBATCH",
            "-sDEVICE=png16m",
            f"-r{dpi}",
            "-dFirstPage=1",
            "-dLastPage=1",
            f"-sOutputFile={png_path}",
            str(pdf_path),
        ],
        check=True,
        capture_output=True,
    )


def build_invoice_html(
    *,
    supplier_name: str,
    supplier_meta: str,
    invoice_no: str,
    invoice_date: str,
    po_ref: str,
    payment_terms: str,
    accent: str,
    rows: list[tuple[str, str, str, int, float]],
    footer_note: str,
    mono_table: bool = False,
) -> str:
    row_html = []
    grand_total = 0.0
    for idx, (desc, batch, exp, qty, unit_cost) in enumerate(rows, start=1):
        line_total = qty * unit_cost
        grand_total += line_total
        row_html.append(
            f"""
            <tr>
              <td class="c-idx">{idx}</td>
              <td class="c-desc">{desc}</td>
              <td class="c-batch">{batch}</td>
              <td class="c-exp">{exp}</td>
              <td class="c-num">{qty}</td>
              <td class="c-num">{unit_cost:,.2f}</td>
              <td class="c-num">{line_total:,.2f}</td>
            </tr>
            """
        )

    table_font = "'Courier New', Courier, monospace" if mono_table else "'Helvetica Neue', Arial, sans-serif"

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
  @page {{ size: A4; margin: 14mm; }}
  * {{ box-sizing: border-box; }}
  body {{
    font-family: 'Helvetica Neue', Arial, sans-serif;
    color: #0f172a;
    margin: 0;
    padding: 0;
    font-size: 13px;
    background: #ffffff;
  }}
  .header {{
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    border-bottom: 3px solid {accent};
    padding-bottom: 14px;
    margin-bottom: 18px;
  }}
  .sup-name {{
    font-size: 22px;
    font-weight: 800;
    color: {accent};
    letter-spacing: -0.02em;
  }}
  .sup-sub {{
    font-size: 12px;
    color: #475569;
    margin-top: 4px;
  }}
  .doc-title {{
    text-align: right;
  }}
  .doc-title h1 {{
    margin: 0;
    font-size: 20px;
    letter-spacing: 0.04em;
    color: #0f172a;
  }}
  .meta-box {{
    margin-top: 6px;
    font-size: 12.5px;
    line-height: 1.55;
    color: #1e293b;
  }}
  .parties {{
    display: flex;
    justify-content: space-between;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 12px 16px;
    margin-bottom: 18px;
    font-size: 12.5px;
    line-height: 1.55;
  }}
  .label {{
    font-size: 10.5px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #64748b;
    font-weight: 700;
    margin-bottom: 3px;
  }}
  table {{
    width: 100%;
    border-collapse: collapse;
    font-family: {table_font};
    font-size: 12.5px;
  }}
  thead th {{
    background: {accent};
    color: #ffffff;
    text-align: left;
    padding: 9px 8px;
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }}
  thead th.c-num {{ text-align: right; }}
  tbody td {{
    padding: 11px 8px;
    border-bottom: 1px solid #e2e8f0;
    vertical-align: middle;
  }}
  .c-idx {{ width: 28px; color: #64748b; }}
  .c-desc {{ font-weight: 600; color: #0f172a; }}
  .c-batch {{ font-family: 'Courier New', monospace; font-weight: 700; }}
  .c-exp {{ white-space: nowrap; }}
  .c-num {{ text-align: right; white-space: nowrap; }}
  .totals {{
    margin-top: 20px;
    display: flex;
    justify-content: flex-end;
  }}
  .totals-card {{
    width: 290px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    padding: 12px 14px;
    background: #f8fafc;
  }}
  .tot-row {{
    display: flex;
    justify-content: space-between;
    margin-bottom: 6px;
    font-size: 12.5px;
  }}
  .tot-grand {{
    border-top: 2px solid {accent};
    padding-top: 8px;
    margin-top: 8px;
    font-size: 15px;
    font-weight: 800;
    color: #0f172a;
    margin-bottom: 0;
  }}
  .footer {{
    margin-top: 32px;
    padding-top: 12px;
    border-top: 1px dashed #cbd5e1;
    font-size: 11.5px;
    color: #475569;
    display: flex;
    justify-content: space-between;
  }}
</style>
</head>
<body>
  <div class="header">
    <div>
      <div class="sup-name">{supplier_name}</div>
      <div class="sup-sub">{supplier_meta}</div>
    </div>
    <div class="doc-title">
      <h1>TAX INVOICE</h1>
      <div class="meta-box">
        <div><strong>Invoice No:</strong> {invoice_no}</div>
        <div><strong>Date:</strong> {invoice_date}</div>
        <div><strong>PO Reference:</strong> {po_ref}</div>
      </div>
    </div>
  </div>

  <div class="parties">
    <div>
      <div class="label">Bill To</div>
      <div><strong>Negombo Central Pharmacy</strong> (Branch NEG-01)</div>
      <div>No. 142 Main Street, Negombo, Sri Lanka</div>
      <div>NMRA Retail License: NMRA/WP/NEG-2041</div>
    </div>
    <div style="text-align:right;">
      <div class="label">Dispatch &amp; Terms</div>
      <div>Terms: {payment_terms}</div>
      <div>Currency: LKR</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>Item Description</th>
        <th>Batch</th>
        <th>Expiry</th>
        <th class="c-num">Qty</th>
        <th class="c-num">Unit LKR</th>
        <th class="c-num">Total LKR</th>
      </tr>
    </thead>
    <tbody>
      {"".join(row_html)}
    </tbody>
  </table>

  <div class="totals">
    <div class="totals-card">
      <div class="tot-row"><span>Subtotal</span><span>LKR {grand_total:,.2f}</span></div>
      <div class="tot-row"><span>VAT / Tax</span><span>LKR 0.00</span></div>
      <div class="tot-row tot-grand"><span>Grand Total</span><span>LKR {grand_total:,.2f}</span></div>
    </div>
  </div>

  <div class="footer">
    <div>{footer_note}</div>
    <div>Authorised Dispatch Signatory</div>
  </div>
</body>
</html>"""


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Digital PDF Invoice (PDF_TEXT path)
    pdf_1 = OUT_DIR / "INV-901_SPC_Digital.pdf"
    html_1 = build_invoice_html(
        supplier_name="State Pharmaceuticals Corp (SPC)",
        supplier_meta="Colombo 01 Wholesale Desk · Tel: +94 11 232 0356 · VAT Reg: 114002910-7000",
        invoice_no="INV-901",
        invoice_date="2026-11-29",
        po_ref="PO-2026-104",
        payment_terms="Net 30 Days",
        accent="#0f3d5e",
        rows=[
            ("Paracetamol 500 mg (Panadol)", "PCM801", "2028-09-30", 100, 150.00),
            ("Amoxicillin 250 mg (Amoxil)", "AMX712", "2028-06-30", 50, 300.00),
            ("Vitamin C 500 mg (Redoxon)", "VTC409", "2028-12-31", 80, 180.00),
            ("Oral Rehydration Salts (ORS)", "ORS550", "2027-11-30", 40, 210.00),
        ],
        footer_note="Digital supplier invoice — embedded PDF text layer ready for instant extraction.",
    )
    render_html_to_pdf(html_1, pdf_1)

    # 2. Crisp PNG Invoice Photo (IMAGE_OCR path)
    tmp_pdf_2 = OUT_DIR / "_tmp_inv902.pdf"
    png_2 = OUT_DIR / "INV-902_Hemas_CleanPhoto.png"
    html_2 = build_invoice_html(
        supplier_name="Hemas Pharmaceuticals (Pvt) Ltd",
        supplier_meta="Wattala Distribution Hub · Tel: +94 11 473 1731 · Cold & Ambient Supply",
        invoice_no="INV-902",
        invoice_date="2026-11-29",
        po_ref="PO-2026-108",
        payment_terms="Net 15 Days",
        accent="#0b7b79",
        rows=[
            ("Atorvastatin 20 mg Tablets", "ATV615", "2028-08-31", 30, 900.00),
            ("Dextromethorphan Cough Syrup", "DXM220", "2028-03-31", 45, 280.00),
            ("Paracetamol 500 mg (Panadol)", "PCM819", "2029-01-31", 60, 150.00),
        ],
        footer_note="Goods checked at Negombo Central Pharmacy receiving bay.",
    )
    render_html_to_pdf(html_2, tmp_pdf_2)
    pdf_to_png(tmp_pdf_2, png_2, dpi=180)
    tmp_pdf_2.unlink()

    # 3. Image-Only Scanned PDF (PDF_OCR fallback path — zero embedded text)
    tmp_pdf_3 = OUT_DIR / "_tmp_inv903.pdf"
    tmp_png_3 = OUT_DIR / "_tmp_inv903.png"
    pdf_3 = OUT_DIR / "INV-903_ColdChain_Scanned.pdf"
    html_3 = build_invoice_html(
        supplier_name="Ceylon Pharma Distributors",
        supplier_meta="Cold-Chain Dispatch Desk · Tel: +94 11 269 4410 · Temp Verified 2-8 C",
        invoice_no="INV-903",
        invoice_date="2026-11-29",
        po_ref="PO-2026-112",
        payment_terms="Cash on Delivery",
        accent="#1e3a5f",
        rows=[
            ("Insulin Glargine 100U/mL", "INS904", "2027-10-31", 20, 850.00),
            ("Alprazolam 0.5 mg (Schedule III)", "ALP331", "2028-05-31", 15, 420.00),
        ],
        footer_note="Cold-chain pack delivered in insulated cool box (4.2 C).",
    )
    render_html_to_pdf(html_3, tmp_pdf_3)
    pdf_to_png(tmp_pdf_3, tmp_png_3, dpi=175)
    tmp_pdf_3.unlink()

    # Simulate slight camera/scanner paper look & save strictly as raster image PDF (no text layer)
    img3 = Image.open(tmp_png_3).convert("RGB")
    img3 = img3.rotate(-0.6, resample=Image.Resampling.BICUBIC, expand=True, fillcolor=(247, 245, 240))
    img3 = ImageEnhance.Contrast(img3).enhance(0.92)
    img3.save(pdf_3, "PDF", resolution=160.0)
    tmp_png_3.unlink()

    # 4. Challenging Scan Photo with 1 exception row (tests MATCHED vs REVIEW)
    tmp_pdf_4 = OUT_DIR / "_tmp_inv904.pdf"
    png_4 = OUT_DIR / "INV-904_LankaPharma_ReviewTest.png"
    html_4 = build_invoice_html(
        supplier_name="Lanka Pharma Dist",
        supplier_meta="Colombo Central Depot · Delivery Note / Wholesale Invoice",
        invoice_no="INV-904",
        invoice_date="2026-11-29",
        po_ref="PO-2026-115",
        payment_terms="Net 30 Days",
        accent="#334155",
        rows=[
            ("Amoxicillin 250 mg (Amoxil)", "AMX799", "08/2028", 40, 300.00),
            ("Vitamin C 500 mg Ascorbic", "-", "2028-11-30", 25, 180.00),
            ("Oral Rehydration Salts (ORS)", "ORS612", "2028-04-30", 50, 210.00),
        ],
        footer_note="Row 2 intentionally omits batch code to test pharmacist REVIEW exception queue.",
        mono_table=True,
    )
    render_html_to_pdf(html_4, tmp_pdf_4)
    pdf_to_png(tmp_pdf_4, png_4, dpi=170)
    tmp_pdf_4.unlink()

    # Slightly soften contrast on png_4 like a real counter phone scan
    img4 = Image.open(png_4).convert("RGB")
    img4 = ImageEnhance.Contrast(img4).enhance(0.88).filter(ImageFilter.GaussianBlur(radius=0.3))
    img4.save(png_4)

    for f in sorted(OUT_DIR.iterdir()):
        if f.suffix in {".pdf", ".png"}:
            print(f"{f.name}: {f.stat().st_size} bytes")


if __name__ == "__main__":
    main()
