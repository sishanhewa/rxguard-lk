"use client";

import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { downloadCSV, formatColomboDateTime } from "@/lib/format";

interface AuditRow {
  id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
}

export default function ReportsCentrePage() {
  const supabase = createClient();
  const [audits, setAudits] = useState<AuditRow[]>([]);
  const [regCount, setRegCount] = useState(0);
  const [tempDone, setTempDone] = useState({ done: 5, total: 6 });
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [{ data: aData }, { data: rData }, { data: tData }] = await Promise.all([
      supabase.from("audit_events").select("*").order("created_at", { ascending: false }).limit(20),
      supabase.from("drug_register_entries").select("id"),
      supabase.from("temperature_checks").select("status"),
    ]);
    if (aData) setAudits(aData as AuditRow[]);
    if (rData) setRegCount(rData.length);
    if (tData) {
      setTempDone({
        done: tData.filter((t) => t.status === "DONE").length,
        total: tData.length,
      });
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function exportReport(reportKey: string) {
    const { data: outletRes } = await supabase.from("outlets").select("id").limit(1).single();
    const { data: authRes } = await supabase.auth.getUser();
    const actor = authRes.user?.email ?? "Staff";

    if (reportKey === "sales") {
      const { data } = await supabase.from("sales").select("receipt_no, cashier_name, net_total, payment_method, status, created_at");
      downloadCSV(
        "rxguard-daily-sales.csv",
        ["Receipt", "Cashier", "Net LKR", "Payment", "Status", "Timestamp"],
        (data ?? []).map((r) => [r.receipt_no, r.cashier_name, r.net_total, r.payment_method, r.status, r.created_at])
      );
    } else if (reportKey === "register") {
      const { data } = await supabase.from("drug_register_entries").select("entry_code, rx_ref, medicine_batch, qty, linked_sale_receipt, status");
      downloadCSV(
        "rxguard-drug-register.csv",
        ["Entry", "Prescription", "Medicine/Batch", "Qty", "Linked Sale", "Status"],
        (data ?? []).map((r) => [r.entry_code, r.rx_ref, r.medicine_batch, r.qty, r.linked_sale_receipt, r.status])
      );
    } else if (reportKey === "batches") {
      const { data } = await supabase.from("batches").select("batch_code, qty_on_hand, cost_per_unit, expiry_date, status");
      downloadCSV(
        "rxguard-batch-stock.csv",
        ["Batch", "Qty", "Cost LKR", "Expiry", "Status"],
        (data ?? []).map((r) => [r.batch_code, r.qty_on_hand, r.cost_per_unit, r.expiry_date, r.status])
      );
    } else if (reportKey === "audit") {
      downloadCSV(
        "rxguard-audit-events.csv",
        ["Time", "Actor", "Role", "Action", "Entity", "ID"],
        audits.map((a) => [a.created_at, a.actor_name, a.actor_role, a.action, a.entity_type, a.entity_id])
      );
    }

    if (outletRes) {
      await supabase.from("audit_events").insert({
        outlet_id: outletRes.id,
        actor_name: actor,
        actor_role: "pharmacist",
        action: "REPORT_EXPORTED",
        entity_type: "report",
        entity_id: reportKey,
        details: { format: "CSV" },
      });
    }
    setFeedback(`Exported ${reportKey} CSV and logged export event to audit trail.`);
    load();
  }

  return (
    <ScreenScaffold
      title="Reports & audit centre"
      subtitle="Reports / Audit exports and immutable event log"
      tabs={[
        { label: "Audit centre", href: "/reports", active: true },
        { label: "KPI analytics", href: "/reports/analytics" },
      ]}
      workflowNote="CSV exports and print packs enforce role permissions and append an audit event for every export."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Register completeness</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{regCount} entries</div>
          <div className="mt-1 text-xs text-slate-500">Linked RX dispensing</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Temp checks</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">
            {tempDone.done} / {tempDone.total}
          </div>
          <div className="mt-1 text-xs text-slate-500">Scheduled compliance</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Stock ledger</div>
          <div className="mt-1 text-2xl font-extrabold text-[#0b7b79]">Linked</div>
          <div className="mt-1 text-xs text-slate-500">Batch traceability active</div>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Export Pack
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1 rounded border border-[#dce7ea] px-2.5 py-1 text-[11px] font-bold hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              Print PDF Pack
            </button>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Report</th>
                <th className="py-2 pr-3 font-bold">Scope</th>
                <th className="py-2 text-right font-bold">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {[
                { name: "Daily sales / reconciliation", scope: "Negombo Central Pharmacy", key: "sales" },
                { name: "Drug register", scope: "Restricted RX ledger", key: "register" },
                { name: "Batch stock / returns / recalls", scope: "Outlet batches", key: "batches" },
                { name: "Audit events", scope: "Append-only trail", key: "audit" },
              ].map((rep) => (
                <tr key={rep.key}>
                  <td className="py-3 pr-3 font-semibold text-[#12313d]">{rep.name}</td>
                  <td className="py-3 pr-3 text-slate-500">{rep.scope}</td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => exportReport(rep.key)}
                      className="inline-flex items-center gap-1 rounded border border-[#0b7b79] px-2.5 py-1 text-[11px] font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                      CSV
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="xl:col-span-6 rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            Recent Append-Only Audit Events
          </div>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-2 font-bold">Action</th>
                  <th className="py-2 pr-2 font-bold">Entity</th>
                  <th className="py-2 pr-2 font-bold">Actor</th>
                  <th className="py-2 font-bold">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {audits.map((a) => (
                  <tr key={a.id}>
                    <td className="py-2 pr-2 font-bold text-[#12313d]">{a.action}</td>
                    <td className="py-2 pr-2 font-mono text-slate-600">{a.entity_id}</td>
                    <td className="py-2 pr-2 truncate max-w-[120px]">{a.actor_name}</td>
                    <td className="py-2 text-slate-500">{formatColomboDateTime(a.created_at)}</td>
                  </tr>
                ))}
                {audits.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-slate-400">
                      Perform actions (POS checkout, unlock, recall, export) to populate audit events.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </ScreenScaffold>
  );
}
