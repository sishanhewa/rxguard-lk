"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Plus,
  ShieldCheck,
  ThermometerSnowflake,
  FileCheck2,
  PackageCheck,
  Eye,
  EyeOff,
  Lock,
} from "lucide-react";

function LoginFormInner() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const endpoint = mode === "signin" ? "/api/auth/login" : "/api/auth/signup";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "signin"
            ? { email, password }
            : { email, password, fullName }
        ),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        error?: string;
        needsConfirmation?: boolean;
      };

      if (!res.ok || payload.error) {
        setError(payload.error ?? "Authentication failed.");
        setLoading(false);
        return;
      }

      if (mode === "signup" && payload.needsConfirmation) {
        setMessage(
          "Staff account created. Please confirm your email address before signing in."
        );
        setLoading(false);
        return;
      }

      const safeNext = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard";
      window.location.assign(safeNext);
    } catch {
      setError("Network error while contacting authentication service.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2f7f8] flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden border border-[#dce7ea] bg-white shadow-xl">
        {/* Left Brand & Security Panel */}
        <div className="lg:col-span-5 bg-[#12313d] text-white p-8 flex flex-col justify-between relative">
          <div className="absolute inset-y-0 left-0 w-1.5 bg-[#0b7b79]" />
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0b7b79] shadow">
                <Plus className="h-6 w-6 stroke-[3.5] text-white" />
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight">RxGuard LK</div>
                <div className="text-[11px] font-semibold uppercase tracking-widest text-teal-200/80">
                  Pharmacy POS & Compliance
                </div>
              </div>
            </div>

            <div>
              <h2 className="text-2xl font-bold leading-snug">
                Integrated Pharmacy Operations &amp; Clinical Safety
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                Sign in with your assigned staff account to access counter billing, batch inventory,
                cold-chain monitoring, and controlled register workflows.
              </p>
            </div>

            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3 rounded-xl bg-white/5 border border-white/10 p-3">
                <PackageCheck className="h-4 w-4 text-teal-300 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold">FEFO Batch Protection</div>
                  <div className="text-[11px] text-slate-300">
                    Automatic blocking of expired, recalled, or quarantined stock at checkout.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white/5 border border-white/10 p-3">
                <FileCheck2 className="h-4 w-4 text-teal-300 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold">SLMC &amp; NMRA Verification</div>
                  <div className="text-[11px] text-slate-300">
                    Pharmacist sign-off and append-only prescription drug register entries.
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-white/5 border border-white/10 p-3">
                <ThermometerSnowflake className="h-4 w-4 text-teal-300 mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs font-bold">Cold-Chain Excursion Controls</div>
                  <div className="text-[11px] text-slate-300">
                    Continuous sensor logging with 10:00 AM / 7:00 PM pharmacist review.
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
            <span>Negombo Central Pharmacy</span>
            <span>LKR • Asia/Colombo</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-8 md:p-10 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e9f5f4] px-3 py-1 text-[11px] font-bold text-[#0b7b79]">
                <Lock className="h-3 w-3" />
                Authorized Staff Portal
              </div>
              <h1 className="mt-3 text-2xl font-bold text-[#12313d]">
                {mode === "signin" ? "Sign in to your account" : "Register staff account"}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Branch: Negombo Central Pharmacy (NEG-01)
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-md py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "signin"
                    ? "bg-white text-[#12313d] shadow-sm"
                    : "text-slate-600 hover:text-[#12313d]"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                  setMessage(null);
                }}
                className={`rounded-md py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  mode === "signup"
                    ? "bg-white text-[#12313d] shadow-sm"
                    : "text-slate-600 hover:text-[#12313d]"
                }`}
              >
                Create account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label className="block text-xs font-bold text-[#12313d] mb-1.5">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Sanduni Silva"
                    className="w-full rounded-lg border border-[#dce7ea] px-3.5 py-2.5 text-sm focus:border-[#0b7b79] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#12313d] mb-1.5">
                  Staff email
                </label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@rxguardlk.com"
                  className="w-full rounded-lg border border-[#dce7ea] px-3.5 py-2.5 text-sm focus:border-[#0b7b79] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#12313d] mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-lg border border-[#dce7ea] pl-3.5 pr-10 py-2.5 text-sm focus:border-[#0b7b79] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              {message && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#0b7b79] py-2.5 text-sm font-bold text-white hover:bg-[#096362] disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
              >
                {loading
                  ? "Signing in..."
                  : mode === "signin"
                  ? "Sign in"
                  : "Create staff account"}
              </button>
            </form>

            <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-2">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0b7b79]" />
              <span>Role-based access control &amp; audit logging active for all terminals.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f2f7f8]" />}>
      <LoginFormInner />
    </Suspense>
  );
}
