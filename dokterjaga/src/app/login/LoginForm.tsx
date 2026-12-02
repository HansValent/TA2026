// src/app/login/LoginForm.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Hospital,
  KeyRound,
  Lock,
  LogIn,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  loginUser,
  loginWithToken,
  resetPasswordWithOtp,
  resolveRedirectByRoles,
  sendForgotPasswordOtp,
} from "@/services/usersService";

type LoginViewMode = "login" | "forgot-otp" | "reset-password";

export default function LoginForm() {
  const searchParams = useSearchParams();
  const ssoToken = searchParams.get("accessToken");
  const queryMessage = searchParams.get("message");

  const [viewMode, setViewMode] = useState<LoginViewMode>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(Boolean(ssoToken));
  const [statusLabel, setStatusLabel] = useState("Masuk ke Sistem");

  // State Lupa Password OTP Ponsel
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [forgotPhone, setForgotPhone] = useState("");
  const [resolvedUsername, setResolvedUsername] = useState("");
  const [maskedPhone, setMaskedPhone] = useState("");
  const [otpDebugHint, setOtpDebugHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");

  // Pesan awal dihitung langsung tanpa setState di dalam useEffect
  const [feedback, setFeedback] = useState<{
    type: "error" | "success" | "warning";
    text: string;
  } | null>(() => {
    if (queryMessage === "idle") {
      return {
        type: "warning",
        text: "Sesi Anda berakhir karena tidak ada aktivitas (idle timeout). Silakan login kembali.",
      };
    }
    if (queryMessage === "unauthorized") {
      return {
        type: "warning",
        text: "Silakan login terlebih dahulu untuk mengakses halaman tersebut.",
      };
    }
    return null;
  });

  const ssoHandledRef = useRef(false);

  // Proses SSO Carolus Connect hanya jika parameter accessToken tersedia
  useEffect(() => {
    if (!ssoToken || ssoHandledRef.current) return;
    ssoHandledRef.current = true;

    const handleSso = async () => {
      setStatusLabel("Memverifikasi SSO...");
      try {
        const session = await loginWithToken(ssoToken);
        const target =
          session.redirect_to ||
          resolveRedirectByRoles(session.roles).redirectPath;
        setStatusLabel("Mengalihkan ke Dashboard...");
        window.location.replace(target);
      } catch (err) {
        setLoading(false);
        setStatusLabel("Masuk ke Sistem");
        setFeedback({
          type: "error",
          text:
            err instanceof Error
              ? err.message
              : "Autentikasi SSO gagal. Silakan login secara manual.",
        });
      }
    };

    void handleSso();
  }, [ssoToken]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setFeedback({
        type: "error",
        text: "Username / NPK / Email dan Password wajib diisi.",
      });
      return;
    }

    setFeedback(null);
    setLoading(true);
    setStatusLabel("Memverifikasi Akun...");

    try {
      const session = await loginUser({
        username: cleanUser,
        password,
      });

      const target =
        session.redirect_to ||
        resolveRedirectByRoles(session.roles).redirectPath;

      setStatusLabel("Mengalihkan ke Dashboard...");
      // Biarkan loading tetap true saat browser berpindah halaman agar tidak terjadi klik ganda
      window.location.replace(target);
    } catch (err) {
      setLoading(false);
      setStatusLabel("Masuk ke Sistem");
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Username atau password tidak valid.",
      });
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (!forgotIdentifier.trim() && !forgotPhone.trim()) {
      setFeedback({
        type: "error",
        text: "Masukkan Username / NPK atau Nomor Ponsel yang terdaftar.",
      });
      return;
    }

    setFeedback(null);
    setOtpDebugHint(null);
    setLoading(true);

    try {
      const res = await sendForgotPasswordOtp({
        username: forgotIdentifier.trim() || undefined,
        no_hp: forgotPhone.trim() || undefined,
      });

      setResolvedUsername(res.username);
      setMaskedPhone(res.masked_phone || forgotPhone);
      if (res.otp_debug) {
        setOtpDebugHint(String(res.otp_debug));
      }

      setFeedback({
        type: "success",
        text:
          res.message ||
          "Kode OTP telah dikirim ke nomor ponsel terdaftar. Silakan buat password baru.",
      });
      setViewMode("reset-password");
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal mengirim kode OTP ke nomor ponsel.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    if (otpCode.trim().length !== 6) {
      setFeedback({
        type: "error",
        text: "Kode OTP harus terdiri dari 6 digit angka.",
      });
      return;
    }
    if (newPassword.length < 6) {
      setFeedback({
        type: "error",
        text: "Password baru minimal 6 karakter.",
      });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFeedback({
        type: "error",
        text: "Konfirmasi password baru tidak cocok.",
      });
      return;
    }

    setFeedback(null);
    setLoading(true);

    try {
      const res = await resetPasswordWithOtp({
        username: resolvedUsername,
        otp: otpCode.trim(),
        password: newPassword,
        password_confirmation: confirmNewPassword,
      });

      setUsername(resolvedUsername);
      setPassword("");
      setOtpCode("");
      setNewPassword("");
      setConfirmNewPassword("");
      setOtpDebugHint(null);
      setViewMode("login");
      setFeedback({
        type: "success",
        text:
          res.message ||
          "Password berhasil diperbarui. Silakan login dengan password baru Anda.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Gagal mengubah password.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-green-100/70 px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-emerald-900/5 border border-emerald-100 overflow-hidden">
        {/* Header Hijau-Putih */}
        <div className="bg-gradient-to-r from-emerald-700 to-emerald-600 px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-sm flex items-center justify-center border border-white/25">
              <Hospital className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                RS St. Carolus
              </h1>
              <p className="text-xs text-emerald-100">
                Portal Login Terpadu Admin & Dokter Jaga
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-7">
          {/* Alert / Feedback */}
          {feedback && (
            <div
              className={`mb-5 p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                feedback.type === "success"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : feedback.type === "warning"
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-red-50 border-red-200 text-red-700"
              }`}
            >
              {feedback.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="leading-relaxed">{feedback.text}</span>
            </div>
          )}

          {/* MODE 1: FORM LOGIN ADMIN & DOKTER */}
          {viewMode === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Username / NPK / Email Dokter
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Contoh: admin atau DOK001"
                    disabled={loading}
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 disabled:bg-slate-50"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      setViewMode("forgot-otp");
                    }}
                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    Lupa Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password Anda"
                    disabled={loading}
                    className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 disabled:bg-slate-50"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-700"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-sm font-semibold shadow-sm shadow-emerald-600/20 flex items-center justify-center gap-2 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    <span>{statusLabel}</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>{statusLabel}</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* MODE 2: LUPA PASSWORD (KIRIM OTP KE PONSEL) */}
          {viewMode === "forgot-otp" && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setViewMode("login");
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-700"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali ke Login
              </button>

              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Lupa Password (OTP Ponsel)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Masukkan Username / NPK atau Nomor Ponsel terdaftar untuk
                  menerima kode OTP 6 digit.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Username / NPK
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={forgotIdentifier}
                    onChange={(e) => setForgotIdentifier(e.target.value)}
                    placeholder="Contoh: admin atau DOK001"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nomor Ponsel Terdaftar
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={forgotPhone}
                    onChange={(e) => setForgotPhone(e.target.value)}
                    placeholder="Contoh: 081200000001"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {loading ? "Mengirim Kode OTP..." : "Kirim Kode OTP"}
              </button>
            </form>
          )}

          {/* MODE 3: HALAMAN UBAH PASSWORD SETELAH OTP */}
          {viewMode === "reset-password" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setViewMode("forgot-otp");
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-emerald-700"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kirim Ulang OTP
                </button>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Verifikasi OTP
                </span>
              </div>

              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Ubah Password Baru
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Kode OTP dikirim ke <strong>{maskedPhone}</strong> untuk akun{" "}
                  <strong>{resolvedUsername}</strong>.
                </p>
                {otpDebugHint && (
                  <div className="mt-2 p-2 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    Kode OTP Pengujian Lokal:{" "}
                    <strong className="font-mono">{otpDebugHint}</strong>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kode OTP (6 Digit)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="Masukkan 6 digit OTP"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tracking-widest border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password Baru
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Konfirmasi Password Baru
                </label>
                <input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Ulangi password baru"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {loading ? "Menyimpan Password..." : "Simpan Password Baru"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}