"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Lock, User, UserRound } from "lucide-react";

function LoginFormInner() {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/dashboard";
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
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
        setMessage("Account created. Confirm your email address before signing in.");
        setLoading(false);
        return;
      }

      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/dashboard";
      window.location.assign(safeNext);
    } catch {
      setError("Network error while contacting authentication service.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-[#e9f2fc] via-[#f4f8ff] to-[#e5f4f2] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      {/* Subtle decorative ambient curves */}
      <div className="pointer-events-none fixed -top-32 -left-32 h-96 w-96 rounded-full bg-[#3b82f6]/10 blur-3xl" />
      <div className="pointer-events-none fixed -bottom-32 -right-32 h-96 w-96 rounded-full bg-[#0d9488]/15 blur-3xl" />

      <div className="relative w-full max-w-[960px] rounded-[28px] bg-white shadow-[0_24px_70px_-18px_rgba(13,44,92,0.22)] border border-white/90 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Clean Clutter-Free Form */}
        <div className="lg:col-span-5 px-8 py-10 sm:px-11 sm:py-12 flex flex-col justify-center bg-white relative z-10">
          <div className="w-full max-w-xs mx-auto space-y-6">
            {/* Brand Header */}
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/brand/rxguard-mark.png"
                alt="RxGuard LK"
                className="h-10 w-10 object-contain shrink-0"
              />
              <div>
                <div className="text-lg font-extrabold tracking-tight text-[#0d2d62]">
                  Rx<span className="text-[#0b7b79]">Guard</span>{" "}
                  <span className="text-xs font-extrabold text-[#0d2d62]">LK</span>
                </div>
                <div className="text-[10px] font-medium text-slate-400">
                  Smart Pharmacy Platform
                </div>
              </div>
            </div>

            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0d2d62]">
                {mode === "signin" ? "Login" : "Create account"}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                {mode === "signin"
                  ? "Welcome to RxGuard LK Platform"
                  : "Register a new branch staff login"}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <div className="relative">
                  <UserRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-xl border border-[#dce7f3] bg-[#fafcff] pl-10 pr-3.5 py-2.5 text-sm text-[#0f2942] placeholder:text-slate-400 focus:border-[#0d63a5] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              )}

              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Staff email"
                  className="w-full rounded-xl border border-[#dce7f3] bg-[#fafcff] pl-10 pr-3.5 py-2.5 text-sm text-[#0f2942] placeholder:text-slate-400 focus:border-[#0d63a5] focus:bg-white focus:outline-none transition-colors"
                />
              </div>

              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full rounded-xl border border-[#dce7f3] bg-[#fafcff] pl-10 pr-10 py-2.5 text-sm text-[#0f2942] placeholder:text-slate-400 focus:border-[#0d63a5] focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="flex items-center justify-between text-xs pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "signin" ? "signup" : "signin");
                    setError(null);
                    setMessage(null);
                    setShowForgotHint(false);
                  }}
                  className="font-semibold text-slate-500 hover:text-[#0b7b79] cursor-pointer"
                >
                  {mode === "signin" ? "Create account" : "Back to login"}
                </button>

                {mode === "signin" && (
                  <button
                    type="button"
                    onClick={() => setShowForgotHint((v) => !v)}
                    className="font-semibold text-[#1565c0] hover:underline cursor-pointer"
                  >
                    Forgot?
                  </button>
                )}
              </div>

              {showForgotHint && mode === "signin" && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2 text-[11px] text-slate-600">
                  Contact your branch Owner / Manager inside <strong>Settings</strong> to reset or
                  reactivate a staff password.
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                  {error}
                </div>
              )}

              {message && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-gradient-to-r from-[#0d4aa6] via-[#0b7b79] to-[#0ca678] py-2.5 text-sm font-bold text-white shadow-md shadow-[#0b7b79]/20 hover:opacity-95 disabled:opacity-60 transition-opacity cursor-pointer"
              >
                {loading ? "Signing in..." : mode === "signin" ? "Login" : "Create account"}
              </button>
            </form>
          </div>
        </div>

        {/* Right: Curved Wave Divider + Pharmacy Illustration */}
        <div className="hidden lg:block lg:col-span-7 relative min-h-[500px] bg-[#dbeafe]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/login-illustration.jpg"
            alt="RxGuard LK pharmacist assisting patient at pharmacy counter"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />

          {/* Smooth organic S-wave white divider matching the sample layout */}
          <svg
            viewBox="0 0 140 600"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-y-0 -left-[1px] h-full w-28"
            aria-hidden="true"
          >
            <path
              d="M0,0 L78,0 C22,120 112,210 42,320 C-22,420 58,525 138,600 L0,600 Z"
              fill="#ffffff"
            />
            <path
              d="M78,0 C22,120 112,210 42,320 C-22,420 58,525 138,600"
              fill="none"
              stroke="#bfdbfe"
              strokeWidth="4"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#eef5fd]" />}>
      <LoginFormInner />
    </Suspense>
  );
}
