"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { ScreenScaffold } from "@/components/ScreenScaffold";
import { StatusBadge } from "@/components/StatusBadge";
import { formatColomboDateTime } from "@/lib/format";

interface RegEntry {
  id: string;
  outlet_id: string;
  entry_code: string;
  rx_ref: string;
  patient_restricted: string;
  prescriber_ref: string;
  medicine_batch: string;
  qty: number;
  linked_sale_receipt: string | null;
  status: string;
  created_at: string;
}

interface Amendment {
  id: string;
  field_name: string;
  original_value: string;
  revised_value: string;
  reason: string;
  amended_by: string;
  created_at: string;
}

function RegisterEntryInner() {
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id");
  const supabase = createClient();

  const [entries, setEntries] = useState<RegEntry[]>([]);
  const [selected, setSelected] = useState<RegEntry | null>(null);
  const [amendments, setAmendments] = useState<Amendment[]>([]);
  const [fieldName, setFieldName] = useState("Prescriber");
  const [revisedValue, setRevisedValue] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load(targetId?: string | null) {
    const { data: list } = await supabase
      .from("drug_register_entries")
      .select("*")
      .order("created_at", { ascending: false });
    const rows = (list ?? []) as RegEntry[];
    setEntries(rows);
    const chosen = rows.find((r) => r.id === targetId) ?? rows[0] ?? null;
    setSelected(chosen);
    if (chosen) {
      const { data: ams } = await supabase
        .from("drug_register_amendments")
        .select("*")
        .eq("entry_id", chosen.id)
        .order("created_at", { ascending: false });
      setAmendments((ams ?? []) as Amendment[]);
    }
  }

  useEffect(() => {
    load(idParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idParam]);

  async function appendAmendment(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !revisedValue.trim() || !reason.trim()) {
      setFeedback("Revised value and justification reason are required.");
      return;
    }
    const { data: authRes } = await supabase.auth.getUser();
    const actor = authRes.user?.email ?? "Pharmacist";
    const original =
      fieldName === "Prescriber"
        ? selected.prescriber_ref
        : fieldName === "Medicine / batch"
        ? selected.medicine_batch
        : selected.patient_restricted;

    const { error } = await supabase.from("drug_register_amendments").insert({
      outlet_id: selected.outlet_id,
      entry_id: selected.id,
      field_name: fieldName,
      original_value: original,
      revised_value: revisedValue.trim(),
      reason: reason.trim(),
      amended_by: actor,
    });

    if (error) {
      setFeedback(error.message);
      return;
    }

    await supabase.from("audit_events").insert({
      outlet_id: selected.outlet_id,
      actor_name: actor,
      actor_role: "pharmacist",
      action: "DRUG_REGISTER_AMENDMENT",
      entity_type: "drug_register",
      entity_id: selected.entry_code,
      details: { field: fieldName, original, revised: revisedValue.trim(), reason: reason.trim() },
    });

    setRevisedValue("");
    setReason("");
    setFeedback(`Append-only amendment recorded on ${selected.entry_code}. Original entry preserved.`);
    load(selected.id);
  }

  return (
    <ScreenScaffold
      title="Register entry / audit amendment"
      subtitle={`Drug register / ${selected?.entry_code ?? "DR-037"}`}
      pageNumber="31"
      tabs={[
        { label: "Register", href: "/drug-register" },
        { label: "Entry review", href: "/drug-register/entry", active: true },
      ]}
      workflowNote="After closing, corrections append an amendment containing reason, original and revised values, identity and timestamp. Never erase original register entries."
    >
      <div className="flex items-center gap-2">
        <span className="text-xs font-bold text-slate-600">Select entry:</span>
        <select
          value={selected?.id ?? ""}
          onChange={(e) => load(e.target.value)}
          className="rounded-lg border border-[#dce7ea] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          {entries.map((e) => (
            <option key={e.id} value={e.id}>
              {e.entry_code} — {e.rx_ref} ({e.status})
            </option>
          ))}
        </select>
        {selected && <StatusBadge status={selected.status} />}
      </div>

      {feedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-semibold text-teal-900">
          {feedback}
        </div>
      )}

      {selected && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#dce7ea] text-slate-500">
                  <th className="py-2 pr-3 font-bold">Field</th>
                  <th className="py-2 font-bold">Recorded value (Immutable Original)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-slate-600">Patient</td>
                  <td className="py-2.5">{selected.patient_restricted}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-slate-600">Prescriber</td>
                  <td className="py-2.5">{selected.prescriber_ref}</td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-slate-600">Prescription / date</td>
                  <td className="py-2.5">
                    {selected.rx_ref} / {formatColomboDateTime(selected.created_at)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-slate-600">Medicine / batch / qty</td>
                  <td className="py-2.5 font-semibold text-[#12313d]">
                    {selected.medicine_batch} / {selected.qty}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-semibold text-slate-600">Linked sale</td>
                  <td className="py-2.5 font-mono">{selected.linked_sale_receipt ?? "—"}</td>
                </tr>
              </tbody>
            </table>

            {amendments.length > 0 && (
              <div className="border-t border-[#dce7ea] pt-3">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Appended Audit Amendments
                </div>
                <div className="space-y-2">
                  {amendments.map((a) => (
                    <div key={a.id} className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5 text-xs">
                      <div className="font-bold text-[#12313d]">
                        {a.field_name}: &ldquo;{a.original_value}&rdquo; → &ldquo;{a.revised_value}&rdquo;
                      </div>
                      <div className="text-[11px] text-slate-600">
                        Reason: {a.reason} • By {a.amended_by} ({formatColomboDateTime(a.created_at)})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <form
            onSubmit={appendAmendment}
            className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3"
          >
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Append Audit Amendment
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">Field</label>
              <select
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              >
                <option value="Prescriber">Prescriber</option>
                <option value="Medicine / batch">Medicine / batch</option>
                <option value="Patient">Patient</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">Revised value</label>
              <input
                type="text"
                required
                value={revisedValue}
                onChange={(e) => setRevisedValue(e.target.value)}
                placeholder="Corrected value"
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Mandatory reason
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for amendment"
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-[#0b7b79] py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              Append Amendment Record
            </button>
          </form>
        </div>
      )}
    </ScreenScaffold>
  );
}

export default function RegisterEntryPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading register entry...</div>}>
      <RegisterEntryInner />
    </Suspense>
  );
}
