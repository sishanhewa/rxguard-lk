#!/usr/bin/env python3
"""Generates RxGuard LK Staff Login Credentials & Role Access Reference PDF using the institutional A4 template."""
import base64
import os
import subprocess

BASE_DIR = "/Users/sishanhewapathirana/.gemini/antigravity/scratch/rxguard-lk/docs"
BRAND_DIR = "/Users/sishanhewapathirana/.gemini/antigravity/scratch/rxguard-lk/public/brand"
ASSETS = os.path.join(BASE_DIR, "assets")
HTML_PATH = os.path.join(BASE_DIR, "RxGuard_LK_Login_Credentials.html")
PDF_PATH = os.path.join(BASE_DIR, "RxGuard_LK_Login_Credentials.pdf")


def img_uri(path: str) -> str:
    with open(path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("ascii")
    ext = "jpeg" if path.lower().endswith((".jpg", ".jpeg")) else "png"
    return f"data:image/{ext};base64,{b64}"


CINEC_LOGO_URI = img_uri(os.path.join(ASSETS, "cinec_logo.png"))
RX_MARK_URI = img_uri(os.path.join(BRAND_DIR, "rxguard-mark.png"))

TOC_ITEMS = [
    ("1. Active Staff Accounts & Login Credentials", 2),
    ("2. Role Permissions & Access Scope", 2),
    ("3. How to Sign In, Switch Accounts & Manage Access", 3),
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
  line-height: 1.48;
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
.cover-top-logos {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 22px;
}
.cover-logo {
  height: 50px;
  width: auto;
}
.cover-rx-logo {
  height: 44px;
  width: auto;
}
.logo-divider {
  width: 1px;
  height: 36px;
  background: #cbd5e1;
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
  line-height: 1.6;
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
  margin-bottom: 9px;
  font-size: 9.5pt;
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
  margin-top: 26px;
  background: #f4f8fa;
  border-left: 3.5px solid #0b7b79;
  padding: 12px 15px;
  border-radius: 0 6px 6px 0;
  font-size: 8.8pt;
  color: #334155;
}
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
  margin: 13px 0 6px 0;
}
p {
  margin: 0 0 7px 0;
}
ul, ol {
  margin: 4px 0 8px 0;
  padding-left: 18px;
}
li {
  margin-bottom: 4px;
}
table.doc-table {
  width: 100%;
  border-collapse: collapse;
  margin: 8px 0 12px 0;
  font-size: 8.5pt;
}
table.doc-table th {
  background: #eef4f8;
  color: #102d4c;
  font-weight: 700;
  text-align: left;
  padding: 6.5px 8px;
  border-bottom: 1.5px solid #cbd5e1;
}
table.doc-table td {
  padding: 6px 8px;
  border-bottom: 1px solid #e2e8f0;
  vertical-align: top;
}
code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 8.3pt;
  background: #f1f5f9;
  color: #0f172a;
  padding: 1.5px 5px;
  border-radius: 4px;
}
.callout {
  border-radius: 6px;
  padding: 9px 12px;
  margin: 9px 0;
  font-size: 8.6pt;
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
  margin-bottom: 3px;
  display: block;
}
.callout-rule .callout-label { color: #0b7b79; }
.callout-warn .callout-label { color: #b91c1c; }
.callout-tip .callout-label { color: #92400e; }
.badge {
  display: inline-block;
  padding: 1.5px 7px;
  border-radius: 999px;
  font-size: 7.3pt;
  font-weight: 700;
  border: 1px solid transparent;
}
.b-green { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.b-yellow { background: #fffbeb; color: #b45309; border-color: #fde68a; }
.b-red { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }
.b-slate { background: #f1f5f9; color: #334155; border-color: #cbd5e1; }
.figure-box {
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #f8fafc;
  padding: 9px;
  margin: 9px 0;
}
.figure-title {
  font-size: 7.6pt;
  font-weight: 700;
  color: #475569;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 6px;
}
"""


def footer_html(page_num: int) -> str:
    return f"""
<div class="running-footer">
  <span>RxGuard LK — Staff Login Credentials &amp; Access Reference</span>
  <span class="rf-page">{page_num}</span>
</div>"""


def page_wrapper(page_num: int, header_section: str, body_html: str) -> str:
    return f"""
<div class="page">
  <div class="page-body">
    <div class="running-header">
      <div class="rh-left">RXGUARD LK — ACCESS CREDENTIALS</div>
      <div class="rh-right">CINEC Campus Sri Lanka / {header_section}</div>
    </div>
    {body_html}
  </div>
  {footer_html(page_num)}
</div>"""


def build_page_1() -> str:
    toc_rows = "\n".join(
        f'<li class="toc-item"><span class="toc-title">{title}</span><span class="toc-dots"></span><span class="toc-page">{pg}</span></li>'
        for title, pg in TOC_ITEMS
    )
    return f"""
<div class="page">
  <div class="page-body">
    <div class="cover-top-logos">
      <img src="{CINEC_LOGO_URI}" alt="CINEC Campus Sri Lanka" class="cover-logo" />
      <div class="logo-divider"></div>
      <img src="{RX_MARK_URI}" alt="RxGuard LK" class="cover-rx-logo" />
    </div>
    <h1 class="cover-title">RxGuard LK<br/>Staff Login Credentials &amp; Access Guide</h1>
    <div class="cover-subtitle">Role-Based Portal Accounts &amp; Operational Permissions Reference</div>
    <div class="cover-meta">
      <div><strong>Institution:</strong> CINEC Campus, Malabe, Sri Lanka (Group 06 Project)</div>
      <div><strong>Target Pharmacy:</strong> Negombo Central Pharmacy (Branch NEG-01 · LKR · Asia/Colombo)</div>
      <div><strong>Source Repository:</strong> github.com/sishanhewa/rxguard-lk · 1 December 2026</div>
    </div>
    <hr class="cover-rule" />
    <div class="toc-heading">Contents</div>
    <ul class="toc-list">
      {toc_rows}
    </ul>
    <div class="cover-box">
      <strong>Document Scope:</strong> This quick reference lists every active staff credential configured in Supabase Auth and <code>public.user_profiles</code>, explains what each pharmacy role can access or authorize, and outlines daily sign-in and account governance rules.
    </div>
  </div>
  {footer_html(1)}
</div>"""


def build_page_2() -> str:
    body = """
<h2 class="sec-title">1. Active Staff Accounts &amp; Login Credentials</h2>
<p>Every staff member signs in at <strong>/login</strong> using their assigned branch email and individual password. Actions such as dispensing prescriptions, posting invoices, approving purchase orders, and closing the daily register are permanently logged under the signed-in user's name.</p>

<table class="doc-table">
  <thead>
    <tr>
      <th style="width:21%;">Role</th>
      <th style="width:20%;">Staff Name</th>
      <th style="width:26%;">Login Email</th>
      <th style="width:17%;">Password</th>
      <th style="width:16%;">Status</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Owner / Manager</strong><br/><span style="color:#64748b;font-size:7.6pt;"><code>owner_manager</code></span></td>
      <td><strong>Imashi Illangakon</strong></td>
      <td><code>owner@rxguardlk.com</code></td>
      <td><code>RxGuard2026!</code></td>
      <td><span class="badge b-green">ACTIVE</span></td>
    </tr>
    <tr>
      <td><strong>Superintendent Pharmacist</strong><br/><span style="color:#64748b;font-size:7.6pt;"><code>superintendent_pharmacist</code></span></td>
      <td><strong>Dr. Nimali Fernando</strong></td>
      <td><code>superintendent@rxguardlk.com</code></td>
      <td><code>RxGuard2026!</code></td>
      <td><span class="badge b-green">ACTIVE</span></td>
    </tr>
    <tr>
      <td><strong>Pharmacist</strong><br/><span style="color:#64748b;font-size:7.6pt;"><code>pharmacist</code></span></td>
      <td><strong>Sanduni Silva</strong></td>
      <td><code>pharmacist@rxguardlk.com</code></td>
      <td><code>RxGuard2026!</code></td>
      <td><span class="badge b-green">ACTIVE</span></td>
    </tr>
    <tr>
      <td><strong>Pharmacy Assistant</strong><br/><span style="color:#64748b;font-size:7.6pt;"><code>sales_assistant</code></span></td>
      <td><strong>Dilshan Jayasinghe</strong></td>
      <td><code>cashier@rxguardlk.com</code></td>
      <td><code>RxGuard2026!</code></td>
      <td><span class="badge b-green">ACTIVE</span></td>
    </tr>
  </tbody>
</table>

<h2 class="sec-title" style="margin-top:14px;">2. Role Permissions &amp; Access Scope</h2>
<p>RxGuard LK enforces role-based access control (RBAC) across both workspace pages and database policies.</p>

<table class="doc-table">
  <thead>
    <tr>
      <th style="width:28%;">Operational Area</th>
      <th style="width:18%;">Owner / Manager</th>
      <th style="width:18%;">Superintendent</th>
      <th style="width:18%;">Pharmacist</th>
      <th style="width:18%;">Assistant</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>OTC Counter Billing (/pos)</strong></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
    </tr>
    <tr>
      <td><strong>RX Prescription Validation &amp; Sale</strong></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-red">Blocked</span></td>
    </tr>
    <tr>
      <td><strong>Catalog Registration &amp; Invoices / GRN</strong></td>
      <td><span class="badge b-green">Full</span></td>
      <td><span class="badge b-green">Full</span></td>
      <td><span class="badge b-green">Full</span></td>
      <td><span class="badge b-yellow">Intake support</span></td>
    </tr>
    <tr>
      <td><strong>Refunds &amp; Drug Register Amendments</strong></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-red">Blocked</span></td>
    </tr>
    <tr>
      <td><strong>Cold-Chain Release &amp; Batch Recalls</strong></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-green">Allowed</span></td>
      <td><span class="badge b-yellow">Log check only</span></td>
    </tr>
    <tr>
      <td><strong>PO Approval &amp; Day Close (/finance)</strong></td>
      <td><span class="badge b-green">Full approval</span></td>
      <td><span class="badge b-green">Day Close</span></td>
      <td><span class="badge b-slate">View</span></td>
      <td><span class="badge b-red">Blocked</span></td>
    </tr>
    <tr>
      <td><strong>Staff Role Changes &amp; Settings (/settings)</strong></td>
      <td><span class="badge b-green">Owner only</span></td>
      <td><span class="badge b-red">Blocked</span></td>
      <td><span class="badge b-red">Blocked</span></td>
      <td><span class="badge b-red">Blocked</span></td>
    </tr>
  </tbody>
</table>

<div class="callout callout-rule">
  <span class="callout-label">Account Scope Summary (Verified in Supabase)</span>
  <ul style="margin:2px 0 0 0;">
    <li><strong>Imashi Illangakon:</strong> Financials, approvals, settings.</li>
    <li><strong>Dr. Nimali Fernando:</strong> Clinical oversight and register review.</li>
    <li><strong>Sanduni Silva:</strong> Prescription validation, dispensing, recalls.</li>
    <li><strong>Dilshan Jayasinghe:</strong> Restricted billing draft and intake support.</li>
  </ul>
</div>
"""
    return page_wrapper(2, "1–2. Credentials & Roles", body)


def build_page_3() -> str:
    login_wireframe = """
<svg viewBox="0 0 660 155" width="100%" xmlns="http://www.w3.org/2000/svg" style="display:block;">
  <rect x="4" y="4" width="652" height="147" rx="10" fill="#eef5fc" stroke="#cbd5e1"/>
  <!-- Floating white card -->
  <rect x="38" y="14" width="584" height="127" rx="12" fill="#ffffff" stroke="#dbeafe"/>
  <!-- Left form side -->
  <text x="64" y="37" fill="#0d2d62" font-size="11" font-weight="800">RxGuard LK</text>
  <text x="64" y="48" fill="#64748b" font-size="6.8">Smart Pharmacy Platform</text>
  <text x="64" y="65" fill="#0d2d62" font-size="11" font-weight="800">Login</text>
  <rect x="64" y="73" width="188" height="16" rx="4" fill="#fafcff" stroke="#cbd5e1"/>
  <text x="72" y="84" fill="#334155" font-size="7.2">owner@rxguardlk.com</text>
  <rect x="64" y="93" width="188" height="16" rx="4" fill="#fafcff" stroke="#cbd5e1"/>
  <text x="72" y="104" fill="#334155" font-size="7.2">••••••••••••</text>
  <rect x="64" y="114" width="188" height="18" rx="5" fill="#0b7b79"/>
  <text x="158" y="126" text-anchor="middle" fill="#ffffff" font-size="8" font-weight="700">Login → Redirects to /dashboard</text>

  <!-- Right curved illustration area -->
  <path d="M 332,14 L 610,14 A 12,12 0 0 1 622,26 L 622,129 A 12,12 0 0 1 610,141 L 348,141 C 325,115 352,85 335,55 C 322,34 342,22 332,14 Z" fill="#dbeafe"/>
  <rect x="425" y="42" width="142" height="72" rx="6" fill="#bfdbfe" opacity="0.7"/>
  <rect x="438" y="72" width="116" height="42" rx="4" fill="#60a5fa" opacity="0.5"/>
  <text x="496" y="97" text-anchor="middle" fill="#1e3a8a" font-size="8" font-weight="700">Pharmacy Counter Illustration</text>
</svg>
"""
    body = f"""
<h2 class="sec-title">3. How to Sign In, Switch Accounts &amp; Manage Access</h2>

<div class="figure-box">
  <div class="figure-title">Portal Layout — Clean Sign-In Screen (/login)</div>
  {login_wireframe}
</div>

<h3 class="sub-title">Step-by-Step Sign-In Instructions</h3>
<ol>
  <li>Open <strong>http://localhost:3005/login</strong> locally (or your deployed <code>*.vercel.app/login</code> URL).</li>
  <li>Enter one of the staff emails from Section 1 (e.g., <code>owner@rxguardlk.com</code> for <strong>Imashi Illangakon</strong>) and the password <code>RxGuard2026!</code>.</li>
  <li>Click <strong>Login</strong>. Supabase Auth validates the credentials and routes you to <strong>/dashboard</strong>.</li>
  <li>To switch to another role (for testing Pharmacist vs. Assistant restrictions), click <strong>Sign out</strong> at the bottom of the left sidebar and sign in with that account.</li>
</ol>

<h3 class="sub-title">Creating Staff &amp; Managing Roles</h3>
<ul>
  <li><strong>Self-Signup (/login → Create account):</strong> New accounts register via <code>/api/auth/signup</code>, receive the default profile, and can be promoted or restricted by the Owner.</li>
  <li><strong>Role Changes (/settings):</strong> Only <strong>Imashi Illangakon</strong> (<code>owner@rxguardlk.com</code>) can open Settings and reassign roles inside <em>Outlet Staff &amp; Role Assignment</em>.</li>
</ul>

<div class="callout callout-warn">
  <span class="callout-label">Security &amp; Production Handling</span>
  <ul style="margin:2px 0 0 0;">
    <li>Change the shared demonstration password (<code>RxGuard2026!</code>) via Supabase Authentication before live public pharmacy rollout.</li>
    <li>Never commit <code>.env.local</code> (Supabase, Gemini, and Groq API keys) to Git; configure them solely in Vercel Project Settings → Environment Variables.</li>
    <li>Any deactivated staff account (<code>active = false</code>) is immediately blocked at sign-in across every terminal.</li>
  </ul>
</div>
"""
    return page_wrapper(3, "3. Sign-In & Security", body)


def main() -> None:
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>RxGuard LK — Staff Login Credentials &amp; Access Reference</title>
  <style>{CSS}</style>
</head>
<body>
  {build_page_1()}
  {build_page_2()}
  {build_page_3()}
</body>
</html>"""

    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write(html)

    chrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    subprocess.run(
        [
            chrome,
            "--headless",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={PDF_PATH}",
            f"file://{HTML_PATH}",
        ],
        check=True,
    )
    print(f"Generated PDF: {PDF_PATH}")


if __name__ == "__main__":
    main()
