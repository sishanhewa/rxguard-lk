#!/usr/bin/env python3
"""Generates RxGuard LK User Operations & Workflow Manual HTML and renders to A4 PDF."""
import base64
import os
import subprocess

BASE_DIR = "/Users/sishanhewapathirana/.gemini/antigravity/scratch/rxguard-lk/docs"
ASSETS = os.path.join(BASE_DIR, "assets")
HTML_PATH = os.path.join(BASE_DIR, "RxGuard_LK_User_Operations_Manual.html")
PDF_PATH = os.path.join(BASE_DIR, "RxGuard_LK_User_Operations_Manual.pdf")


def img_uri(filename: str) -> str:
    path = os.path.join(ASSETS, filename)
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    return f"data:image/png;base64,{b64}"


LOGO_URI = img_uri("cinec_logo.png")
IMG_DASH = img_uri("screen_dashboard.png")
IMG_POS = img_uri("screen_pos.png")
IMG_TEMP = img_uri("screen_temperature.png")
IMG_STOCK = img_uri("screen_stocks.png")

TOC_ITEMS = [
    ("1. System Overview & Full A-to-Z Pharmacy Day", 2),
    ("2. Staff Accounts, Roles & Signing In", 3),
    ("3. Morning Opening Checklist & Priority Alerts", 4),
    ("4. How New Stock Is Added (Orders, Invoices & Goods Receipt)", 5),
    ("5. How Stock Is Managed (FEFO, Batches & Adjustments)", 6),
    ("6. Counter POS Billing — Step 1: Scanning & Adding Medicines", 7),
    ("7. Counter POS Billing — Steps 2 & 3: Prescriptions, Payment & Receipts", 8),
    ("8. Sales History, Reprints, Refunds & The Legal Drug Register", 9),
    ("9. Expiry Monitoring, Supplier Returns & Safe Disposal", 10),
    ("10. Cold-Chain Monitoring & Fridge Temperature Excursions", 11),
    ("11. Partner Pharmacy Stock Network & Batch Recalls", 12),
    ("12. Daily Finance, Closing Checks, Reports & Settings", 13),
    ("13. Quick Reference: Safety Locks & Troubleshooting Cheat Sheet", 14),
]

CSS = """
@page {
  size: A4;
  margin: 0;
}
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  color: #1e293b;
  background: #ffffff;
  font-size: 9.4pt;
  line-height: 1.46;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.page {
  width: 210mm;
  height: 297mm;
  padding: 16mm 18mm 15mm 18mm;
  position: relative;
  page-break-after: always;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: #ffffff;
}
.page:last-child {
  page-break-after: auto;
}
.page-body {
  flex: 1;
}
/* Running Header (pages 2+) */
.running-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  padding-bottom: 5px;
  border-bottom: 1.5px solid #b58d3d;
  margin-bottom: 14px;
}
.rh-left {
  font-size: 8pt;
  font-weight: 800;
  letter-spacing: 0.05em;
  color: #102d4c;
  text-transform: uppercase;
}
.rh-right {
  font-size: 7.8pt;
  color: #64748b;
}
/* Running Footer */
.running-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 6px;
  border-top: 0.75px solid #cbd5e1;
  font-size: 7.8pt;
  color: #64748b;
  margin-top: 8px;
}
.rf-page {
  font-weight: 700;
  color: #102d4c;
}
/* Cover Page */
.cover-logo {
  height: 48px;
  width: auto;
  margin-bottom: 20px;
}
.cover-title {
  font-size: 25pt;
  font-weight: 800;
  line-height: 1.15;
  color: #102d4c;
  margin: 0 0 8px 0;
  letter-spacing: -0.02em;
}
.cover-subtitle {
  font-size: 11.5pt;
  font-weight: 700;
  color: #1e3a5f;
  margin: 0 0 14px 0;
}
.cover-meta {
  font-size: 8.8pt;
  color: #475569;
  line-height: 1.55;
  margin-bottom: 18px;
}
.cover-meta strong {
  color: #0f172a;
}
.cover-rule {
  border: 0;
  border-top: 1px solid #cbd5e1;
  margin: 14px 0 18px 0;
}
.toc-heading {
  font-size: 12.5pt;
  font-weight: 800;
  color: #102d4c;
  margin: 0 0 12px 0;
}
.toc-list {
  list-style: none;
  padding: 0;
  margin: 0;
}
.toc-item {
  display: flex;
  align-items: baseline;
  margin-bottom: 8px;
  font-size: 9.4pt;
}
.toc-title {
  color: #102d4c;
  font-weight: 600;
}
.toc-dots {
  flex: 1;
  border-bottom: 1px dotted #94a3b8;
  margin: 0 8px;
}
.toc-page {
  font-weight: 700;
  color: #102d4c;
}
.cover-box {
  margin-top: 22px;
  background: #f4f8fa;
  border-left: 3.5px solid #0b7b79;
  padding: 11px 14px;
  border-radius: 0 6px 6px 0;
  font-size: 8.6pt;
  color: #334155;
}
/* Typography & Blocks */
h2.sec-title {
  font-size: 14.5pt;
  font-weight: 800;
  color: #102d4c;
  margin: 0 0 8px 0;
  letter-spacing: -0.01em;
}
h3.sub-title {
  font-size: 10.5pt;
  font-weight: 700;
  color: #0b7b79;
  margin: 11px 0 5px 0;
}
p {
  margin: 0 0 7px 0;
}
ul, ol {
  margin: 4px 0 8px 0;
  padding-left: 18px;
}
li {
  margin-bottom: 3px;
}
/* Tables */
table.doc-table {
  width: 100%;
  border-collapse: collapse;
  margin: 7px 0 10px 0;
  font-size: 8.4pt;
}
table.doc-table th {
  background: #eef4f8;
  color: #102d4c;
  font-weight: 700;
  text-align: left;
  padding: 6px 8px;
  border-bottom: 1.5px solid #cbd5e1;
}
table.doc-table td {
  padding: 5.5px 8px;
  border-bottom: 1px solid #e2e8f0;
  vertical-align: top;
}
/* Notation / Callout boxes */
.callout {
  border-radius: 6px;
  padding: 8px 11px;
  margin: 8px 0;
  font-size: 8.5pt;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
}
.callout-rule {
  border-left: 4px solid #0b7b79;
  background: #eef7f6;
  border-color: #bfe0de;
}
.callout-warn {
  border-left: 4px solid #b91c1c;
  background: #fef2f2;
  border-color: #fecaca;
}
.callout-tip {
  border-left: 4px solid #b58d3d;
  background: #fefce8;
  border-color: #fde68a;
}
.callout-label {
  font-size: 7.5pt;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 2px;
  display: block;
}
.callout-rule .callout-label { color: #0b7b79; }
.callout-warn .callout-label { color: #b91c1c; }
.callout-tip .callout-label { color: #92400e; }

/* Badges */
.badge {
  display: inline-block;
  padding: 1.5px 7px;
  border-radius: 999px;
  font-size: 7.4pt;
  font-weight: 700;
  border: 1px solid transparent;
}
.b-green { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.b-yellow { background: #fffbeb; color: #b45309; border-color: #fde68a; }
.b-red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
.b-slate { background: #f1f5f9; color: #334155; border-color: #cbd5e1; }

/* Wireframe & Screenshot containers */
.figure-box {
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #f8fafc;
  padding: 8px;
  margin: 8px 0;
}
.figure-title {
  font-size: 7.6pt;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 6px;
  display: flex;
  justify-content: space-between;
}
.screenshot-img {
  width: 100%;
  max-height: 82mm;
  object-fit: contain;
  border-radius: 5px;
  border: 1px solid #dbe4ea;
  background: #ffffff;
  display: block;
}
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
"""


def wrap_page(page_num: int, title: str, body_html: str) -> str:
    return f"""
<section class="page">
  <div class="page-body">
    <div class="running-header">
      <div class="rh-left">RxGuard LK — User Manual</div>
      <div class="rh-right">CINEC Campus Sri Lanka / {title}</div>
    </div>
    {body_html}
  </div>
  <div class="running-footer">
    <div>RxGuard LK Smart Pharmacy Management &amp; POS · User Operations Guide</div>
    <div class="rf-page">{page_num}</div>
  </div>
</section>
"""


def build_cover_page() -> str:
    toc_rows = "\n".join(
        f'<li class="toc-item"><span class="toc-title">{t}</span><span class="toc-dots"></span><span class="toc-page">{p}</span></li>'
        for t, p in TOC_ITEMS
    )
    return f"""
<section class="page">
  <div class="page-body">
    <img src="{LOGO_URI}" alt="CINEC Campus Sri Lanka" class="cover-logo" />
    <h1 class="cover-title">RxGuard LK<br/>User Operations &amp; Workflow Manual</h1>
    <div class="cover-subtitle">Smart Pharmacy Management, POS &amp; Clinical Compliance Guide</div>
    <div class="cover-meta">
      <div><strong>Institution:</strong> CINEC Campus, Malabe, Sri Lanka (Group 06 Project)</div>
      <div><strong>Target pharmacy:</strong> Negombo Central Pharmacy (Currency: LKR · Timezone: Asia/Colombo)</div>
      <div><strong>Document purpose:</strong> Non-technical step-by-step user guide with UI wireframes, rules, and notations · 29 November 2026</div>
    </div>
    <hr class="cover-rule" />
    <h2 class="toc-heading">Contents</h2>
    <ul class="toc-list">
      {toc_rows}
    </ul>
    <div class="cover-box">
      <strong style="color:#102d4c;">How to read this manual:</strong> Every section explains one real-world pharmacy task in plain language—what screen to open, what buttons to click, what safety rules protect patients and stock, and what a wireframe or live screen looks like.
    </div>
  </div>
  <div class="running-footer">
    <div>RxGuard LK / CINEC Campus Sri Lanka</div>
    <div class="rf-page">1</div>
  </div>
</section>
"""


def build_page_2() -> str:
    # A-to-Z Flowchart SVG + Status Notations
    flowchart_svg = """
<svg viewBox="0 0 680 182" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <defs>
    <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#0b7b79"/>
    </marker>
  </defs>
  <!-- Row 1: Morning & Stock In -->
  <rect x="8" y="10" width="118" height="52" rx="7" fill="#102d4c"/>
  <text x="67" y="30" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">A. Staff Sign-In</text>
  <text x="67" y="45" text-anchor="middle" fill="#cbd5e1" font-size="8">Role &amp; permissions</text>
  <line x1="126" y1="36" x2="148" y2="36" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="150" y="10" width="126" height="52" rx="7" fill="#0b7b79"/>
  <text x="213" y="30" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">B. Morning Opening</text>
  <text x="213" y="45" text-anchor="middle" fill="#e2f5f4" font-size="8">Float + unlock POS</text>
  <line x1="276" y1="36" x2="298" y2="36" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="300" y="10" width="122" height="52" rx="7" fill="#eef7f6" stroke="#0b7b79" stroke-width="1.3"/>
  <text x="361" y="30" text-anchor="middle" fill="#102d4c" font-size="9.5" font-weight="700">C. Fridge Temp Check</text>
  <text x="361" y="45" text-anchor="middle" fill="#475569" font-size="8">10 AM / 7 PM review</text>
  <line x1="422" y1="36" x2="444" y2="36" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="446" y="10" width="224" height="52" rx="7" fill="#eef7f6" stroke="#0b7b79" stroke-width="1.3"/>
  <text x="558" y="30" text-anchor="middle" fill="#102d4c" font-size="9.5" font-weight="700">D. Receive Stock (PO → Invoice → GRN)</text>
  <text x="558" y="45" text-anchor="middle" fill="#475569" font-size="8">3-way match posts verified batches only</text>

  <!-- Connector down -->
  <path d="M 558 62 L 558 82 L 67 82 L 67 98" fill="none" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <!-- Row 2: Counter, Safety & Close -->
  <rect x="8" y="100" width="150" height="58" rx="7" fill="#0b7b79"/>
  <text x="83" y="121" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">E. POS 3-Step Billing</text>
  <text x="83" y="135" text-anchor="middle" fill="#e2f5f4" font-size="8">1. Items (FEFO) → 2. RX</text>
  <text x="83" y="147" text-anchor="middle" fill="#e2f5f4" font-size="8">→ 3. Pay &amp; Receipt</text>
  <line x1="158" y1="129" x2="180" y2="129" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="182" y="100" width="146" height="58" rx="7" fill="#ffffff" stroke="#102d4c" stroke-width="1.3"/>
  <text x="255" y="121" text-anchor="middle" fill="#102d4c" font-size="9.5" font-weight="700">F. Legal Drug Register</text>
  <text x="255" y="135" text-anchor="middle" fill="#475569" font-size="8">Auto-logged from RX</text>
  <text x="255" y="147" text-anchor="middle" fill="#475569" font-size="8">&amp; Partner Hold if OOS</text>
  <line x1="328" y1="129" x2="350" y2="129" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="352" y="100" width="150" height="58" rx="7" fill="#fffbeb" stroke="#b58d3d" stroke-width="1.3"/>
  <text x="427" y="121" text-anchor="middle" fill="#92400e" font-size="9.5" font-weight="700">G. Expiry, Returns &amp; Recalls</text>
  <text x="427" y="135" text-anchor="middle" fill="#78350f" font-size="8">3/6/12-mo bands, refunds</text>
  <text x="427" y="147" text-anchor="middle" fill="#78350f" font-size="8">quarantined, disposal log</text>
  <line x1="502" y1="129" x2="524" y2="129" stroke="#0b7b79" stroke-width="2" marker-end="url(#arr)"/>

  <rect x="526" y="100" width="144" height="58" rx="7" fill="#102d4c"/>
  <text x="598" y="121" text-anchor="middle" fill="#fff" font-size="9.5" font-weight="700">H. Day Close &amp; Audit</text>
  <text x="598" y="135" text-anchor="middle" fill="#cbd5e1" font-size="8">Cash/Card/QR tally +</text>
  <text x="598" y="147" text-anchor="middle" fill="#cbd5e1" font-size="8">CSV &amp; PDF exports</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">1. System Overview &amp; Full A-to-Z Pharmacy Day</h2>
<p><strong>RxGuard LK</strong> is an all-in-one pharmacy operations and point-of-sale (POS) system designed for daily Sri Lankan pharmacy workflows. It connects counter billing directly to batch-level stock, expiry monitoring, supplier returns, fridge temperature controls, partner pharmacy availability, and end-of-day cash reconciliation.</p>

<div class="figure-box">
  <div class="figure-title"><span>Diagram 1 — Full Daily Workflow (Point A to Z)</span><span>Negombo Central Pharmacy</span></div>
  {flowchart_svg}
</div>

<h3 class="sub-title">Common Notations &amp; Color Badges Used Across All Screens</h3>
<p>Every screen uses consistent status badges so staff can recognize safe vs. blocked stock immediately:</p>
<table class="doc-table">
  <thead>
    <tr><th style="width:22%;">Badge / Notation</th><th style="width:26%;">Where You See It</th><th>What It Means &amp; System Condition</th></tr>
  </thead>
  <tbody>
    <tr><td><span class="badge b-green">GREEN</span> / <span class="badge b-green">DONE</span> / <span class="badge b-green">VERIFIED</span></td><td>Stocks, Expiry, Opening, RX</td><td>Safe and approved. Stock is eligible for sale (&gt; 6 months to expiry).</td></tr>
    <tr><td><span class="badge b-yellow">YELLOW</span> / <span class="badge b-yellow">REVIEW</span></td><td>Stocks, Expiry, Invoices, Alerts</td><td>Needs attention soon (3–6 months to expiry, or pending staff check).</td></tr>
    <tr><td><span class="badge b-red">RED</span> / <span class="badge b-red">URGENT</span></td><td>Expiry Monitor, Alerts</td><td>Near expiry (0–3 months left) or supplier return deadline within 30 days.</td></tr>
    <tr><td><span class="badge b-red">EXPIRED</span> / <span class="badge b-red">RECALLED</span></td><td>Stocks, POS, Recalls</td><td><strong>Strictly blocked at POS.</strong> Cannot be sold; must go to Quarantine / Disposal.</td></tr>
    <tr><td><span class="badge b-red">QUARANTINE</span> / <span class="badge b-red">HOLD</span></td><td>Stocks, Cold-Chain, Refunds</td><td>Isolated stock (fridge excursion or customer return). Blocked until pharmacist disposition.</td></tr>
    <tr><td><span class="badge b-slate">OTC</span> vs <span class="badge b-yellow">RX</span></td><td>POS Counter, Drug Register</td><td><strong>OTC</strong> sells immediately; <strong>RX</strong> requires pharmacist prescription verification before payment.</td></tr>
  </tbody>
</table>

<div class="callout callout-rule">
  <span class="callout-label">Core Principle</span>
  Every critical action—unlocking morning POS, selling a batch, adjusting stock, handling a refund, or exporting a report—automatically records <strong>who did it</strong>, <strong>what changed</strong>, and <strong>the exact Sri Lanka time (Asia/Colombo)</strong>.
</div>
"""
    return wrap_page(2, "1. Overview & A-to-Z Workflow", body)


def build_page_3() -> str:
    login_wireframe = """
<svg viewBox="0 0 660 155" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="4" width="652" height="147" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/>
  <!-- Left dark panel -->
  <rect x="4" y="4" width="245" height="147" rx="8" fill="#102d4c"/>
  <rect x="235" y="4" width="14" height="147" fill="#102d4c"/>
  <rect x="4" y="4" width="6" height="147" fill="#0b7b79"/>
  <rect x="22" y="20" width="22" height="22" rx="5" fill="#0b7b79"/>
  <text x="33" y="35" text-anchor="middle" fill="#fff" font-size="14" font-weight="800">+</text>
  <text x="52" y="30" fill="#fff" font-size="11" font-weight="800">RxGuard LK</text>
  <text x="52" y="41" fill="#99f6e4" font-size="7">PHARMACY POS &amp; COMPLIANCE</text>
  <rect x="22" y="58" width="206" height="22" rx="4" fill="#1e3a5f"/>
  <text x="30" y="72" fill="#e2e8f0" font-size="7.5">✓ FEFO Batch Protection Active</text>
  <rect x="22" y="85" width="206" height="22" rx="4" fill="#1e3a5f"/>
  <text x="30" y="99" fill="#e2e8f0" font-size="7.5">✓ SLMC / NMRA Prescription Checks</text>
  <rect x="22" y="112" width="206" height="22" rx="4" fill="#1e3a5f"/>
  <text x="30" y="126" fill="#e2e8f0" font-size="7.5">✓ 2–8 °C Cold-Chain Safety Locks</text>

  <!-- Right sign in form -->
  <text x="275" y="27" fill="#102d4c" font-size="11.5" font-weight="800">Sign in to your account</text>
  <text x="275" y="39" fill="#64748b" font-size="7.5">Branch: Negombo Central Pharmacy (NEG-01)</text>
  <rect x="275" y="47" width="350" height="18" rx="4" fill="#f1f5f9"/>
  <rect x="277" y="49" width="172" height="14" rx="3" fill="#ffffff"/>
  <text x="363" y="59" text-anchor="middle" fill="#102d4c" font-size="7.5" font-weight="700">Sign in</text>
  <text x="537" y="59" text-anchor="middle" fill="#64748b" font-size="7.5" font-weight="700">Create account</text>

  <text x="275" y="76" fill="#334155" font-size="7.5" font-weight="700">Staff email</text>
  <rect x="275" y="80" width="350" height="18" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="283" y="92" fill="#64748b" font-size="7.5">pharmacist@rxguardlk.com</text>

  <text x="275" y="108" fill="#334155" font-size="7.5" font-weight="700">Password</text>
  <rect x="275" y="112" width="350" height="18" rx="4" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="283" y="124" fill="#64748b" font-size="7.5">••••••••••••</text>

  <rect x="275" y="135" width="350" height="13" rx="4" fill="#0b7b79"/>
  <text x="450" y="144" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="700">Sign in → Redirects to Dashboard</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">2. Staff Accounts, Roles &amp; Signing In</h2>
<p>Every staff member signs in with an individual email and password at <strong>/login</strong>. Shared logins are not used so the pharmacy always knows which pharmacist approved a prescription, adjusted a stock count, or closed the cash drawer.</p>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 1 — Staff Sign-In Portal (/login)</span><span>Individual Authentication</span></div>
  {login_wireframe}
</div>

<h3 class="sub-title">Staff Roles &amp; What Each Role Can Do</h3>
<table class="doc-table">
  <thead>
    <tr><th style="width:23%;">Role</th><th style="width:27%;">Staff Account Example</th><th>Allowed Actions &amp; Restrictions</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Owner / Manager</strong></td><td>Imashi Illangakon<br/><span style="color:#64748b;">owner@rxguardlk.com</span></td><td>Full access: financials, Day Close, PO &amp; supplier policy approvals, staff role changes, settings, POS, and reports.</td></tr>
    <tr><td><strong>Superintendent Pharmacist</strong></td><td>Dr. Nimali Fernando<br/><span style="color:#64748b;">superintendent@rxguardlk.com</span></td><td>Clinical oversight, prescription verification, Drug Register review &amp; amendments, recalls, disposal, and Day Close.</td></tr>
    <tr><td><strong>Pharmacist</strong></td><td>Sanduni Silva<br/><span style="color:#64748b;">pharmacist@rxguardlk.com</span></td><td>Counter POS, prescription sign-off, batch recalls, customer refunds, fridge excursion disposition, and Drug Register amendments.</td></tr>
    <tr><td><strong>Pharmacy Assistant</strong></td><td>Dilshan Jayasinghe<br/><span style="color:#64748b;">cashier@rxguardlk.com</span></td><td>OTC counter billing, barcode lookup, and invoice intake. <strong>Blocked</strong> from approving RX medicines, refunds, recalls, settings, or Day Close.</td></tr>
  </tbody>
</table>

<div class="callout callout-warn">
  <span class="callout-label">Security &amp; Access Conditions</span>
  <ul style="margin:2px 0 0 0;">
    <li><strong>Deactivated staff accounts</strong> are immediately stopped at sign-in with a clear message to contact the branch manager.</li>
    <li><strong>Only the Owner / Manager</strong> can promote or change another staff member's role inside <em>Settings</em>.</li>
    <li>If an unauthenticated user tries to open any workspace link (e.g., <code>/pos</code>), they are automatically routed to <code>/login</code> and returned to their page after signing in.</li>
  </ul>
</div>
"""
    return wrap_page(3, "2. Staff Roles & Signing In", body)


def build_page_4() -> str:
    opening_wireframe = """
<svg viewBox="0 0 660 120" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="4" width="652" height="112" rx="7" fill="#ffffff" stroke="#cbd5e1"/>
  <rect x="14" y="12" width="195" height="32" rx="5" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="22" y="25" fill="#64748b" font-size="7">Opening Cash Float</text>
  <text x="22" y="38" fill="#102d4c" font-size="10" font-weight="800">LKR 10,000</text>
  <rect x="218" y="12" width="210" height="32" rx="5" fill="#fef2f2" stroke="#fecaca"/>
  <text x="226" y="25" fill="#64748b" font-size="7">POS Gate Status</text>
  <text x="226" y="38" fill="#b91c1c" font-size="9.5" font-weight="800">BLOCKED until checks pass</text>
  <rect x="437" y="12" width="209" height="32" rx="5" fill="#ecfdf5" stroke="#a7f3d0"/>
  <text x="445" y="25" fill="#64748b" font-size="7">Sensors Online</text>
  <text x="445" y="38" fill="#047857" font-size="10" font-weight="800">3 / 3 Online</text>

  <text x="16" y="61" fill="#102d4c" font-size="8" font-weight="700">1. Night temperature review</text>
  <rect x="260" y="52" width="44" height="13" rx="6" fill="#fffbeb" stroke="#fde68a"/><text x="282" y="61" text-anchor="middle" fill="#b45309" font-size="7" font-weight="700">REVIEW</text>
  <rect x="545" y="51" width="98" height="15" rx="4" fill="#ffffff" stroke="#0b7b79"/><text x="594" y="61" text-anchor="middle" fill="#0b7b79" font-size="7" font-weight="700">Confirm check</text>

  <text x="16" y="79" fill="#102d4c" font-size="8" font-weight="700">2. Open temperature alerts</text>
  <rect x="260" y="70" width="44" height="13" rx="6" fill="#fef2f2" stroke="#fecaca"/><text x="282" y="79" text-anchor="middle" fill="#b91c1c" font-size="7" font-weight="700">OPEN</text>
  <rect x="545" y="69" width="98" height="15" rx="4" fill="#ffffff" stroke="#0b7b79"/><text x="594" y="79" text-anchor="middle" fill="#0b7b79" font-size="7" font-weight="700">Confirm check</text>

  <text x="16" y="97" fill="#102d4c" font-size="8" font-weight="700">3. Recall / expiry queue &amp; 4. Cash float</text>
  <rect x="260" y="88" width="44" height="13" rx="6" fill="#ecfdf5" stroke="#a7f3d0"/><text x="282" y="97" text-anchor="middle" fill="#047857" font-size="7" font-weight="700">DONE</text>
  <rect x="492" y="93" width="152" height="17" rx="4" fill="#0b7b79"/><text x="568" y="104" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="700">Verify All &amp; Unlock POS</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">3. Morning Opening Checklist &amp; Priority Alerts</h2>
<p>Every morning after signing in, staff start on the <strong>Dashboard</strong> to view daily revenue, gross profit, inventory value, and urgent alerts. Before the counter can complete its first sale, the pharmacy completes the <strong>Opening Checklist</strong>.</p>

<div class="figure-box">
  <div class="figure-title"><span>Live Screen 1 — RxGuard LK Dashboard (/dashboard)</span><span>Today at a Glance</span></div>
  <img src="{IMG_DASH}" alt="RxGuard Dashboard" class="screenshot-img" />
</div>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 2 — Daily Opening Checklist (/dashboard/opening)</span><span>POS Safety Gate</span></div>
  {opening_wireframe}
</div>

<div class="two-col">
  <div class="callout callout-rule">
    <span class="callout-label">How the Opening Gate Works</span>
    Each day starts with POS checkout locked. Staff verify the drawer cash float (e.g., LKR 10,000), review overnight fridge sensors, and confirm the recall/expiry queue. Once all 4 items are <strong>DONE</strong>, POS unlocks automatically.
  </div>
  <div class="callout callout-tip">
    <span class="callout-label">Priority Alerts Rule (/dashboard/alerts)</span>
    Alerts (fridge excursion, return deadlines, low stock, recalls) <strong>never disappear just because you viewed them</strong>. Staff must click <em>Acknowledge</em>, assign an owner, and enter resolution evidence before closing an alert.
  </div>
</div>
"""
    return wrap_page(4, "3. Morning Opening & Alerts", body)


def build_page_5() -> str:
    stock_in_wireframe = """
<svg viewBox="0 0 660 155" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <!-- Top Flow Strip -->
  <rect x="6" y="6" width="118" height="30" rx="5" fill="#eef7f6" stroke="#0b7b79"/><text x="65" y="24" text-anchor="middle" fill="#102d4c" font-size="8" font-weight="700">1. Demand Forecast</text>
  <text x="131" y="24" fill="#0b7b79" font-size="11" font-weight="800">→</text>
  <rect x="142" y="6" width="118" height="30" rx="5" fill="#eef7f6" stroke="#0b7b79"/><text x="201" y="24" text-anchor="middle" fill="#102d4c" font-size="8" font-weight="700">2. Approve PO</text>
  <text x="267" y="24" fill="#0b7b79" font-size="11" font-weight="800">→</text>
  <rect x="278" y="6" width="122" height="30" rx="5" fill="#eef7f6" stroke="#0b7b79"/><text x="339" y="24" text-anchor="middle" fill="#102d4c" font-size="8" font-weight="700">3. Scan Invoice (OCR)</text>
  <text x="407" y="24" fill="#0b7b79" font-size="11" font-weight="800">→</text>
  <rect x="418" y="6" width="114" height="30" rx="5" fill="#0b7b79"/><text x="475" y="24" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="700">4. 3-Way Match</text>
  <text x="539" y="24" fill="#0b7b79" font-size="11" font-weight="800">→</text>
  <rect x="550" y="6" width="104" height="30" rx="5" fill="#102d4c"/><text x="602" y="24" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="700">5. Post GRN Stock</text>

  <!-- Bottom Wireframe: GRN Posting Split -->
  <rect x="6" y="46" width="648" height="103" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="16" y="62" fill="#102d4c" font-size="8.5" font-weight="800">Goods Receipt / Stock Posting Preview (GRN-0042 · Invoice INV-A102)</text>
  <line x1="16" y1="68" x2="642" y2="68" stroke="#e2e8f0"/>
  <text x="16" y="80" fill="#64748b" font-size="7.5" font-weight="700">Medicine / Batch</text>
  <text x="235" y="80" fill="#64748b" font-size="7.5" font-weight="700">Qty</text>
  <text x="305" y="80" fill="#64748b" font-size="7.5" font-weight="700">Unit Cost</text>
  <text x="395" y="80" fill="#64748b" font-size="7.5" font-weight="700">Posting Decision</text>

  <text x="16" y="99" fill="#102d4c" font-size="8" font-weight="700">Paracetamol 500 mg / P251</text>
  <text x="235" y="99" fill="#102d4c" font-size="8">90</text>
  <text x="305" y="99" fill="#102d4c" font-size="8">LKR 150</text>
  <rect x="395" y="89" width="68" height="14" rx="7" fill="#ecfdf5" stroke="#a7f3d0"/><text x="429" y="99" text-anchor="middle" fill="#047857" font-size="7" font-weight="700">ACCEPTED</text>
  <text x="472" y="99" fill="#047857" font-size="7.5">→ Added to sellable shelf stock</text>

  <text x="16" y="121" fill="#102d4c" font-size="8" font-weight="700">Amoxicillin 250 mg / A322</text>
  <text x="235" y="121" fill="#102d4c" font-size="8">46</text>
  <text x="305" y="121" fill="#102d4c" font-size="8">LKR 300</text>
  <rect x="395" y="111" width="96" height="14" rx="7" fill="#fffbeb" stroke="#fde68a"/><text x="443" y="121" text-anchor="middle" fill="#b45309" font-size="7" font-weight="700">HOLD until verified</text>
  <text x="498" y="121" fill="#b45309" font-size="7.5">→ Not posted until matched</text>

  <rect x="496" y="131" width="146" height="14" rx="4" fill="#0b7b79"/>
  <text x="569" y="141" text-anchor="middle" fill="#ffffff" font-size="7.2" font-weight="700">Post Verified Lines to Stock</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">4. How New Stock Is Added (Orders, Invoices &amp; Goods Receipt)</h2>
<p>New medicines never appear on the shelf silently. Stock enters the pharmacy through a controlled 5-step receiving pipeline so quantities, batch codes, expiry dates, and supplier prices are verified first.</p>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 3 — Reorder to Stock Posting Pipeline (/suppliers → /invoices)</span><span>3-Way Match</span></div>
  {stock_in_wireframe}
</div>

<h3 class="sub-title">Step-by-Step: How Stock Is Ordered and Received</h3>
<ol>
  <li><strong>Check Reorder Suggestions (<code>/suppliers/purchase-orders</code>):</strong> The system calculates how much to order using average daily sales, distributor delivery lead time, and safety stock, then lets you click <strong>Generate Draft PO</strong>.</li>
  <li><strong>Manager Approves the PO (<code>/suppliers/po-review</code>):</strong> A draft PO stays advisory until a manager clicks <strong>Approve Purchase Order</strong>.</li>
  <li><strong>Upload Supplier Invoice (<code>/invoices/scan</code>):</strong> When boxes arrive, upload the invoice PDF or photo and enter the supplier invoice number. <em>If the same invoice number from that supplier already exists, the system rejects the duplicate immediately.</em></li>
  <li><strong>Verify OCR &amp; Physical Count (<code>/invoices/ocr</code>):</strong> Staff compare extracted product names, batch numbers, quantities, costs, and expiry dates against the physical boxes and click <strong>Verify Match</strong> on each confirmed line.</li>
  <li><strong>Post Goods Receipt / GRN (<code>/invoices/grn</code>):</strong> Clicking <strong>Post Verified Lines to Stock</strong> adds <em>only</em> <span class="badge b-green">MATCHED</span> lines to sellable batch stock and creates a permanent <code>goods_receipt</code> entry in the movement ledger. Any unmatched line stays on <span class="badge b-yellow">HOLD until verified</span>.</li>
</ol>

<div class="callout callout-rule">
  <span class="callout-label">Condition — Why Unverified Lines Stay Blocked</span>
  If an item on a supplier invoice has a wrong batch code, missing NMRA registration, or short quantity, it is held separately and <strong>never</strong> increments POS shelf stock until verified.
</div>
"""
    return wrap_page(5, "4. How New Stock Is Added", body)


def build_page_6() -> str:
    ledger_wireframe = """
<svg viewBox="0 0 660 112" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="4" width="420" height="104" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="14" y="20" fill="#102d4c" font-size="8.5" font-weight="800">Batch Movement Ledger — Vitamin C 500 mg / V104</text>
  <line x1="14" y1="26" x2="414" y2="26" stroke="#e2e8f0"/>
  <text x="14" y="38" fill="#64748b" font-size="7" font-weight="700">Date &amp; Time</text>
  <text x="125" y="38" fill="#64748b" font-size="7" font-weight="700">Movement</text>
  <text x="225" y="38" fill="#64748b" font-size="7" font-weight="700">Change</text>
  <text x="285" y="38" fill="#64748b" font-size="7" font-weight="700">Reference</text>
  <text x="368" y="38" fill="#64748b" font-size="7" font-weight="700">Balance</text>

  <text x="14" y="54" fill="#475569" font-size="7.5">01 Oct 2026 11:20</text><text x="125" y="54" fill="#102d4c" font-size="7.5" font-weight="600">Goods receipt</text><text x="225" y="54" fill="#047857" font-size="7.5" font-weight="700">+50</text><text x="285" y="54" fill="#475569" font-size="7.5">GRN-1008</text><text x="368" y="54" fill="#102d4c" font-size="7.5" font-weight="700">50</text>
  <text x="14" y="71" fill="#475569" font-size="7.5">04 Nov 2026 15:43</text><text x="125" y="71" fill="#102d4c" font-size="7.5" font-weight="600">Counter sale</text><text x="225" y="71" fill="#b91c1c" font-size="7.5" font-weight="700">-12</text><text x="285" y="71" fill="#475569" font-size="7.5">POS batch</text><text x="368" y="71" fill="#102d4c" font-size="7.5" font-weight="700">38</text>
  <text x="14" y="88" fill="#475569" font-size="7.5">20 Nov 2026 10:05</text><text x="125" y="88" fill="#102d4c" font-size="7.5" font-weight="600">Counter sale</text><text x="225" y="88" fill="#b91c1c" font-size="7.5" font-weight="700">-13</text><text x="285" y="88" fill="#475569" font-size="7.5">POS batch</text><text x="368" y="88" fill="#102d4c" font-size="7.5" font-weight="700">25</text>

  <!-- Right Adjustment form -->
  <rect x="434" y="4" width="222" height="104" rx="6" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="444" y="20" fill="#102d4c" font-size="8" font-weight="800">Authorized Stock Adjustment</text>
  <text x="444" y="34" fill="#475569" font-size="7">Quantity change (+ or -)</text>
  <rect x="444" y="38" width="202" height="16" rx="3" fill="#ffffff" stroke="#cbd5e1"/><text x="450" y="49" fill="#102d4c" font-size="7.5">-1</text>
  <text x="444" y="65" fill="#475569" font-size="7">Mandatory reason (required)</text>
  <rect x="444" y="69" width="202" height="16" rx="3" fill="#ffffff" stroke="#cbd5e1"/><text x="450" y="80" fill="#64748b" font-size="7">Damaged blister during shelf check</text>
  <rect x="444" y="89" width="202" height="15" rx="4" fill="#0b7b79"/><text x="545" y="99" text-anchor="middle" fill="#ffffff" font-size="7.2" font-weight="700">Post Adjustment &amp; Audit Log</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">5. How Stock Is Managed (FEFO, Batches &amp; Adjustments)</h2>
<p>Instead of tracking only a single total number per medicine, RxGuard LK tracks <strong>every individual batch</strong> with its own cost price, supplier, expiry date, return cutoff date, storage location, and safety status.</p>

<div class="figure-box">
  <div class="figure-title"><span>Live Screen 2 — Batch-Level Stock Inventory (/stocks)</span><span>FEFO &amp; Status Filters</span></div>
  <img src="{IMG_STOCK}" alt="Stock Inventory Screen" class="screenshot-img" />
</div>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 4 — Batch Movement History &amp; Adjustments (/stocks/batch)</span><span>Immutable Ledger</span></div>
  {ledger_wireframe}
</div>

<h3 class="sub-title">Rules That Protect Inventory Accuracy</h3>
<ul>
  <li><strong>FEFO (First Expiry, First Out):</strong> Among all eligible batches (<span class="badge b-green">GREEN</span>, <span class="badge b-yellow">YELLOW</span>, <span class="badge b-red">RED</span>), POS automatically picks the batch that expires earliest so stock does not sit on the shelf and go to waste.</li>
  <li><strong>No Silent Edits:</strong> You cannot simply type over a stock number. Any manual correction on <code>/stocks/batch</code> requires a written reason and permanently appends an adjustment line to the movement ledger.</li>
  <li><strong>No Negative Stock &amp; Concurrent Safety:</strong> If two cashiers attempt to sell the last remaining unit at the exact same moment, the system locks the batch row so only the first sale succeeds and the second sees an insufficient-stock notice.</li>
</ul>
"""
    return wrap_page(6, "5. How Stock Is Managed", body)


def build_page_7() -> str:
    body = f"""
<h2 class="sec-title">6. Counter POS Billing — Step 1: Scanning &amp; Adding Medicines</h2>
<p>The <strong>POS Counter</strong> (<code>/pos</code>) uses a guided <strong>3-step flow</strong>: <em>1. Add Items → 2. Prescription (when needed) → 3. Payment &amp; Receipt</em>. Cashiers never have to pick batch numbers manually.</p>

<div class="figure-box">
  <div class="figure-title"><span>Live Screen 3 — Guided POS Counter Step 1 (/pos)</span><span>Search, FEFO Auto-Pick &amp; Live Bill</span></div>
  <img src="{IMG_POS}" alt="POS Counter Screen" class="screenshot-img" />
</div>

<h3 class="sub-title">How Step 1 Works at the Counter</h3>
<ol>
  <li><strong>Search or Scan:</strong> Type a medicine name, generic name, or scan its barcode and press <code>Enter</code>. Matching eligible medicines appear as cards showing price, FEFO batch code, remaining units, and <span class="badge b-slate">OTC</span> or <span class="badge b-yellow">RX</span> tag.</li>
  <li><strong>Add to Bill:</strong> Click <strong>+ Add</strong>. Use <code>-</code> / <code>+</code> inside the right-hand cart to adjust quantity (capped automatically at the batch's available quantity) and enter any authorized discount in LKR.</li>
  <li><strong>Automatic Next Routing:</strong>
    <ul>
      <li>If your cart contains <strong>only OTC items</strong>, clicking the bottom button skips Step 2 and goes straight to <strong>Step 3: Payment</strong>.</li>
      <li>If your cart includes <strong>any RX item</strong> (e.g., Amoxicillin or Alprazolam), clicking <strong>Next: Verify Prescription</strong> takes you to Step 2.</li>
    </ul>
  </li>
</ol>

<div class="callout callout-warn">
  <span class="callout-label">Safety Condition — What Happens If Someone Scans Blocked Stock?</span>
  Toggle <em>Show blocked / out-of-stock</em> to see items currently marked <span class="badge b-red">EXPIRED</span>, <span class="badge b-red">RECALLED</span>, or <span class="badge b-red">QUARANTINE</span>. Clicking <strong>Add</strong> on any blocked item immediately stops it with a red warning banner explaining why it cannot be sold.
</div>
"""
    return wrap_page(7, "6. POS Billing — Step 1", body)


def build_page_8() -> str:
    step23_wireframe = """
<svg viewBox="0 0 660 225" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <!-- Left: Step 2 Prescription Check -->
  <rect x="4" y="4" width="320" height="216" rx="7" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="16" y="22" fill="#102d4c" font-size="9.5" font-weight="800">Step 2: Prescription Verification</text>
  <rect x="16" y="30" width="296" height="20" rx="4" fill="#fffbeb" stroke="#fde68a"/>
  <text x="24" y="43" fill="#92400e" font-size="7.5" font-weight="700">RX Items in Bill: Amoxicillin 250 mg (×1)</text>

  <text x="16" y="65" fill="#475569" font-size="7" font-weight="700">Prescription Ref</text>
  <rect x="16" y="69" width="92" height="17" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="22" y="80" fill="#102d4c" font-size="7.5">RX-087</text>
  <text x="116" y="65" fill="#475569" font-size="7" font-weight="700">Patient Ref</text>
  <rect x="116" y="69" width="96" height="17" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="122" y="80" fill="#102d4c" font-size="7.5">Walk-in Patient</text>
  <text x="220" y="65" fill="#475569" font-size="7" font-weight="700">SLMC No.</text>
  <rect x="220" y="69" width="92" height="17" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="226" y="80" fill="#102d4c" font-size="7.5">SLMC-24109</text>

  <rect x="16" y="96" width="296" height="18" rx="3" fill="#f8fafc" stroke="#e2e8f0"/><text x="24" y="108" fill="#102d4c" font-size="7.5">☑ Original prescription date &amp; signature checked</text>
  <rect x="16" y="118" width="296" height="18" rx="3" fill="#f8fafc" stroke="#e2e8f0"/><text x="24" y="130" fill="#102d4c" font-size="7.5">☑ Prescriber SLMC registration verified</text>
  <rect x="16" y="140" width="296" height="18" rx="3" fill="#f8fafc" stroke="#e2e8f0"/><text x="24" y="152" fill="#102d4c" font-size="7.5">☑ Medicine NMRA registration confirmed</text>
  <rect x="16" y="162" width="296" height="18" rx="3" fill="#f8fafc" stroke="#e2e8f0"/><text x="24" y="174" fill="#102d4c" font-size="7.5">☑ Dosage &amp; controlled medicine rules checked</text>

  <rect x="16" y="190" width="66" height="20" rx="4" fill="#fff" stroke="#cbd5e1"/><text x="49" y="203" text-anchor="middle" fill="#102d4c" font-size="7.5" font-weight="700">← Back</text>
  <rect x="148" y="190" width="164" height="20" rx="4" fill="#0b7b79"/><text x="230" y="203" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="700">Approve &amp; Next: Payment →</text>

  <!-- Right: Step 3 Payment & Receipt -->
  <rect x="336" y="4" width="320" height="216" rx="7" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="348" y="22" fill="#102d4c" font-size="9.5" font-weight="800">Step 3: Collect Payment &amp; Receipt</text>

  <rect x="348" y="32" width="94" height="26" rx="4" fill="#eef7f6" stroke="#0b7b79" stroke-width="1.3"/><text x="395" y="48" text-anchor="middle" fill="#0b7b79" font-size="8" font-weight="700">Cash</text>
  <rect x="449" y="32" width="94" height="26" rx="4" fill="#fff" stroke="#cbd5e1"/><text x="496" y="48" text-anchor="middle" fill="#475569" font-size="8" font-weight="700">Card</text>
  <rect x="550" y="32" width="94" height="26" rx="4" fill="#fff" stroke="#cbd5e1"/><text x="597" y="48" text-anchor="middle" fill="#475569" font-size="8" font-weight="700">QR Pay</text>

  <rect x="348" y="66" width="296" height="58" rx="5" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="358" y="80" fill="#334155" font-size="7.5" font-weight="700">Quick Cash: [Exact] [500] [1,000] [2,000] [5,000]</text>
  <rect x="358" y="86" width="276" height="17" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="366" y="98" fill="#102d4c" font-size="8.5" font-weight="800">LKR 1,500</text>
  <text x="358" y="116" fill="#475569" font-size="7.5">Change due:</text><text x="632" y="116" text-anchor="end" fill="#047857" font-size="8.5" font-weight="800">LKR 300</text>

  <rect x="348" y="132" width="296" height="48" rx="5" fill="#fff" stroke="#cbd5e1" stroke-dasharray="3,2"/>
  <text x="496" y="146" text-anchor="middle" fill="#102d4c" font-size="7.5" font-weight="700">Receipt Preview · Total: LKR 1,200</text>
  <text x="496" y="159" text-anchor="middle" fill="#64748b" font-size="7">Paracetamol ×2 (500) · Vitamin C ×1 (350) · Amoxicillin ×1 (400) -50</text>
  <text x="496" y="171" text-anchor="middle" fill="#0b7b79" font-size="7" font-weight="600">Deducts batch stock + writes Drug Register automatically</text>

  <rect x="348" y="190" width="144" height="20" rx="4" fill="#0b7b79"/><text x="420" y="203" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="700">Complete Sale (LKR 1,200)</text>
  <rect x="500" y="190" width="144" height="20" rx="4" fill="#eef7f6" stroke="#0b7b79"/><text x="572" y="203" text-anchor="middle" fill="#0b7b79" font-size="7.5" font-weight="700">Complete &amp; Print</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">7. Counter POS — Steps 2 &amp; 3: Prescriptions, Payment &amp; Receipts</h2>
<p>When selling prescription medicines or finishing payment, the counter guides staff cleanly through verification and settlement in one single transaction.</p>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 5 — Step 2 Prescription Check &amp; Step 3 Payment (/pos)</span><span>Atomic Checkout</span></div>
  {step23_wireframe}
</div>

<h3 class="sub-title">What Happens Behind the Scenes When You Click Complete Sale</h3>
<ol>
  <li><strong>Safety Validation:</strong> Confirms the daily opening checklist is unlocked, all batches are still valid, and any RX line has a verified prescription approved by a Pharmacist/Superintendent/Owner (never an Assistant).</li>
  <li><strong>Stock Deduction:</strong> Reduces the exact batch quantities on hand and records a negative <code>sale</code> line in each batch's movement ledger.</li>
  <li><strong>Automatic Drug Register Entry:</strong> For every RX medicine on the bill, a matching entry is created in the Legal Drug Register automatically.</li>
  <li><strong>Receipt View:</strong> Displays a formatted pharmacy receipt showing branch address, receipt number, cashier, payment method, change due, <strong>Print Receipt</strong>, and <strong>New Bill</strong>.</li>
</ol>

<div class="callout callout-tip">
  <span class="callout-label">Complete Sale vs. Complete &amp; Print</span>
  Click <strong>Complete Sale</strong> to save the bill and view the receipt on screen without opening the printer popup; click <strong>Complete &amp; Print</strong> to save the bill and immediately trigger the print dialog.
</div>
"""
    return wrap_page(8, "7. POS Steps 2 & 3", body)


def build_page_9() -> str:
    reg_wireframe = """
<svg viewBox="0 0 660 132" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <!-- Left: Refund Quarantine -->
  <rect x="4" y="4" width="320" height="124" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="14" y="20" fill="#102d4c" font-size="8.5" font-weight="800">Refund / Sale Reversal (/sales/refund)</text>
  <rect x="14" y="28" width="300" height="22" rx="4" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="22" y="42" fill="#102d4c" font-size="7.5">Original Sale: <tspan font-weight="700">POS-0125</tspan> (LKR 1,200) stays visible in history</text>
  <rect x="14" y="56" width="300" height="26" rx="4" fill="#fef2f2" stroke="#fecaca"/>
  <text x="22" y="68" fill="#b91c1c" font-size="7.5" font-weight="700">Returned Medicine → QUARANTINE (Never Auto-Restocked!)</text>
  <text x="22" y="78" fill="#7f1d1d" font-size="6.8">Placed in Disposal / Quarantine register pending pharmacist inspection</text>
  <rect x="14" y="90" width="300" height="26" rx="4" fill="#eef7f6" stroke="#bfe0de"/>
  <text x="22" y="102" fill="#0b7b79" font-size="7.5" font-weight="700">Pharmacist / Manager Approval Required</text>
  <text x="22" y="112" fill="#334155" font-size="6.8">Pharmacy Assistants cannot authorize cash/card reversals</text>

  <!-- Right: Drug Register Amendment -->
  <rect x="336" y="4" width="320" height="124" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="346" y="20" fill="#102d4c" font-size="8.5" font-weight="800">Drug Register — Append-Only Corrections (/drug-register/entry)</text>
  <rect x="346" y="28" width="300" height="36" rx="4" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="354" y="41" fill="#102d4c" font-size="7.5" font-weight="700">Original Entry DR-037 (Locked &amp; Permanent)</text>
  <text x="354" y="53" fill="#475569" font-size="7">RX-087 · Amoxicillin / A322 · Qty 1 · Linked POS-0125</text>

  <text x="496" y="75" text-anchor="middle" fill="#0b7b79" font-size="8" font-weight="800">↓ Correction Appended Below (Never Erased)</text>

  <rect x="346" y="81" width="300" height="38" rx="4" fill="#fffbeb" stroke="#fde68a"/>
  <text x="354" y="94" fill="#92400e" font-size="7.5" font-weight="700">Amendment #1 · Field: Prescriber</text>
  <text x="354" y="105" fill="#78350f" font-size="7">Old: "Pending" → New: "SLMC-24109" · Reason: Typo fixed</text>
  <text x="354" y="114" fill="#78350f" font-size="6.5">Recorded by Sanduni Silva · 29 Nov 2026</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">8. Sales History, Reprints, Refunds &amp; The Legal Drug Register</h2>
<p>Once a sale is finished, it moves into the <strong>Sales Register</strong> (<code>/sales</code>), where staff can inspect receipts, issue audited reprints, or process returns.</p>

<h3 class="sub-title">Sales Register &amp; Audited Reprints (/sales &amp; /sales/detail)</h3>
<ul>
  <li>Filter transactions by payment method (<strong>CASH</strong>, <strong>CARD</strong>, or <strong>QR</strong>) and view the daily split chart.</li>
  <li>Clicking <strong>Audited Reprint</strong> on any receipt increases its reprint counter and logs who reprinted it so duplicate copies are always traceable.</li>
</ul>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 6 — Quarantine Refunds &amp; Append-Only Drug Register</span><span>Compliance Integrity</span></div>
  {reg_wireframe}
</div>

<div class="two-col">
  <div class="callout callout-warn">
    <span class="callout-label">Refund Safety Rule (/sales/refund)</span>
    Returned medicines from customers may have been stored improperly outside the pharmacy. RxGuard LK <strong>never puts refunded items back into sellable stock</strong>—they are automatically routed to Quarantine for pharmacist disposal or inspection.
  </div>
  <div class="callout callout-rule">
    <span class="callout-label">Drug Register Rule (/drug-register)</span>
    Patient identifiers are masked (e.g., <em>Restricted Patient #P-4087</em>). Original entries can never be deleted; if a detail needs fixing, a pharmacist appends a permanent amendment showing old value, new value, and reason.
  </div>
</div>
"""
    return wrap_page(9, "8. Sales, Refunds & Drug Register", body)


def build_page_10() -> str:
    expiry_wireframe = """
<svg viewBox="0 0 660 132" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="4" width="652" height="124" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="16" y="21" fill="#102d4c" font-size="8.5" font-weight="800">Expiry Bands vs. Independent Supplier Return Cutoffs (/expiry)</text>

  <!-- Timeline Bar -->
  <rect x="16" y="34" width="110" height="22" rx="4" fill="#fef2f2" stroke="#b91c1c"/>
  <text x="71" y="48" text-anchor="middle" fill="#b91c1c" font-size="7.5" font-weight="800">EXPIRED (Blocked)</text>

  <rect x="132" y="34" width="125" height="22" rx="4" fill="#fee2e2" stroke="#ef4444"/>
  <text x="194" y="48" text-anchor="middle" fill="#b91c1c" font-size="7.5" font-weight="700">RED: 0–3 Months</text>

  <rect x="263" y="34" width="130" height="22" rx="4" fill="#fef3c7" stroke="#d97706"/>
  <text x="328" y="48" text-anchor="middle" fill="#92400e" font-size="7.5" font-weight="700">YELLOW: &gt;3–6 Months</text>

  <rect x="399" y="34" width="130" height="22" rx="4" fill="#d1fae5" stroke="#059669"/>
  <text x="464" y="48" text-anchor="middle" fill="#065f46" font-size="7.5" font-weight="700">GREEN: &gt;6–12 Months</text>

  <rect x="535" y="34" width="108" height="22" rx="4" fill="#f1f5f9" stroke="#94a3b8"/>
  <text x="589" y="48" text-anchor="middle" fill="#334155" font-size="7.5" font-weight="700">&gt;12 Months</text>

  <!-- Return Lifecycle -->
  <text x="16" y="78" fill="#102d4c" font-size="8" font-weight="800">Supplier Return Workflow (/expiry/returns → /expiry/return-detail):</text>
  <rect x="16" y="88" width="128" height="26" rx="5" fill="#fffbeb" stroke="#fde68a"/><text x="80" y="104" text-anchor="middle" fill="#92400e" font-size="7.5" font-weight="700">1. DRAFT (Segregated)</text>
  <text x="150" y="104" fill="#0b7b79" font-size="11" font-weight="800">→</text>
  <rect x="165" y="88" width="142" height="26" rx="5" fill="#fffbeb" stroke="#fde68a"/><text x="236" y="104" text-anchor="middle" fill="#92400e" font-size="7.5" font-weight="700">2. COLLECTION (Dispatched)</text>
  <text x="313" y="104" fill="#0b7b79" font-size="11" font-weight="800">→</text>
  <rect x="328" y="88" width="160" height="26" rx="5" fill="#ecfdf5" stroke="#a7f3d0"/><text x="408" y="104" text-anchor="middle" fill="#047857" font-size="7.5" font-weight="700">3. CREDITED (Credit Note Ref)</text>
  <text x="495" y="104" fill="#64748b" font-size="8">or</text>
  <rect x="510" y="88" width="134" height="26" rx="5" fill="#fef2f2" stroke="#fecaca"/><text x="577" y="104" text-anchor="middle" fill="#b91c1c" font-size="7.5" font-weight="700">REJECTED → Disposal</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">9. Expiry Monitoring, Supplier Returns &amp; Safe Disposal</h2>
<p>RxGuard LK separates <strong>when a medicine expires</strong> from <strong>when a distributor stops accepting returns</strong>. For example, a medicine expiring in 12 months might have a supplier return cutoff right now!</p>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 7 — Expiry Bands &amp; Supplier Credit Flow (/expiry)</span><span>Deadline Engine</span></div>
  {expiry_wireframe}
</div>

<h3 class="sub-title">How Expiry, Returns &amp; Disposal Work Together</h3>
<ul>
  <li><strong>Expiry Monitor (<code>/expiry</code>):</strong> Groups every batch into <span class="badge b-red">RED</span>, <span class="badge b-yellow">YELLOW</span>, <span class="badge b-green">GREEN</span>, or <span class="badge b-red">EXPIRED</span>, and shows its supplier return deadline (<span class="badge b-red">URGENT</span> if within 30 days, <span class="badge b-yellow">PLANNED</span>, <span class="badge b-red">MISSED</span>, or <span class="badge b-red">BLOCKED</span>). Click <strong>Prepare return</strong> to create a return case.</li>
  <li><strong>Return Reconciliation (<code>/expiry/return-detail</code>):</strong> Tracks the physical handover to the supplier. Financial credit is recognized <strong>only</strong> after entering the official Credit Note reference (e.g., <code>CN-DA-884</code>).</li>
  <li><strong>Quarantine &amp; Disposal Register (<code>/expiry/disposal</code>):</strong> Holds non-sellable stock (Expired, Recalled, Cold-Chain Hold, or Customer Returns). To mark an item <strong>DISPOSED</strong>, staff must record the disposal route (e.g., licensed incinerator), witness name, and disposal certificate number.</li>
</ul>

<div class="callout callout-tip">
  <span class="callout-label">Important Distinction</span>
  Missing a supplier return deadline does <strong>not</strong> mean a medicine is expired—it can still be sold safely before its expiry date, though it can no longer be returned to the distributor for credit.
</div>
"""
    return wrap_page(10, "9. Expiry, Returns & Disposal", body)


def build_page_11() -> str:
    excursion_wireframe = """
<svg viewBox="0 0 660 88" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="6" width="136" height="62" rx="6" fill="#fef2f2" stroke="#b91c1c"/>
  <text x="72" y="25" text-anchor="middle" fill="#b91c1c" font-size="8" font-weight="800">1. Sensor &gt; 8.0 °C</text>
  <text x="72" y="39" text-anchor="middle" fill="#7f1d1d" font-size="7">Fridge 02 hits 9.1 °C</text>
  <text x="72" y="51" text-anchor="middle" fill="#7f1d1d" font-size="7">ALERT triggered</text>
  <line x1="140" y1="37" x2="162" y2="37" stroke="#b91c1c" stroke-width="1.8"/>

  <rect x="164" y="6" width="150" height="62" rx="6" fill="#fffbeb" stroke="#d97706"/>
  <text x="239" y="25" text-anchor="middle" fill="#92400e" font-size="8" font-weight="800">2. Stock Segregated</text>
  <text x="239" y="39" text-anchor="middle" fill="#78350f" font-size="7">Batch C210 (14 units)</text>
  <text x="239" y="51" text-anchor="middle" fill="#78350f" font-size="7">placed on HOLD at POS</text>
  <line x1="314" y1="37" x2="336" y2="37" stroke="#0b7b79" stroke-width="1.8"/>

  <rect x="338" y="6" width="152" height="62" rx="6" fill="#eef7f6" stroke="#0b7b79"/>
  <text x="414" y="25" text-anchor="middle" fill="#102d4c" font-size="8" font-weight="800">3. Pharmacist Review</text>
  <text x="414" y="39" text-anchor="middle" fill="#334155" font-size="7">Checks stability data &amp;</text>
  <text x="414" y="51" text-anchor="middle" fill="#334155" font-size="7">types clinical evidence</text>
  <line x1="490" y1="37" x2="512" y2="37" stroke="#0b7b79" stroke-width="1.8"/>

  <rect x="514" y="6" width="140" height="62" rx="6" fill="#102d4c"/>
  <text x="584" y="25" text-anchor="middle" fill="#fff" font-size="8" font-weight="800">4. Final Disposition</text>
  <text x="584" y="39" text-anchor="middle" fill="#99f6e4" font-size="7">Authorize Release (GREEN)</text>
  <text x="584" y="51" text-anchor="middle" fill="#fecaca" font-size="7">OR Hold for Disposal</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">10. Cold-Chain Monitoring &amp; Fridge Temperature Excursions</h2>
<p>Vaccines, insulins, and cold-chain biologics must remain between <strong>2 °C and 8 °C</strong>. The <strong>Cold-Chain</strong> module monitors Room 01 (<code>15–30 °C</code>), Fridge 01, and Fridge 02 continuously and requires two daily staff confirmations.</p>

<div class="figure-box">
  <div class="figure-title"><span>Live Screen 4 — Cold-Chain Readings &amp; Threshold Chart (/temperature)</span><span>8.0 °C Upper Band</span></div>
  <img src="{IMG_TEMP}" alt="Temperature Screen" class="screenshot-img" />
</div>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 8 — Temperature Excursion Decision Flow (/temperature/incidents)</span><span>No Auto-Release</span></div>
  {excursion_wireframe}
</div>

<ul>
  <li><strong>Mandatory 10:00 AM &amp; 7:00 PM Checks (<code>/temperature/check</code>):</strong> Staff sign off the morning and evening readings. If a sensor is offline, switch the source to <em>Manual fallback</em>—the system records the actual time rather than backdating.</li>
  <li><strong>Excursion Safety Lock:</strong> Even if Fridge 02 cools back down below <code>8 °C</code>, affected stock (e.g., Batch <code>C210</code>) <strong>never unlocks automatically</strong>. A pharmacist must review stability and resolve incident <code>TC-006</code> on <code>/temperature/incidents</code>.</li>
</ul>
"""
    return wrap_page(11, "10. Cold-Chain & Excursions", body)


def build_page_12() -> str:
    net_recall_wireframe = """
<svg viewBox="0 0 660 150" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <!-- Left: Partner Network -->
  <rect x="4" y="4" width="320" height="142" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="14" y="20" fill="#102d4c" font-size="8.5" font-weight="800">Partner Pharmacy Network (/network)</text>
  <text x="14" y="32" fill="#64748b" font-size="7">Search: Alprazolam 0.5 mg · Qty: 2 · Radius: 5 km</text>
  <line x1="14" y1="38" x2="314" y2="38" stroke="#e2e8f0"/>
  <text x="14" y="51" fill="#102d4c" font-size="7.5" font-weight="700">Lanka Care - Kochchikade</text>
  <text x="165" y="51" fill="#475569" font-size="7.5">1.2 km · 12 units</text>
  <rect x="256" y="41" width="56" height="14" rx="4" fill="#0b7b79"/><text x="284" y="51" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">Reserve</text>

  <text x="14" y="70" fill="#102d4c" font-size="7.5" font-weight="700">MedPlus Negombo Town</text>
  <text x="165" y="70" fill="#475569" font-size="7.5">2.4 km · 6 units</text>
  <rect x="256" y="60" width="56" height="14" rx="4" fill="#0b7b79"/><text x="284" y="70" text-anchor="middle" fill="#fff" font-size="7" font-weight="700">Reserve</text>

  <text x="14" y="89" fill="#64748b" font-size="7.5">Seeduwa Health Mart</text>
  <text x="165" y="89" fill="#64748b" font-size="7.5">3.1 km · 0 units</text>
  <rect x="252" y="79" width="60" height="14" rx="7" fill="#f1f5f9"/><text x="282" y="89" text-anchor="middle" fill="#64748b" font-size="6.5" font-weight="700">OUT OF STOCK</text>

  <rect x="14" y="102" width="298" height="34" rx="4" fill="#eef7f6" stroke="#bfe0de"/>
  <text x="22" y="115" fill="#0b7b79" font-size="7.2" font-weight="700">60-Minute Hold Created (RSV-008)</text>
  <text x="22" y="127" fill="#334155" font-size="6.8">No retail prices, supplier costs, or patient data shared between outlets.</text>

  <!-- Right: Batch Recall -->
  <rect x="336" y="4" width="320" height="142" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="346" y="20" fill="#102d4c" font-size="8.5" font-weight="800">Regulatory Alerts &amp; Batch Recalls (/recalls)</text>
  <rect x="346" y="28" width="300" height="44" rx="4" fill="#fef2f2" stroke="#fecaca"/>
  <text x="354" y="41" fill="#b91c1c" font-size="7.5" font-weight="800">Active Recall: RC-006 · Batch R006 (8 units)</text>
  <text x="354" y="52" fill="#7f1d1d" font-size="7">Source: NMRA Safety Circular #2026-41 · Status: BLOCKED</text>
  <text x="354" y="63" fill="#7f1d1d" font-size="6.8">Instant effect: POS refuses sale + Disposal case + Red Alert raised</text>

  <text x="346" y="88" fill="#334155" font-size="7.5" font-weight="700">Issue New Verified Recall:</text>
  <rect x="346" y="93" width="142" height="17" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="352" y="104" fill="#475569" font-size="7">Notice Code: RC-214</text>
  <rect x="494" y="93" width="152" height="17" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="500" y="104" fill="#475569" font-size="7">Batch: Select affected batch</text>
  <rect x="346" y="116" width="300" height="20" rx="4" fill="#b91c1c"/><text x="496" y="129" text-anchor="middle" fill="#fff" font-size="7.5" font-weight="700">Trigger Verified Recall Block (Pharmacist / Manager)</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">11. Partner Pharmacy Stock Network &amp; Batch Recalls</h2>
<p>RxGuard LK helps the pharmacy avoid turning away patients when an item is out of stock locally, while also enforcing instant regulatory stops when a medicine batch is recalled.</p>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 9 — Partner Network Hold &amp; Batch Recall Enforcement</span><span>Connectivity &amp; Safety</span></div>
  {net_recall_wireframe}
</div>

<h3 class="sub-title">How Partner Network Reservations Work (/network → /network/reservation)</h3>
<ul>
  <li><strong>Privacy-Safe Visibility:</strong> Searching nearby partner outlets displays <em>only</em> eligible stock quantity and distance in kilometres. Supplier costs, retail prices, and customer details are never exposed to other pharmacies.</li>
  <li><strong>60-Minute Reservation:</strong> Clicking <strong>Reserve</strong> creates a reference (e.g., <code>RSV-008</code>) holding the units for 60 minutes. The customer visits the partner pharmacy with their original prescription for normal dispensing and billing.</li>
</ul>

<h3 class="sub-title">How Regulatory Batch Recalls Work (/recalls)</h3>
<ul>
  <li>When a verified NMRA or manufacturer notice arrives, a Pharmacist or Manager submits it on <code>/recalls</code>.</li>
  <li>The system immediately flips that batch to <span class="badge b-red">RECALLED</span> (blocking all POS checkouts), opens a Quarantine/Disposal review record, and posts a high-priority alert until stock is reconciled and closed.</li>
</ul>
"""
    return wrap_page(12, "11. Partner Network & Recalls", body)


def build_page_13() -> str:
    close_wireframe = """
<svg viewBox="0 0 660 128" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="4" width="405" height="120" rx="6" fill="#ffffff" stroke="#cbd5e1"/>
  <text x="14" y="20" fill="#102d4c" font-size="8.5" font-weight="800">Daily Closing Reconciliation Checklist (/finance/day-close)</text>
  <line x1="14" y1="26" x2="398" y2="26" stroke="#e2e8f0"/>
  <text x="14" y="40" fill="#64748b" font-size="7" font-weight="700">Control</text><text x="155" y="40" fill="#64748b" font-size="7" font-weight="700">Expected</text><text x="235" y="40" fill="#64748b" font-size="7" font-weight="700">Observed</text><text x="325" y="40" fill="#64748b" font-size="7" font-weight="700">Status</text>

  <text x="14" y="57" fill="#102d4c" font-size="7.5" font-weight="600">Cash drawer</text><text x="155" y="57" fill="#475569" font-size="7.5">53,250</text><text x="235" y="57" fill="#475569" font-size="7.5">53,150</text>
  <rect x="325" y="47" width="48" height="13" rx="6" fill="#fffbeb" stroke="#fde68a"/><text x="349" y="56" text-anchor="middle" fill="#b45309" font-size="6.8" font-weight="700">REVIEW</text>

  <text x="14" y="75" fill="#102d4c" font-size="7.5" font-weight="600">Card / QR</text><text x="155" y="75" fill="#475569" font-size="7.5">43,200</text><text x="235" y="75" fill="#475569" font-size="7.5">43,200</text>
  <rect x="325" y="65" width="52" height="13" rx="6" fill="#ecfdf5" stroke="#a7f3d0"/><text x="351" y="74" text-anchor="middle" fill="#047857" font-size="6.8" font-weight="700">MATCHED</text>

  <text x="14" y="93" fill="#102d4c" font-size="7.5" font-weight="600">Temp incidents</text><text x="155" y="93" fill="#475569" font-size="7.5">0 open</text><text x="235" y="93" fill="#b91c1c" font-size="7.5" font-weight="700">1 open</text>
  <rect x="325" y="83" width="52" height="13" rx="6" fill="#fef2f2" stroke="#fecaca"/><text x="351" y="92" text-anchor="middle" fill="#b91c1c" font-size="6.8" font-weight="700">BLOCKED</text>

  <text x="14" y="111" fill="#102d4c" font-size="7.5" font-weight="600">Backup / sync</text><text x="155" y="111" fill="#475569" font-size="7.5">Complete</text><text x="235" y="111" fill="#475569" font-size="7.5">Complete</text>
  <rect x="325" y="101" width="44" height="13" rx="6" fill="#ecfdf5" stroke="#a7f3d0"/><text x="347" y="110" text-anchor="middle" fill="#047857" font-size="6.8" font-weight="700">DONE</text>

  <!-- Right Close Panel -->
  <rect x="418" y="4" width="238" height="120" rx="6" fill="#f8fafc" stroke="#cbd5e1"/>
  <text x="428" y="20" fill="#102d4c" font-size="8" font-weight="800">Close &amp; Lock Day</text>
  <text x="428" y="34" fill="#475569" font-size="7">Physical Cash Count (LKR)</text>
  <rect x="428" y="38" width="218" height="16" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="434" y="49" fill="#102d4c" font-size="7.5">53150</text>
  <text x="428" y="65" fill="#475569" font-size="7">Variance Reason (required if difference != 0)</text>
  <rect x="428" y="69" width="218" height="16" rx="3" fill="#fff" stroke="#cbd5e1"/><text x="434" y="80" fill="#64748b" font-size="7">Explain cash variance...</text>
  <rect x="428" y="92" width="218" height="20" rx="4" fill="#0b7b79"/><text x="537" y="105" text-anchor="middle" fill="#fff" font-size="7.3" font-weight="700">Approve Reconciliation &amp; Close Day</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">12. Daily Finance, Closing Checks, Reports &amp; Settings</h2>
<p>At the end of the day, management reviews profit margins on <strong>Finance &amp; Close</strong> (<code>/finance</code>), reconciles the cash drawer, exports audit reports, and locks the day.</p>

<div class="figure-box">
  <div class="figure-title"><span>UI Wireframe 10 — Daily Closing &amp; Reconciliation (/finance/day-close)</span><span>End-of-Day Lock</span></div>
  {close_wireframe}
</div>

<h3 class="sub-title">Closing Conditions, Reports &amp; Administration</h3>
<ul>
  <li><strong>Cash &amp; Card/QR Tally:</strong> Enter the physical cash counted in the drawer. If it differs from expected cash (Opening Float + Cash Sales), a written variance reason is mandatory.</li>
  <li><strong>Open Temperature Blocker:</strong> You cannot close and lock the day while any fridge temperature excursion incident remains unresolved.</li>
  <li><strong>Reports &amp; Audit Centre (<code>/reports</code> &amp; <code>/reports/analytics</code>):</strong> Download CSV spreadsheets for Daily Sales, Drug Register, Batch Stock, and Audit Events, or print a full PDF Audit Pack. Every export itself is logged in the audit trail.</li>
  <li><strong>Settings (<code>/settings</code>):</strong> Displays active sensors, expiry band rules (3 / 6 / 12 months), and allows the <strong>Owner / Manager</strong> to reassign staff roles.</li>
</ul>
"""
    return wrap_page(13, "12. Finance, Closing & Reports", body)


def build_page_14() -> str:
    body = """
<h2 class="sec-title">13. Quick Reference: Safety Locks &amp; Troubleshooting Cheat Sheet</h2>
<p>Use this quick lookup table whenever RxGuard LK blocks an action—every block exists to prevent dispensing unsafe medicines, losing money on missed returns, or breaking compliance records.</p>

<table class="doc-table">
  <thead>
    <tr><th style="width:30%;">Message / Block You See</th><th style="width:33%;">Why It Happened</th><th>How to Fix It (Exact Step)</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>POS blocked: Daily opening checklist must be completed</strong></td><td>Today's morning opening check has not been unlocked yet.</td><td>Open <strong>Dashboard → Opening</strong> (or click <em>Confirm &amp; Unlock POS</em> on the yellow banner at the top of POS).</td></tr>
    <tr><td><strong>Billing blocked: Batch is EXPIRED / RECALLED / QUARANTINE</strong></td><td>You clicked a batch that is past expiry, recalled, or on fridge hold.</td><td>Pick a safe <span class="badge b-green">GREEN</span> / <span class="badge b-yellow">YELLOW</span> batch, or move the bad batch to Disposal.</td></tr>
    <tr><td><strong>Prescription check incomplete</strong></td><td>Cart has an <code>RX</code> item without an approved prescription ref.</td><td>Click <strong>Next: Verify Prescription</strong>, enter the SLMC number, check all 4 boxes, and approve.</td></tr>
    <tr><td><strong>Role restriction: Pharmacist authorization required</strong></td><td>A Pharmacy Assistant tried to approve an RX sale, refund, or recall.</td><td>Ask a signed-in <strong>Pharmacist</strong>, <strong>Superintendent</strong>, or <strong>Manager</strong> to complete the approval.</td></tr>
    <tr><td><strong>BLOCKED: Resolve open temperature excursion incident(s)</strong></td><td>You tried to run <strong>Day Close</strong> while Fridge 02's incident (<code>TC-006</code>) is open.</td><td>Open <strong>Cold-Chain → Incidents</strong>, document stability assessment, and release or hold for disposal.</td></tr>
    <tr><td><strong>Duplicate invoice number detected</strong></td><td>The same supplier invoice number was already uploaded earlier.</td><td>Search the existing invoice in <strong>Invoices &amp; GRN</strong> instead of entering it twice.</td></tr>
    <tr><td><strong>Insufficient stock on batch</strong></td><td>Requested quantity exceeds physical units left in that batch.</td><td>Reduce quantity, check another batch, or reserve from a nearby outlet via <strong>Partner Network</strong>.</td></tr>
    <tr><td><strong>Where did my refunded medicine go?</strong></td><td>Customer returns are never placed back into sellable shelf stock.</td><td>Check <strong>Expiry &amp; Returns → Disposal</strong>—returned units wait there in Quarantine.</td></tr>
  </tbody>
</table>

<h3 class="sub-title">Staff Sign-In Reference (Negombo Central Pharmacy · http://localhost:3005)</h3>
<table class="doc-table">
  <thead>
    <tr><th>Role</th><th>Staff Name</th><th>Login Email</th><th>Default Password</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Owner / Manager</strong></td><td>Imashi Illangakon</td><td><code>owner@rxguardlk.com</code></td><td><code>RxGuard2026!</code></td></tr>
    <tr><td><strong>Superintendent Pharmacist</strong></td><td>Dr. Nimali Fernando</td><td><code>superintendent@rxguardlk.com</code></td><td><code>RxGuard2026!</code></td></tr>
    <tr><td><strong>Pharmacist</strong></td><td>Sanduni Silva</td><td><code>pharmacist@rxguardlk.com</code></td><td><code>RxGuard2026!</code></td></tr>
    <tr><td><strong>Pharmacy Assistant</strong></td><td>Dilshan Jayasinghe</td><td><code>cashier@rxguardlk.com</code></td><td><code>RxGuard2026!</code></td></tr>
  </tbody>
</table>

<div class="callout callout-rule">
  <span class="callout-label">Document End</span>
  RxGuard LK User Operations &amp; Workflow Manual — Prepared with CINEC Campus Sri Lanka branding for pharmacy staff onboarding and daily counter operations.
</div>
"""
    return wrap_page(14, "13. Safety Locks & Quick Reference", body)


FULL_HTML = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>RxGuard LK — User Operations &amp; Workflow Manual</title>
  <style>{CSS}</style>
</head>
<body>
  {build_cover_page()}
  {build_page_2()}
  {build_page_3()}
  {build_page_4()}
  {build_page_5()}
  {build_page_6()}
  {build_page_7()}
  {build_page_8()}
  {build_page_9()}
  {build_page_10()}
  {build_page_11()}
  {build_page_12()}
  {build_page_13()}
  {build_page_14()}
</body>
</html>
"""

with open(HTML_PATH, "w", encoding="utf-8") as f:
    f.write(FULL_HTML)

chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
subprocess.run(
    [
        chrome,
        "--headless",
        "--disable-gpu",
        "--no-sandbox",
        "--print-to-pdf-no-header",
        f"--print-to-pdf={PDF_PATH}",
        f"file://{HTML_PATH}",
    ],
    check=True,
)
print("Generated PDF:", PDF_PATH)
