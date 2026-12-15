"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PwaInstallButton from "@/components/PwaInstallButton";
import {
  getDefaultRouteForRole,
  saveStaffSession,
  setKioskModeActive,
} from "@/lib/staff-session";
import {
  Lock,
  User,
  KeyRound,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Scissors,
  Users,
  Crown,
  Banknote,
  Calendar,
  Coffee,
  Search,
  Delete,
  X,
  RefreshCw,
  Zap,
} from "lucide-react";

interface QuickAccountItem {
  userId: string;
  name: string;
  role: string;
  roleLabelAr: string;
  branchId: string | null;
  branchName: string;
  branchCode: string;
  photo: string | null;
  chairNumber: number | null;
  pinLength: number;
}

export default function StaffLoginPage() {
  const router = useRouter();

  // Mode switcher: Quick PIN Icons (phone/desktop/tablet easy login) vs Full Traditional Form
  const [loginMode, setLoginMode] = useState<"QUICK" | "FULL">("QUICK");

  // Full Traditional Form State (Zero Autofill)
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Quick PIN Icons State
  const [accounts, setAccounts] = useState<QuickAccountItem[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [deptFilter, setDeptFilter] = useState<"ALL" | "MGMT" | "DAKN" | "HAMMAM">("ALL");
  const [accountSearch, setAccountSearch] = useState("");

  // Selected Account PIN Modal
  const [selectedAccount, setSelectedAccount] = useState<QuickAccountItem | null>(null);
  const [quickPin, setQuickPin] = useState("");
  const [quickPinError, setQuickPinError] = useState("");
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [mgmtLoginTarget, setMgmtLoginTarget] = useState<"DEFAULT" | "POS">("DEFAULT");

  const loadQuickAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await fetch("/api/auth/quick-login", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setAccounts(data.accounts || []);
      }
    } catch {
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  useEffect(() => {
    loadQuickAccounts();
    // Strictly prevent any browser or cache autofill on mount and after async autofill
    setUsername("");
    setPassword("");
    setPin("");
    const t1 = setTimeout(() => {
      setUsername("");
      setPassword("");
      setPin("");
    }, 150);
    const t2 = setTimeout(() => {
      setUsername("");
      setPassword("");
      setPin("");
    }, 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [loadQuickAccounts]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      const isMgmtOrSales = [
        "general_manager",
        "operations_manager",
        "manager",
        "cashier",
        "sales",
        "booking_dispatcher",
        "coordinator",
        "receptionist",
        "marketing",
        "warehouse_manager",
      ].includes(acc.role);

      if (deptFilter === "MGMT" && !isMgmtOrSales) return false;
      if (deptFilter === "DAKN" && acc.branchCode !== "BR-DAKN-MEN") return false;
      if (deptFilter === "HAMMAM" && acc.branchCode !== "BR-HAMMAM-WOMEN") return false;

      if (accountSearch.trim()) {
        const q = accountSearch.trim().toLowerCase();
        return (
          acc.name.toLowerCase().includes(q) ||
          acc.roleLabelAr.toLowerCase().includes(q) ||
          acc.branchName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [accounts, deptFilter, accountSearch]);

  const submitQuickPin = useCallback(
    async (acc: QuickAccountItem, pinCode: string) => {
      if (!pinCode.trim() || quickSubmitting) return;
      setQuickSubmitting(true);
      setQuickPinError("");
      try {
        const res = await fetch("/api/auth/quick-login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userId: acc.userId,
            pin: pinCode.trim(),
          }),
        });
        const data = await res.json();
        if (data.success && data.user) {
          // Personal device login via /login must not trigger tablet auto-return kiosk mode
          setKioskModeActive(false);
          saveStaffSession(data.user);
          const isMgmtRole =
            data.user.role === "owner" ||
            data.user.role === "general_manager" ||
            data.user.role === "operations_manager";
          if (isMgmtRole && mgmtLoginTarget === "POS") {
            router.push("/pos");
          } else {
            router.push(getDefaultRouteForRole(data.user.role));
          }
        } else {
          setQuickPinError(data.error || "رمز الـ PIN غير صحيح ❌");
          setQuickPin("");
        }
      } catch {
        setQuickPinError("تعذر الاتصال بالخادم");
      } finally {
        setQuickSubmitting(false);
      }
    },
    [quickSubmitting, router, mgmtLoginTarget]
  );

  const handleDigitClick = (digit: string) => {
    if (!selectedAccount || quickSubmitting) return;
    setQuickPinError("");
    const targetLen = selectedAccount.pinLength || 6;
    if (quickPin.length >= targetLen) return;
    const next = quickPin + digit;
    setQuickPin(next);
    if (next.length === targetLen) {
      submitQuickPin(selectedAccount, next);
    }
  };

  const handleBackspace = () => {
    if (quickSubmitting) return;
    setQuickPinError("");
    setQuickPin((prev) => prev.slice(0, -1));
  };

  // Support physical keyboard digits inside the Quick PIN modal
  useEffect(() => {
    if (!selectedAccount) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handleDigitClick(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Escape") {
        setSelectedAccount(null);
        setQuickPin("");
        setQuickPinError("");
      } else if (e.key === "Enter" && quickPin.length >= 4) {
        e.preventDefault();
        submitQuickPin(selectedAccount, quickPin);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAccount, quickPin, quickSubmitting]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("برجاء إدخال اسم المستخدم وكلمة المرور");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim().toLowerCase(),
          password: password.trim(),
          pin: pin.trim(),
        }),
      });

      const data = await res.json();
      if (data.success && data.user) {
        setKioskModeActive(false);
        saveStaffSession(data.user);
        router.push(getDefaultRouteForRole(data.user.role));
      } else {
        setError(data.error || "بيانات الدخول غير صحيحة");
      }
    } catch {
      setError("تعذر الاتصال بالخادم، يرجى المحاولة مرة أخرى");
    } finally {
      setLoading(false);
    }
  };

  const renderRoleBadgeIcon = (role: string) => {
    if (role === "general_manager" || role === "operations_manager" || role === "manager") {
      return <Crown className="w-6 h-6 text-amber-300" />;
    }
    if (role === "cashier") return <Banknote className="w-6 h-6 text-emerald-300" />;
    if (role === "sales" || role === "booking_dispatcher" || role === "coordinator") {
      return <Calendar className="w-6 h-6 text-sky-300" />;
    }
    if (role === "buffet") return <Coffee className="w-6 h-6 text-amber-300" />;
    return <Scissors className="w-6 h-6 text-amber-300" />;
  };

  const getCardAccent = (acc: QuickAccountItem) => {
    if (acc.role === "general_manager" || acc.role === "operations_manager") {
      return "border-amber-500/45 bg-gradient-to-b from-amber-500/15 to-black/60 hover:border-amber-400";
    }
    if (acc.role === "cashier") {
      return "border-emerald-500/40 bg-gradient-to-b from-emerald-500/12 to-black/60 hover:border-emerald-400";
    }
    if (acc.role === "sales" || acc.role === "booking_dispatcher") {
      return "border-sky-500/40 bg-gradient-to-b from-sky-500/12 to-black/60 hover:border-sky-400";
    }
    if (acc.branchCode === "BR-HAMMAM-WOMEN") {
      return "border-rose-500/40 bg-gradient-to-b from-rose-500/12 to-black/60 hover:border-rose-400";
    }
    return "border-white/15 bg-black/50 hover:border-amber-400/70";
  };

  return (
    <div
      className="min-h-screen bg-[#07070b] text-slate-100 flex flex-col items-center justify-center p-4 font-sans selection:bg-amber-500 selection:text-black relative"
      dir="rtl"
    >
      {/* Background Ambient Glows */}
      <div className="fixed w-96 h-96 bg-amber-500/10 blur-[120px] rounded-full pointer-events-none -top-10 -right-10" />
      <div className="fixed w-96 h-96 bg-rose-500/10 blur-[120px] rounded-full pointer-events-none -bottom-10 -left-10" />

      <div
        className={`relative w-full transition-all duration-300 bg-[#12121a]/95 border-2 border-amber-500/30 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-5 ${
          loginMode === "QUICK" ? "max-w-4xl" : "max-w-md"
        }`}
      >
        {/* Triple Logos and Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="flex items-center justify-center gap-3">
            <div
              className="w-16 h-14 sm:w-20 sm:h-16 rounded-2xl overflow-hidden border-2 border-amber-400/80 bg-[#181715] shadow-xl shadow-amber-500/25 p-1 hover:scale-105 transition"
              title="صالون دقن الباشا (رجالي VIP)"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/dakn-login-logo.jpg"
                alt="دقن الباشا"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div
              className="w-16 h-14 sm:w-20 sm:h-16 rounded-2xl overflow-hidden border-2 border-rose-400/80 bg-[#181715] shadow-xl shadow-rose-500/25 p-1 hover:scale-105 transition"
              title="حمام الباشا (حريمي وسبا)"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/hammam-login-logo.jpg"
                alt="حمام الباشا"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>
            <div
              className="w-16 h-14 sm:w-20 sm:h-16 rounded-2xl overflow-hidden border-2 border-teal-400/80 bg-[#181715] shadow-xl shadow-teal-500/25 p-0.5 hover:scale-105 transition"
              title="مركز كير إن كيف (Care in Cave)"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/careincave-login-logo.jpg"
                alt="كير إن كيف Care in Cave"
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
          </div>

          <div>
            <h1 className="text-lg sm:text-2xl font-black text-white">
              بوابة طاقم العمل والإدارة VIP
            </h1>
            <p className="text-xs text-amber-300 font-bold mt-0.5">
              دقن الباشا • حمام الباشا • كير إن كيف (Care in Cave)
            </p>
          </div>
        </div>

        {/* Mode Toggle: Quick PIN Icons vs Full Login */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-black/60 border border-white/10 max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => {
              setLoginMode("QUICK");
              setError("");
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              loginMode === "QUICK"
                ? "bg-amber-500 text-slate-950 shadow-lg"
                : "text-slate-300 hover:bg-white/5"
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>دخول سريع بالأيقونة والـ PIN</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLoginMode("FULL");
              setSelectedAccount(null);
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer ${
              loginMode === "FULL"
                ? "bg-amber-500 text-slate-950 shadow-lg"
                : "text-slate-300 hover:bg-white/5"
            }`}
          >
            <Lock className="w-4 h-4 shrink-0" />
            <span>دخول باليوزر والباسوورد</span>
          </button>
        </div>

        {/* ============================================================
            MODE 1: QUICK PIN ACCOUNT ICONS (PHONE / DESKTOP / TABLET)
           ============================================================ */}
        {loginMode === "QUICK" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "ALL", label: "الكل" },
                  { id: "MGMT", label: "👑 الإدارة والكاشير والسيلز" },
                  { id: "DAKN", label: "💈 دقن الباشا" },
                  { id: "HAMMAM", label: "🧖‍♀️ حمام الباشا" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDeptFilter(f.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                      deptFilter === f.id
                        ? "bg-amber-500/25 border-amber-400 text-amber-200"
                        : "bg-black/40 border-white/10 text-slate-400 hover:text-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                <div className="relative flex-1 sm:w-52">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                  <input
                    type="text"
                    name="basha_quick_search_x"
                    autoComplete="off"
                    value={accountSearch}
                    onChange={(e) => setAccountSearch(e.target.value)}
                    placeholder="ابحث باسمك..."
                    className="w-full bg-black/60 border border-white/15 rounded-xl pr-8 pl-3 py-1.5 text-xs text-white outline-none focus:border-amber-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadQuickAccounts}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
                  title="تحديث الحسابات"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAccounts ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {loadingAccounts ? (
              <div className="py-12 text-center text-xs text-slate-400">
                جاري تحميل أيقونات الطاقم والإدارة...
              </div>
            ) : filteredAccounts.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                لا توجد حسابات مطابقة للبحث
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[52vh] overflow-y-auto pr-1">
                {filteredAccounts.map((acc) => (
                  <button
                    key={acc.userId}
                    type="button"
                    onClick={() => {
                      setSelectedAccount(acc);
                      setQuickPin("");
                      setQuickPinError("");
                    }}
                    className={`p-3.5 rounded-2xl border-2 text-center transition flex flex-col items-center gap-2 cursor-pointer shadow-md hover:-translate-y-0.5 ${getCardAccent(
                      acc
                    )}`}
                  >
                    <div className="w-14 h-14 rounded-2xl bg-black/60 border border-white/15 overflow-hidden flex items-center justify-center shrink-0">
                      {acc.photo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={acc.photo}
                          alt={acc.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        renderRoleBadgeIcon(acc.role)
                      )}
                    </div>
                    <div className="w-full">
                      <div className="text-xs font-black text-white leading-snug line-clamp-2">
                        {acc.name}
                      </div>
                      <div className="text-[10px] font-bold text-amber-300 mt-1">
                        {acc.roleLabelAr}
                        {acc.chairNumber ? ` • كرسي ${acc.chairNumber}` : ""}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate mt-0.5">
                        {acc.branchName}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            MODE 2: TRADITIONAL FULL CREDENTIALS FORM (ANTI-AUTOFILL)
           ============================================================ */}
        {loginMode === "FULL" && (
          <div className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-amber-400" />
                  <span>اسم المستخدم (كلمة واحدة):</span>
                </label>
                <input
                  type="text"
                  name="basha_staff_usr_x"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="اسم المستخدم الخاص بك"
                  className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>كلمة المرور:</span>
                </label>
                <input
                  type="text"
                  name="basha_staff_pwd_x"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="•••••••••"
                  style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-xs text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-amber-400" />
                  <span>رمز الـ PIN السري:</span>
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  name="basha_staff_pin_x"
                  autoComplete="off"
                  data-lpignore="true"
                  data-form-type="other"
                  readOnly
                  onFocus={(e) => e.target.removeAttribute("readonly")}
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="••••••"
                  style={{ WebkitTextSecurity: "disc" } as React.CSSProperties}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-center text-xs text-amber-400 font-mono font-black focus:outline-none focus:border-amber-400 tracking-widest"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? "جارٍ التحقق..." : "تسجيل الدخول للمنظومة 🔒"}</span>
              </button>
            </form>
          </div>
        )}

        {/* Shared Branch Tablet Kiosk Shortcut */}
        <div className="max-w-md mx-auto space-y-2 pt-1">
          <Link
            href="/kiosk"
            className="w-full py-3 px-4 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 font-black text-xs transition flex items-center justify-center gap-2 text-center"
          >
            <Users className="w-4 h-4 shrink-0" />
            <span>📱 شاشة التابلت المشترك للفرع (/kiosk)</span>
          </Link>

          <div className="pt-1 flex justify-center">
            <PwaInstallButton variant="compact" />
          </div>

          <div className="text-center pt-1">
            <Link
              href="/"
              className="text-xs text-slate-400 hover:text-amber-400 transition inline-flex items-center gap-1 font-bold"
            >
              <span>العودة لصفحة الحجز الرئيسية</span>
              <ArrowRight className="w-3.5 h-3.5 rotate-180" />
            </Link>
          </div>
        </div>

        {/* Footer Orca Tech Signature */}
        <div className="pt-3 border-t border-white/10 text-center text-[10px] text-amber-400/80 font-bold">
          تطوير شركة أوركا للحلول البرمجية (Orca Tech) 🐬 • 01018671000
        </div>
      </div>

      {/* ============================================================
          TOUCH + KEYBOARD PIN MODAL FOR SELECTED ACCOUNT ICON
         ============================================================ */}
      {selectedAccount && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            if (!quickSubmitting) {
              setSelectedAccount(null);
              setQuickPin("");
              setQuickPinError("");
            }
          }}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#13131d] border-2 border-amber-500/45 p-6 space-y-4 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                setSelectedAccount(null);
                setQuickPin("");
                setQuickPinError("");
              }}
              className="absolute top-4 left-4 p-1.5 rounded-xl bg-white/10 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-16 h-16 rounded-2xl bg-black/60 border border-amber-500/40 overflow-hidden flex items-center justify-center">
                {selectedAccount.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedAccount.photo}
                    alt={selectedAccount.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  renderRoleBadgeIcon(selectedAccount.role)
                )}
              </div>
              <div>
                <h3 className="text-base font-black text-white">{selectedAccount.name}</h3>
                <p className="text-[11px] text-amber-300 font-bold">
                  {selectedAccount.roleLabelAr} • {selectedAccount.branchName}
                </p>
              </div>
            </div>

            {(selectedAccount.role === "general_manager" ||
              selectedAccount.role === "operations_manager" ||
              selectedAccount.role === "owner") && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/60 border border-white/10 text-[11px]">
                <button
                  type="button"
                  onClick={() => setMgmtLoginTarget("DEFAULT")}
                  className={`py-1.5 px-2 rounded-lg font-black transition cursor-pointer ${
                    mgmtLoginTarget === "DEFAULT"
                      ? "bg-amber-500 text-slate-950"
                      : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  📊 لوحة الإدارة
                </button>
                <button
                  type="button"
                  onClick={() => setMgmtLoginTarget("POS")}
                  className={`py-1.5 px-2 rounded-lg font-black transition cursor-pointer ${
                    mgmtLoginTarget === "POS"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:bg-white/5"
                  }`}
                >
                  💰 كاشير الفروع POS
                </button>
              </div>
            )}

            {quickPinError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold text-center">
                {quickPinError}
              </div>
            )}

            {/* 6-Dot PIN Progress */}
            <div className="flex items-center justify-center gap-2.5 py-2" dir="ltr">
              {Array.from({ length: selectedAccount.pinLength || 6 }).map((_, idx) => {
                const filled = idx < quickPin.length;
                return (
                  <div
                    key={idx}
                    className={`w-4 h-4 rounded-full border-2 transition ${
                      filled
                        ? "bg-amber-400 border-amber-300 scale-110 shadow-md shadow-amber-500/40"
                        : "bg-black/60 border-white/25"
                    }`}
                  />
                );
              })}
            </div>

            {/* Numeric Touch Pad (Works seamlessly on phone/tablet OR type on keyboard) */}
            <div className="grid grid-cols-3 gap-2.5" dir="ltr">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={quickSubmitting}
                  onClick={() => handleDigitClick(d)}
                  className="py-3.5 rounded-2xl bg-black/60 hover:bg-amber-500/20 border border-white/15 hover:border-amber-400/50 text-lg font-mono font-black text-white transition active:scale-95 cursor-pointer"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                disabled={quickSubmitting}
                onClick={() => {
                  setQuickPin("");
                  setQuickPinError("");
                }}
                className="py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-black text-slate-300 cursor-pointer"
              >
                مسح
              </button>
              <button
                type="button"
                disabled={quickSubmitting}
                onClick={() => handleDigitClick("0")}
                className="py-3.5 rounded-2xl bg-black/60 hover:bg-amber-500/20 border border-white/15 hover:border-amber-400/50 text-lg font-mono font-black text-white transition active:scale-95 cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                disabled={quickSubmitting}
                onClick={handleBackspace}
                className="py-3.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 flex items-center justify-center cursor-pointer"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center text-[10px] text-slate-400">
              أدخل رمز الـ PIN المكون من {selectedAccount.pinLength || 6} أرقام ليتم فتح حسابك تلقائياً
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
