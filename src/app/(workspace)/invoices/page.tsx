import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getWorkspaceContext } from "@/lib/auth-server";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatLKR } from "@/lib/format";

export default async function InvoicesListPage() {
  const { outlet } = await getWorkspaceContext();
  const supabase = await createClient();

  const { data: invoices } = await supabase
    .from("supplier_invoices")
    .select("*, supplier:suppliers(name)")
    .eq("outlet_id", outlet.id)
    .order("created_at", { ascending: false });

  const list = invoices ?? [];
  const totalAmount = list.reduce((s, i) => s + Number(i.amount), 0);
  const pendingCount = list.filter((i) => i.status !== "POSTED").length;
  const postedCount = list.filter((i) => i.status === "POSTED").length;

  return (
    <ScreenScaffold
      title="Supplier invoices & goods receipts"
      subtitle="Invoices / Incoming stock register"
      pageNumber="23"
      tabs={[
        { label: "Invoice list", href: "/invoices", active: true },
        { label: "Scan invoice", href: "/invoices/scan" },
        { label: "OCR review", href: "/invoices/ocr" },
        { label: "Goods receipt", href: "/invoices/grn" },
      ]}
      actions={[
        { label: "Scan new invoice", href: "/invoices/scan", primary: true },
      ]}
      workflowNote="Invoice documents, purchase orders, goods receipt and stock ledger are linked. Duplicate supplier invoice numbers are blocked by a unique constraint before posting."
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Invoiced value</div>
          <div className="mt-1 text-2xl font-extrabold text-[#12313d]">{formatLKR(totalAmount)}</div>
          <div className="mt-1 text-xs text-slate-500">Incoming supplier spend</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Pending review</div>
          <div className="mt-1 text-2xl font-extrabold text-amber-700">{pendingCount} invoices</div>
          <div className="mt-1 text-xs text-slate-500">OCR / match checks</div>
        </div>
        <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
          <div className="text-xs text-slate-500">Posted receipts</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-700">{postedCount}</div>
          <div className="mt-1 text-xs text-slate-500">Reconciled to ledger</div>
        </div>
      </div>

      <div className="rounded-xl border border-[#dce7ea] bg-white p-4">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#dce7ea] text-slate-500">
              <th className="py-2 pr-3 font-bold">Invoice</th>
              <th className="py-2 pr-3 font-bold">Supplier</th>
              <th className="py-2 pr-3 font-bold">Date</th>
              <th className="py-2 pr-3 font-bold">Amount LKR</th>
              <th className="py-2 pr-3 font-bold">Status</th>
              <th className="py-2 text-right font-bold">Review</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {list.map((inv) => (
              <tr key={inv.id}>
                <td className="py-3 pr-3 font-bold text-[#12313d]">{inv.invoice_no}</td>
                <td className="py-3 pr-3">{(inv.supplier as { name: string } | null)?.name}</td>
                <td className="py-3 pr-3 text-slate-600">{inv.invoice_date}</td>
                <td className="py-3 pr-3 font-semibold">{Number(inv.amount).toLocaleString()}</td>
                <td className="py-3 pr-3">
                  <StatusBadge status={inv.status} />
                </td>
                <td className="py-3 text-right">
                  <Link
                    href={`/invoices/ocr?id=${inv.id}`}
                    className="text-[#0b7b79] font-bold hover:underline"
                  >
                    OCR / Match
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ScreenScaffold>
  );
}
