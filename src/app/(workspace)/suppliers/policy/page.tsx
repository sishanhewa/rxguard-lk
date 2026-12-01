"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";

interface Supplier {
  id: string;
  outlet_id: string;
  code: string;
  name: string;
  contact_info: string;
  payment_terms: string;
}

interface PolicyRow {
  id: string;
  product_category: string;
  months_before_expiry: number;
  reminder_months: number;
  agreement_ref: string;
  effective_date: string;
  approval_status: string;
}

function SupplierPolicyInner() {
  const searchParams = useSearchParams();
  const supParam = searchParams.get("supplier");
  const supabase = createClient();

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [policies, setPolicies] = useState<PolicyRow[]>([]);
  const [category, setCategory] = useState("");
  const [months, setMonths] = useState("6");
  const [agreement, setAgreement] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetSupId?: string | null) {
    const { data: sups } = await supabase.from("suppliers").select("*").order("code");
    const list = (sups ?? []) as Supplier[];
    setSuppliers(list);
    const chosen = list.find((s) => s.id === targetSupId) ?? list[0] ?? null;
    setSelected(chosen);
    if (chosen) {
      const { data: pols } = await supabase
        .from("supplier_return_policies")
        .select("*")
        .eq("supplier_id", chosen.id)
        .order("effective_date", { ascending: false });
      setPolicies((pols ?? []) as PolicyRow[]);
    }
  }

  useEffect(() => {
    load(supParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supParam]);

  async function addPolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !category.trim() || !agreement.trim()) {
      setFeedback("Product category and agreement reference are required.");
      return;
    }
    const { error } = await supabase.from("supplier_return_policies").insert({
      outlet_id: selected.outlet_id,
      supplier_id: selected.id,
      product_category: category.trim(),
      months_before_expiry: Number(months) || 6,
      reminder_months: 1,
      agreement_ref: agreement.trim(),
      approval_status: "PENDING",
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    setCategory("");
    setAgreement("");
    setFeedback("Versioned supplier return rule added (pending Owner review).");
    load(selected.id);
  }

  return (
    <ScreenScaffold
      title="Supplier record & return policy"
      subtitle={`Suppliers / ${selected?.name ?? "Distributor A"}`}
      pageNumber="20"
      tabs={[
        { label: "Supply records", href: "/suppliers" },
        { label: "Supplier policy", href: "/suppliers/policy", active: true },
        { label: "Purchase orders", href: "/suppliers/purchase-orders" },
      ]}
      workflowNote="Rules are supplier- and medicine-specific, versioned with effective dates and evidence. Missing policy triggers a review; never assume all products use the same cutoff."
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-600">Select distributor:</span>
        <select
          value={selected?.id ?? ""}
          onChange={(e) => load(e.target.value)}
          className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.code} — {s.name}
            </option>
          ))}
        </select>
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Distributor Profile & Add Rule
          </div>
          <div className="space-y-2 text-xs">
            <div>
              <span className="text-slate-500">Supplier ID:</span>{" "}
              <span className="font-bold">{selected?.code}</span>
            </div>
            <div>
              <span className="text-slate-500">Contact / terms:</span>{" "}
              <span className="font-semibold">
                {selected?.contact_info} / {selected?.payment_terms}
              </span>
            </div>
          </div>

          <form onSubmit={addPolicy} className="border-t border-[#dce7ea] pt-3 space-y-2.5">
            <div className="text-xs font-bold text-[#12313d]">Add Versioned Return Rule</div>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Product / category (e.g. Amoxicillin)"
              className="w-full rounded-lg border border-[#dce7ea] px-3 py-1.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={months}
                onChange={(e) => setMonths(e.target.value)}
                placeholder="Months before expiry"
                className="rounded-lg border border-[#dce7ea] px-3 py-1.5 text-xs"
              />
              <input
                type="text"
                value={agreement}
                onChange={(e) => setAgreement(e.target.value)}
                placeholder="Agreement ref"
                className="rounded-lg border border-[#dce7ea] px-3 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              Save Policy Rule
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#dce7ea] text-slate-500">
                <th className="py-2 pr-3 font-bold">Product / category</th>
                <th className="py-2 pr-3 font-bold">Rule before expiry</th>
                <th className="py-2 pr-3 font-bold">Reminder</th>
                <th className="py-2 pr-3 font-bold">Evidence</th>
                <th className="py-2 font-bold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {policies.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3 font-semibold text-[#12313d]">{p.product_category}</td>
                  <td className="py-2.5 pr-3">{p.months_before_expiry} months</td>
                  <td className="py-2.5 pr-3">{p.reminder_months} month before cutoff</td>
                  <td className="py-2.5 pr-3 text-slate-600">{p.agreement_ref}</td>
                  <td className="py-2.5">
                    <StatusBadge status={p.approval_status} />
                  </td>
                </tr>
              ))}
              {policies.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No return policies defined for this supplier (triggers manager review).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </ScreenScaffold>
  );
}

export default function SupplierPolicyPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading supplier policy...</div>}>
      <SupplierPolicyInner />
    </Suspense>
  );
}
