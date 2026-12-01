"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Banknote,
  CreditCard,
  QrCode,
  Printer,
  ShoppingCart,
  FileCheck2,
  Receipt,
  LockOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatLKR } from "@/lib/format";
import { generateReceiptNo } from "@/lib/pos-draft";

interface MedicineBatch {
  id: string;
  batch_code: string;
  qty_on_hand: number;
  expiry_date: string;
  status: string;
  is_verified: boolean;
}

interface MedicineCatalogItem {
  id: string;
  outlet_id: string;
  name: string;
  generic_name: string;
  barcode: string;
  category: string;
  unit_price: number;
  is_rx_required: boolean;
  is_controlled: boolean;
  batches: MedicineBatch[];
}

interface CartItem {
  batch_id: string;
  medicine_id: string;
  medicine_name: string;
  batch_code: string;
  qty: number;
  unit_price: number;
  is_rx_required: boolean;
  max_qty: number;
}

function PosWizardInner() {
  const searchParams = useSearchParams();
  const initialStepParam = Number(searchParams.get("step") || "1");
  const supabase = createClient();

  const [step, setStep] = useState<1 | 2 | 3>(
    initialStepParam === 2 ? 2 : initialStepParam === 3 ? 3 : 1
  );
  const [catalog, setCatalog] = useState<MedicineCatalogItem[]>([]);
  const [search, setSearch] = useState("");
  const [showBlocked, setShowBlocked] = useState(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);

  // Opening gate & user
  const [posUnlocked, setPosUnlocked] = useState(true);
  const [checklistId, setChecklistId] = useState<string | null>(null);
  const [outletId, setOutletId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState("pharmacist");
  const [cashierName, setCashierName] = useState("Pharmacist");

  // Step 2: Prescription check
  const [rxRef, setRxRef] = useState("RX-087");
  const [patientRef, setPatientRef] = useState("Walk-in Patient");
  const [slmcNumber, setSlmcNumber] = useState("SLMC-24109");
  const [rxChecks, setRxChecks] = useState({
    image: true,
    slmc: true,
    nmra: true,
    controlled: true,
  });

  // Step 3: Payment & Receipt
  const [receiptNo, setReceiptNo] = useState("POS-0130");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "QR">("CASH");
  const [cashTendered, setCashTendered] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [completedSale, setCompletedSale] = useState<{
    receipt_no: string;
    net_total: number;
    cash_tendered: number;
    change_amount: number;
    payment_method: string;
    items: CartItem[];
    discount: number;
    completed_at: string;
  } | null>(null);

  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  async function loadCatalogAndGate() {
    const [{ data: meds }, { data: cl }, { data: authRes }] = await Promise.all([
      supabase
        .from("medicines")
        .select(
          "id, outlet_id, name, generic_name, barcode, category, unit_price, is_rx_required, is_controlled, batches(id, batch_code, qty_on_hand, expiry_date, status, is_verified)"
        )
        .eq("active", true)
        .order("name"),
      supabase
        .from("opening_checklists")
        .select("id, pos_unlocked")
        .order("check_date", { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase.auth.getUser(),
    ]);

    if (meds) {
      const normalized = (meds as unknown as MedicineCatalogItem[]).map((m) => ({
        ...m,
        batches: [...(m.batches ?? [])].sort((a, b) =>
          a.expiry_date.localeCompare(b.expiry_date)
        ),
      }));
      setCatalog(normalized);
      if (normalized[0]) setOutletId(normalized[0].outlet_id);
    }

    if (cl) {
      setPosUnlocked(Boolean(cl.pos_unlocked));
      setChecklistId(cl.id);
    }

    if (authRes.user) {
      const { data: prof } = await supabase
        .from("user_profiles")
        .select("full_name, role")
        .eq("id", authRes.user.id)
        .maybeSingle();
      if (prof?.full_name) setCashierName(prof.full_name);
      if (prof?.role) setUserRole(prof.role);
    }
  }

  useEffect(() => {
    setReceiptNo(generateReceiptNo());
    loadCatalogAndGate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const todayStr = new Date().toISOString().slice(0, 10);

  function getBestFefoBatch(med: MedicineCatalogItem): MedicineBatch | null {
    return (
      med.batches.find(
        (b) =>
          b.is_verified &&
          ["GREEN", "YELLOW", "RED"].includes(b.status) &&
          b.qty_on_hand > 0 &&
          b.expiry_date > todayStr
      ) ?? null
    );
  }

  function getBlockedReason(med: MedicineCatalogItem): string | null {
    if (med.batches.length === 0) return "Out of stock";
    const blocked = med.batches.find((b) =>
      ["EXPIRED", "QUARANTINE", "RECALLED", "HOLD"].includes(b.status) ||
      !b.is_verified ||
      b.expiry_date <= todayStr
    );
    if (blocked) return `${blocked.status} (${blocked.batch_code})`;
    return "Out of stock (0 units)";
  }

  function addMedicineToCart(med: MedicineCatalogItem) {
    setBannerError(null);
    setBannerSuccess(null);

    const eligible = getBestFefoBatch(med);
    if (!eligible) {
      const reason = getBlockedReason(med);
      setBannerError(
        `Cannot sell ${med.name}: ${reason}. Expired, recalled, or quarantined stock is blocked.`
      );
      return;
    }

    setCart((prev) => {
      const existing = prev.find((c) => c.batch_id === eligible.id);
      if (existing) {
        if (existing.qty + 1 > eligible.qty_on_hand) {
          setBannerError(
            `Only ${eligible.qty_on_hand} units available in batch ${eligible.batch_code}.`
          );
          return prev;
        }
        return prev.map((c) =>
          c.batch_id === eligible.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [
        ...prev,
        {
          batch_id: eligible.id,
          medicine_id: med.id,
          medicine_name: med.name,
          batch_code: eligible.batch_code,
          qty: 1,
          unit_price: Number(med.unit_price),
          is_rx_required: med.is_rx_required,
          max_qty: eligible.qty_on_hand,
        },
      ];
    });
  }

  function updateQty(batchId: string, delta: number) {
    setBannerError(null);
    setCart((prev) =>
      prev
        .map((item) =>
          item.batch_id === batchId
            ? { ...item, qty: Math.min(item.max_qty, Math.max(0, item.qty + delta)) }
            : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  function handleBarcodeEnter(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = search.trim().toLowerCase();
    if (!q) return;
    const exact = catalog.find(
      (m) =>
        m.barcode.toLowerCase() === q ||
        m.batches.some((b) => b.batch_code.toLowerCase() === q)
    );
    if (exact) {
      addMedicineToCart(exact);
      setSearch("");
    }
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty * item.unit_price, 0),
    [cart]
  );
  const netPayable = Math.max(0, subtotal - (Number(discount) || 0));
  const hasRxItems = cart.some((item) => item.is_rx_required);
  const cashChange =
    paymentMethod === "CASH" ? Math.max(0, (Number(cashTendered) || 0) - netPayable) : 0;

  useEffect(() => {
    if (step === 3 && paymentMethod === "CASH" && cashTendered === 0 && netPayable > 0) {
      setCashTendered(netPayable);
    }
  }, [step, paymentMethod, cashTendered, netPayable]);

  async function quickUnlockOpening() {
    if (!checklistId) return;
    const { error } = await supabase
      .from("opening_checklists")
      .update({
        night_temp_status: "DONE",
        open_temp_alerts_status: "DONE",
        recall_expiry_status: "DONE",
        cash_float_status: "DONE",
        pos_unlocked: true,
        verified_by: cashierName,
        verified_at: new Date().toISOString(),
      })
      .eq("id", checklistId);
    if (!error) {
      setPosUnlocked(true);
      setBannerSuccess("Opening controls verified and POS unlocked.");
    } else {
      setBannerError(error.message);
    }
  }

  function handleStep1Next() {
    setBannerError(null);
    if (cart.length === 0) {
      setBannerError("Add at least one medicine to the bill before continuing.");
      return;
    }
    if (hasRxItems) {
      setStep(2);
    } else {
      setCashTendered(netPayable);
      setStep(3);
    }
  }

  async function handleVerifyRxAndNext() {
    setBannerError(null);
    if (userRole === "sales_assistant") {
      setBannerError(
        "Pharmacist authorization required: Pharmacy Assistants cannot verify prescription items."
      );
      return;
    }
    if (!rxRef.trim() || !slmcNumber.trim()) {
      setBannerError("Prescription reference and prescriber SLMC number are required.");
      return;
    }
    if (!rxChecks.image || !rxChecks.slmc || !rxChecks.nmra || !rxChecks.controlled) {
      setBannerError("Confirm all 4 clinical safety checks before proceeding to payment.");
      return;
    }
    if (!outletId) return;

    const { error } = await supabase.from("prescriptions").upsert(
      {
        outlet_id: outletId,
        rx_ref: rxRef.trim(),
        rx_date: todayStr,
        patient_label: patientRef.trim() || "Walk-in Patient",
        slmc_number: slmcNumber.trim(),
        slmc_verified: true,
        nmra_verified: true,
        controlled_checked: true,
        image_verified: true,
        verified_by: cashierName,
        status: "VERIFIED",
      },
      { onConflict: "outlet_id,rx_ref" }
    );

    if (error) {
      setBannerError(error.message);
      return;
    }

    setCashTendered(netPayable);
    setStep(3);
  }

  async function handleCompleteSale(autoPrint = false) {
    setBannerError(null);
    if (!posUnlocked) {
      setBannerError("POS is locked. Click 'Confirm & Unlock POS' at the top first.");
      return;
    }
    if (paymentMethod === "CASH" && cashTendered < netPayable) {
      setBannerError("Cash received cannot be less than the total payable.");
      return;
    }

    setSubmitting(true);
    const tenderedAmount = paymentMethod === "CASH" ? Number(cashTendered) : netPayable;
    const { data, error } = await supabase.rpc("commit_pos_sale", {
      p_receipt_no: receiptNo,
      p_patient_ref: patientRef.trim(),
      p_prescription_ref: hasRxItems ? rxRef.trim() : null,
      p_discount: Number(discount) || 0,
      p_payment_method: paymentMethod,
      p_cash_tendered: tenderedAmount,
      p_lines: cart.map((c) => ({ batch_id: c.batch_id, qty: c.qty })),
    });

    if (error) {
      setBannerError(error.message);
      setSubmitting(false);
      return;
    }

    setCompletedSale({
      receipt_no: data?.receipt_no ?? receiptNo,
      net_total: Number(data?.net_total ?? netPayable),
      cash_tendered: tenderedAmount,
      change_amount: Number(data?.change_amount ?? cashChange),
      payment_method: paymentMethod,
      items: [...cart],
      discount: Number(discount) || 0,
      completed_at: new Date().toLocaleString("en-GB", { timeZone: "Asia/Colombo" }),
    });
    setSubmitting(false);
    loadCatalogAndGate();
    if (autoPrint) {
      setTimeout(() => window.print(), 150);
    }
  }

  function startNewBill() {
    setCompletedSale(null);
    setCart([]);
    setDiscount(0);
    setCashTendered(0);
    setReceiptNo(generateReceiptNo());
    setBannerError(null);
    setBannerSuccess(null);
    setStep(1);
  }

  const filteredCatalog = catalog.filter((med) => {
    const eligible = getBestFefoBatch(med);
    if (!showBlocked && !eligible) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      med.name.toLowerCase().includes(q) ||
      med.generic_name.toLowerCase().includes(q) ||
      med.barcode.toLowerCase().includes(q) ||
      med.batches.some((b) => b.batch_code.toLowerCase().includes(q))
    );
  });

  // Completed Receipt View
  if (completedSale) {
    return (
      <div className="max-w-lg mx-auto space-y-4">
        <div className="rounded-2xl border border-[#dce7ea] bg-white p-6 shadow-sm space-y-4">
          <div className="no-print flex items-center gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Payment recorded and stock updated successfully.
          </div>

          <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-0.5">
            <div className="text-base font-extrabold text-[#12313d]">
              RxGuard LK — Negombo Central Pharmacy
            </div>
            <div className="text-[11px] text-slate-500">
              No. 42 Main Street, Negombo • Tel: +94 31 222 4400
            </div>
            <div className="text-[11px] text-slate-500 pt-1">
              Receipt: <span className="font-mono font-bold text-[#12313d]">{completedSale.receipt_no}</span> • {completedSale.completed_at}
            </div>
            <div className="text-[11px] text-slate-500">
              Cashier: {cashierName} • Payment: {completedSale.payment_method}
            </div>
          </div>

          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-1.5 font-bold">Item</th>
                <th className="py-1.5 font-bold text-center">Qty</th>
                <th className="py-1.5 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {completedSale.items.map((item) => (
                <tr key={item.batch_id}>
                  <td className="py-2">
                    <div className="font-semibold text-[#12313d]">{item.medicine_name}</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      Batch {item.batch_code} @ {formatLKR(item.unit_price)}
                    </div>
                  </td>
                  <td className="py-2 text-center">{item.qty}</td>
                  <td className="py-2 text-right font-semibold">
                    {formatLKR(item.qty * item.unit_price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="border-t border-dashed border-slate-300 pt-3 space-y-1 text-xs">
            {completedSale.discount > 0 && (
              <div className="flex justify-between text-rose-700">
                <span>Discount</span>
                <span>-{formatLKR(completedSale.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-[#12313d]">
              <span>TOTAL</span>
              <span className="text-[#0b7b79]">{formatLKR(completedSale.net_total)}</span>
            </div>
            {completedSale.payment_method === "CASH" && (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>Cash tendered</span>
                  <span>{formatLKR(completedSale.cash_tendered)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Change due</span>
                  <span>{formatLKR(completedSale.change_amount)}</span>
                </div>
              </>
            )}
          </div>

          <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce7ea] bg-white px-4 py-2 text-xs font-bold text-[#12313d] hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </button>
            <button
              type="button"
              onClick={startNewBill}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b7b79] px-5 py-2 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              New Bill
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Bar: Title + Clear 3-Step Guided Stepper */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#12313d]">POS Counter</h1>
          <p className="text-xs text-slate-500">
            Bill {receiptNo} • Cashier: {cashierName}
          </p>
        </div>

        {/* 3-Step Indicator */}
        <div className="flex items-center gap-1.5 rounded-xl border border-[#dce7ea] bg-white p-1.5">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              step === 1
                ? "bg-[#0b7b79] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            1. Add Items
          </button>
          <span className="text-slate-300">→</span>
          <button
            type="button"
            onClick={() => cart.length > 0 && setStep(2)}
            disabled={cart.length === 0}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
              step === 2
                ? "bg-[#0b7b79] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            2. Prescription {hasRxItems ? "(Required)" : "(Optional)"}
          </button>
          <span className="text-slate-300">→</span>
          <button
            type="button"
            onClick={() => cart.length > 0 && !hasRxItems && setStep(3)}
            disabled={cart.length === 0}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 ${
              step === 3
                ? "bg-[#0b7b79] text-white"
                : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Receipt className="h-3.5 w-3.5" />
            3. Payment
          </button>
        </div>
      </div>

      {/* Opening Gate Warning */}
      {!posUnlocked && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <ShieldAlert className="h-4 w-4 text-amber-700 shrink-0" />
            Morning opening check is not completed yet — checkout is locked until verified.
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/opening"
              className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Review Checklist
            </Link>
            <button
              type="button"
              onClick={quickUnlockOpening}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0b7b79] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              <LockOpen className="h-3.5 w-3.5" />
              Confirm & Unlock POS
            </button>
          </div>
        </div>
      )}

      {bannerError && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 flex items-center gap-2 text-xs font-bold text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{bannerError}</span>
        </div>
      )}

      {bannerSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {bannerSuccess}
        </div>
      )}

      {/* STEP 1: SELECT MEDICINES & CART */}
      {step === 1 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Medicine Grid */}
          <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleBarcodeEnter}
                  placeholder="Scan barcode or search medicine name (press Enter to add)..."
                  className="w-full rounded-lg border border-[#dce7ea] pl-9 pr-3 py-2 text-sm focus:border-[#0b7b79] focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showBlocked}
                  onChange={(e) => setShowBlocked(e.target.checked)}
                  className="rounded border-slate-300 text-[#0b7b79]"
                />
                Show blocked / out-of-stock
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
              {filteredCatalog.map((med) => {
                const best = getBestFefoBatch(med);
                const blockedReason = !best ? getBlockedReason(med) : null;
                return (
                  <div
                    key={med.id}
                    className={`rounded-xl border p-3 flex flex-col justify-between gap-2 transition-colors ${
                      best
                        ? "border-[#dce7ea] bg-white hover:border-[#0b7b79]"
                        : "border-rose-200 bg-rose-50/40"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-[#12313d] leading-snug">
                          {med.name}
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            med.is_rx_required
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {med.is_rx_required ? "RX" : "OTC"}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{med.generic_name}</div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div>
                        <div className="text-sm font-extrabold text-[#12313d]">
                          {formatLKR(med.unit_price)}
                        </div>
                        {best ? (
                          <div className="text-[11px] text-emerald-700 font-medium">
                            Batch {best.batch_code} • {best.qty_on_hand} left
                          </div>
                        ) : (
                          <div className="text-[11px] text-rose-700 font-semibold">
                            {blockedReason}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => addMedicineToCart(med)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                          best
                            ? "bg-[#0b7b79] text-white hover:bg-[#096362]"
                            : "bg-rose-100 text-rose-800 hover:bg-rose-200"
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredCatalog.length === 0 && (
                <div className="col-span-full py-10 text-center space-y-2">
                  <p className="text-xs text-slate-500">No matching available medicines found.</p>
                  <Link
                    href="/network"
                    className="inline-block text-xs font-bold text-[#0b7b79] hover:underline"
                  >
                    Search Partner Pharmacy Network →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Right: Active Bill Cart */}
          <div className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div className="text-sm font-bold text-[#12313d]">
                Current Bill ({cart.length} {cart.length === 1 ? "item" : "items"})
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                >
                  Clear all
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Click <strong>+ Add</strong> on any medicine on the left to start billing.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {cart.map((item) => (
                  <div key={item.batch_id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#12313d] truncate">
                        {item.medicine_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Batch {item.batch_code} • {formatLKR(item.unit_price)} each
                        {item.is_rx_required && (
                          <span className="ml-1.5 font-bold text-amber-700">• RX</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center rounded-lg border border-[#dce7ea]">
                        <button
                          type="button"
                          onClick={() => updateQty(item.batch_id, -1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.batch_id, 1)}
                          className="p-1.5 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <div className="w-20 text-right text-xs font-bold text-[#12313d]">
                        {formatLKR(item.qty * item.unit_price)}
                      </div>
                      <button
                        type="button"
                        onClick={() => updateQty(item.batch_id, -item.qty)}
                        className="text-slate-400 hover:text-rose-700 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="border-t border-slate-100 pt-3 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-semibold">{formatLKR(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-slate-600">
                <span>Discount (LKR)</span>
                <input
                  type="number"
                  min={0}
                  max={subtotal}
                  value={discount}
                  onChange={(e) => setDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-24 rounded-lg border border-[#dce7ea] px-2.5 py-1 text-right text-xs font-bold"
                />
              </div>
              <div className="flex items-center justify-between text-base font-extrabold text-[#12313d] pt-1 border-t border-slate-100">
                <span>Total Payable</span>
                <span className="text-[#0b7b79]">{formatLKR(netPayable)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStep1Next}
              disabled={cart.length === 0}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#0b7b79] py-3 text-sm font-bold text-white hover:bg-[#096362] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {hasRxItems
                ? "Next: Verify Prescription"
                : `Next: Payment (${formatLKR(netPayable)})`}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: PRESCRIPTION VERIFICATION */}
      {step === 2 && (
        <div className="max-w-3xl mx-auto rounded-xl border border-[#dce7ea] bg-white p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-lg font-bold text-[#12313d]">
                Step 2: Prescription Verification
              </h2>
              <p className="text-xs text-slate-500">
                Confirm prescriber SLMC and clinical checks before dispensing RX medicines.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#dce7ea] px-3 py-1.5 text-xs font-bold text-[#12313d] hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Items
            </button>
          </div>

          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            <strong>Prescription items in bill:</strong>{" "}
            {cart
              .filter((c) => c.is_rx_required)
              .map((c) => `${c.medicine_name} (×${c.qty})`)
              .join(", ") || "None (OTC only)"}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Prescription Ref
              </label>
              <input
                type="text"
                value={rxRef}
                onChange={(e) => setRxRef(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Patient Reference
              </label>
              <input
                type="text"
                value={patientRef}
                onChange={(e) => setPatientRef(e.target.value)}
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#12313d] mb-1">
                Doctor SLMC Number
              </label>
              <input
                type="text"
                value={slmcNumber}
                onChange={(e) => setSlmcNumber(e.target.value)}
                placeholder="e.g. SLMC-24109"
                className="w-full rounded-lg border border-[#dce7ea] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              { key: "image" as const, label: "Original prescription date & signature checked" },
              { key: "slmc" as const, label: "Prescriber SLMC number verified" },
              { key: "nmra" as const, label: "Medicine NMRA registration confirmed" },
              { key: "controlled" as const, label: "Dosage & controlled medicine rules checked" },
            ].map((chk) => (
              <label
                key={chk.key}
                className="flex items-center gap-2.5 rounded-lg border border-[#dce7ea] p-3 text-xs font-semibold text-[#12313d] cursor-pointer hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={rxChecks[chk.key]}
                  onChange={(e) =>
                    setRxChecks((prev) => ({ ...prev, [chk.key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded text-[#0b7b79]"
                />
                {chk.label}
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dce7ea] px-4 py-2.5 text-xs font-bold text-[#12313d] hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
            <button
              type="button"
              onClick={handleVerifyRxAndNext}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0b7b79] px-6 py-2.5 text-sm font-bold text-white hover:bg-[#096362] cursor-pointer"
            >
              Approve & Next: Payment
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PAYMENT & COMPLETE SALE */}
      {step === 3 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 rounded-xl border border-[#dce7ea] bg-white p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#12313d]">Step 3: Collect Payment</h2>
                <p className="text-xs text-slate-500">Select payment method and complete bill.</p>
              </div>
              <button
                type="button"
                onClick={() => setStep(hasRxItems ? 2 : 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#dce7ea] px-3 py-1.5 text-xs font-bold text-[#12313d] hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { id: "CASH" as const, label: "Cash", icon: Banknote },
                { id: "CARD" as const, label: "Card", icon: CreditCard },
                { id: "QR" as const, label: "QR Pay", icon: QrCode },
              ].map((m) => {
                const Icon = m.icon;
                const active = paymentMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`flex flex-col items-center justify-center gap-2 rounded-xl border py-4 text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? "border-[#0b7b79] bg-[#e9f5f4] text-[#0b7b79]"
                        : "border-[#dce7ea] bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                    {m.label}
                  </button>
                );
              })}
            </div>

            {paymentMethod === "CASH" && (
              <div className="space-y-3 rounded-xl bg-slate-50 border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-[#12313d]">
                    Cash Received (LKR)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[netPayable, 500, 1000, 2000, 5000].map((amt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCashTendered(amt)}
                        className="rounded-md border border-[#dce7ea] bg-white px-2.5 py-1 text-[11px] font-bold text-[#12313d] hover:border-[#0b7b79] cursor-pointer"
                      >
                        {i === 0 ? "Exact" : amt.toLocaleString()}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  value={cashTendered}
                  onChange={(e) => setCashTendered(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-[#dce7ea] bg-white px-3.5 py-2.5 text-lg font-extrabold text-[#12313d]"
                />
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-slate-600">Change to return</span>
                  <span className="text-xl font-extrabold text-emerald-700">
                    {formatLKR(cashChange)}
                  </span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => handleCompleteSale(false)}
                className="flex items-center justify-center gap-2 rounded-xl bg-[#0b7b79] py-3 text-sm font-bold text-white hover:bg-[#096362] disabled:opacity-50 cursor-pointer shadow-sm"
              >
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? "Processing..." : `Complete Sale (${formatLKR(netPayable)})`}
              </button>
              <button
                type="button"
                disabled={submitting || cart.length === 0}
                onClick={() => handleCompleteSale(true)}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#0b7b79] bg-[#e9f5f4] py-3 text-sm font-bold text-[#0b7b79] hover:bg-[#0b7b79] hover:text-white disabled:opacity-50 cursor-pointer transition-colors"
              >
                <Printer className="h-4 w-4" />
                Complete &amp; Print
              </button>
            </div>
          </div>

          {/* Right: Summary */}
          <div className="lg:col-span-5 rounded-xl border border-[#dce7ea] bg-white p-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Bill Summary ({receiptNo})
            </div>
            <div className="divide-y divide-slate-100 text-xs">
              {cart.map((item) => (
                <div key={item.batch_id} className="py-2 flex justify-between">
                  <div>
                    <span className="font-semibold text-[#12313d]">{item.medicine_name}</span>
                    <span className="text-slate-400"> × {item.qty}</span>
                  </div>
                  <span className="font-bold">{formatLKR(item.qty * item.unit_price)}</span>
                </div>
              ))}
              {discount > 0 && (
                <div className="py-2 flex justify-between text-rose-700">
                  <span>Discount</span>
                  <span>-{formatLKR(discount)}</span>
                </div>
              )}
              <div className="pt-3 flex justify-between text-base font-extrabold text-[#12313d]">
                <span>Net Payable</span>
                <span className="text-[#0b7b79]">{formatLKR(netPayable)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function PosPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading POS counter...</div>}>
      <PosWizardInner />
    </Suspense>
  );
}
