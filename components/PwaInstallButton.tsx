"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { getPublicAppOrigin } from "@/lib/public-url";
import {
  Download,
  Monitor,
  CheckCircle,
  Sparkles,
  X,
  Smartphone,
  Tablet,
  Info,
  Apple,
  QrCode,
  Share2,
  PlusSquare,
  Printer,
  Copy,
  Check,
} from "lucide-react";

declare global {
  interface Window {
    __bashaDeferredPrompt?: any;
  }
}

interface PwaInstallButtonProps {
  className?: string;
  variant?: "button" | "banner" | "compact";
  showPlatformLabel?: boolean;
}

export default function PwaInstallButton({
  className = "",
  variant = "button",
}: PwaInstallButtonProps) {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [showHelpModal, setShowHelpModal] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<"MOBILE" | "WINDOWS">("MOBILE");
  const [installSuccess, setInstallSuccess] = useState<boolean>(false);
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [isAppleDevice, setIsAppleDevice] = useState<boolean>(false);
  const [isAndroidDevice, setIsAndroidDevice] = useState<boolean>(false);
  const [mounted, setMounted] = useState<boolean>(false);
  const [promptFeedback, setPromptFeedback] = useState<string>("");
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [installingNow, setInstallingNow] = useState<boolean>(false);
  const [currentOrigin, setCurrentOrigin] = useState<string>("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    setMounted(true);
    const origin = getPublicAppOrigin();
    setCurrentOrigin(origin);

    const targetUrl = `${origin}/?source=basha_app_install`;
    QRCode.toDataURL(targetUrl, {
      width: 280,
      margin: 1,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    })
      .then((url) => setQrCodeUrl(url))
      .catch((e) => console.error("Error generating mobile QR:", e));

    // Check if already running in standalone installed mode
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true ||
      document.referrer.includes("android-app://");

    if (isStandalone) {
      setIsInstalled(true);
    }

    // Platform detection (includes iPadOS desktop UA & Android Tablets)
    const ua = window.navigator.userAgent.toLowerCase();
    const apple =
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /android/.test(ua);
    setIsAppleDevice(apple);
    setIsAndroidDevice(android);

    if (apple || android) {
      setActiveTab("MOBILE");
    } else if (ua.includes("win")) {
      setActiveTab("WINDOWS");
    }

    if (window.__bashaDeferredPrompt) {
      setDeferredPrompt(window.__bashaDeferredPrompt);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      window.__bashaDeferredPrompt = e;
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallSuccess(true);
      setShowHelpModal(false);
      window.__bashaDeferredPrompt = null;
      setDeferredPrompt(null);
      setTimeout(() => setInstallSuccess(false), 5000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleMobileInstall = async () => {
    const promptObj = deferredPrompt || (typeof window !== "undefined" ? window.__bashaDeferredPrompt : null);
    setActiveTab("MOBILE");
    setShowHelpModal(true);

    if (promptObj) {
      try {
        setInstallingNow(true);
        setPromptFeedback("جاري استدعاء نافذة التثبيت التلقائي على الجهاز...");
        await Promise.resolve(promptObj.prompt());
        const choicePromise = Promise.resolve(promptObj.userChoice);
        const timeoutPromise = new Promise<{ outcome: string }>((resolve) =>
          setTimeout(() => resolve({ outcome: "timeout" }), 1800)
        );
        const result: any = await Promise.race([choicePromise, timeoutPromise]);
        if (result?.outcome === "accepted") {
          setIsInstalled(true);
          setInstallSuccess(true);
          setShowHelpModal(false);
          setPromptFeedback("");
          window.__bashaDeferredPrompt = null;
          setDeferredPrompt(null);
        } else {
          setPromptFeedback(
            "هذا التابلت / المتصفح لم يعرض التثبيت التلقائي — اضغط \"فتح في Google Chrome\" بالأسفل أو اختر من قائمة (⋮) ⬅ \"إضافة إلى الشاشة الرئيسية\" وستنزل الأيقونة فوراً."
          );
          window.__bashaDeferredPrompt = null;
          setDeferredPrompt(null);
        }
      } catch (err) {
        console.error("Install prompt error:", err);
        setPromptFeedback(
          "متصفح الجهاز يمنع التثبيت التلقائي هنا — استخدم زر \"فتح في Google Chrome\" أو قائمة (⋮) ⬅ إضافة للشاشة الرئيسية."
        );
        window.__bashaDeferredPrompt = null;
        setDeferredPrompt(null);
      } finally {
        setInstallingNow(false);
      }
    } else {
      setPromptFeedback(
        "للتثبيت على تابلت أندرويد: اضغط قائمة المتصفح (⋮) بالأعلى ثم اختر \"إضافة إلى الشاشة الرئيسية\" أو \"تثبيت التطبيق\"."
      );
    }
  };

  const copyInstallLink = () => {
    if (typeof window === "undefined") return;
    const url = window.location.origin;
    try {
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).catch(() => {});
      } else {
        const ta = document.createElement("textarea");
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {}
  };

  const openModal = (tab: "MOBILE" | "WINDOWS" = "MOBILE") => {
    setPromptFeedback("");
    setActiveTab(tab);
    setShowHelpModal(true);
  };

  // Hide install button if already inside standalone PWA
  if (isInstalled && !installSuccess) {
    return null;
  }

  return (
    <>
      {variant === "compact" ? (
        <div className={`relative z-50 flex items-center gap-1.5 flex-wrap pointer-events-auto ${className}`}>
          <button
            type="button"
            onClick={() => openModal("MOBILE")}
            className="touch-manipulation px-2 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-black text-[10px] sm:text-xs flex items-center gap-1 sm:gap-1.5 shadow-md shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            title="تثبيت التطبيق على التابلت والموبايل (أندرويد، آيباد، وآيفون)"
          >
            <Smartphone size={13} className="shrink-0" />
            <span className="sm:hidden">تثبيت التطبيق</span>
            <span className="hidden sm:inline">📲 تثبيت للتابلت / الموبايل</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("WINDOWS")}
            className="hidden md:flex px-2.5 sm:px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black text-[11px] sm:text-xs items-center gap-1.5 shadow-md shadow-amber-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            title="تثبيت برنامج الكاشير للويندوز + تفعيل الطباعة الصامتة المباشرة"
          >
            <Monitor size={14} />
            <span>💻 للويندوز</span>
          </button>
        </div>
      ) : variant === "banner" ? (
        <div
          className={`p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-[#181510] via-[#12121a] to-[#181510] border border-amber-500/40 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4 ${className}`}
        >
          <div className="flex items-center gap-3.5 text-right w-full md:w-auto">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-600/30 border border-amber-500/50 text-amber-400 flex items-center justify-center shrink-0 shadow-inner">
              <Tablet size={24} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h4 className="text-sm sm:text-base font-black text-white">
                  تطبيق صالون دقن الباشا وحمام الباشا (تابلت • آيفون • كمبيوتر)
                </h4>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2.5 py-0.5 rounded-full border border-emerald-500/40 font-bold">
                  أندرويد • آيباد • آيفون • ويندوز
                </span>
              </div>
              <p className="text-xs text-white/60 mt-1">
                ثبّت المنظومة كـ تطبيق مستقل على شاشة التابلت أو الموبايل أو الكمبيوتر بضغطة زر!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full md:w-auto justify-end flex-wrap sm:flex-nowrap">
            <button
              type="button"
              onClick={() => openModal("MOBILE")}
              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Smartphone size={16} />
              <span>📱 تثبيت على التابلت / الموبايل</span>
            </button>

            <button
              type="button"
              onClick={() => openModal("WINDOWS")}
              className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Monitor size={16} />
              <span>💻 برنامج الويندوز (طباعة صامتة)</span>
            </button>
          </div>
        </div>
      ) : (
        <div className={`flex items-center gap-2 flex-wrap ${className}`}>
          <button
            type="button"
            onClick={() => openModal("MOBILE")}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:brightness-110 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <Smartphone size={15} />
            <span>📲 تطبيق التابلت والموبايل</span>
          </button>
          <button
            type="button"
            onClick={() => openModal("WINDOWS")}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:brightness-110 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <Monitor size={15} />
            <span>💻 برنامج الويندوز</span>
          </button>
        </div>
      )}

      {/* Success Toast & Multi-Platform Install Modal rendered via Portal to avoid stacking-context clipping */}
      {mounted &&
        installSuccess &&
        createPortal(
          <div className="fixed bottom-5 right-5 z-[99999] p-4 rounded-2xl bg-emerald-950/95 border border-emerald-500 text-white flex items-center gap-3 shadow-2xl" dir="rtl">
            <CheckCircle className="text-emerald-400" size={20} />
            <div>
              <div className="text-xs font-black text-white">تم تثبيت التطبيق بنجاح! 🎉</div>
              <div className="text-[10px] text-white/70">
                أصبحت أيقونة التطبيق متوفرة الآن على شاشتك الرئيسية.
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Multi-Platform Install Modal (Tablet, Android, iPhone/iPad, Windows) */}
      {mounted &&
        showHelpModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
            dir="rtl"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowHelpModal(false);
            }}
          >
            <div className="bg-[#12121a] border-2 border-amber-500/50 rounded-3xl w-full max-w-lg p-4 sm:p-6 shadow-2xl text-white relative space-y-4 text-right max-h-[90dvh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-400">
                  <Smartphone size={22} />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    تثبيت تطبيق الباشا على التابلت والموبايل والكمبيوتر
                  </h3>
                  <p className="text-[11px] text-white/50">يدعم تابلت أندرويد • آيباد • آيفون • ويندوز</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/15 text-white/70 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Platform Tabs (Neutral selector style so users don't confuse tabs with the install button) */}
            <div className="grid grid-cols-2 gap-2 bg-black/50 p-1.5 rounded-2xl border border-white/10">
              <button
                type="button"
                onClick={() => setActiveTab("MOBILE")}
                className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "MOBILE"
                    ? "bg-white/15 text-amber-300 border border-amber-400/50 shadow-md"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <Tablet size={16} />
                <span>📱 التابلت والموبايل</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("WINDOWS")}
                className={`py-2 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === "WINDOWS"
                    ? "bg-white/15 text-amber-300 border border-amber-400/50 shadow-md"
                    : "text-white/60 hover:text-white"
                }`}
              >
                <Monitor size={16} />
                <span>💻 ويندوز (كاشير)</span>
              </button>
            </div>

            {/* Tab 1: TABLET / MOBILE / iPHONE / iPAD */}
            {activeTab === "MOBILE" && (
              <div className="space-y-3.5 text-xs text-white/80">
                {/* 1. Android Tablet & Phone Direct APK + PWA Install */}
                <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 space-y-2.5">
                  <div className="font-black text-emerald-400 flex items-center gap-2">
                    <Tablet size={16} />
                    <span>تثبيت تطبيق الأندرويد والتابلت (CCIT / Samsung / Lenovo):</span>
                  </div>

                  {/* Primary Real APK Install Button — Works on ALL Android Tablets even without Play Store/Chrome WebAPK */}
                  <a
                    href="https://github.com/orcaerpeg-netizen/dakn-elbasha/releases/latest/download/albasha-vip.apk"
                    download="AlBasha-VIP.apk"
                    className="touch-manipulation w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/25 active:scale-95 transition-all cursor-pointer"
                  >
                    <Download size={18} />
                    <span>⬇️ تحميل وتثبيت تطبيق التابلت والموبايل (APK) 📱</span>
                  </a>

                  <p className="text-[11px] text-emerald-200/90 font-bold leading-relaxed text-center">
                    بعد انتهاء التنزيل افتح الملف واضغط <strong className="text-white">&quot;تثبيت / Install&quot;</strong> (وإذا طلب السماح من المتصفح فعّل &quot;السماح من هذا المصدر&quot;).
                  </p>

                  {promptFeedback && (
                    <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-[11px] font-bold">
                      {promptFeedback}
                    </div>
                  )}

                  {deferredPrompt ? (
                    <button
                      type="button"
                      disabled={installingNow}
                      onClick={handleMobileInstall}
                      className="touch-manipulation w-full py-2.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 font-black text-xs flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer disabled:opacity-70"
                    >
                      <Sparkles size={15} />
                      <span>{installingNow ? "جاري التثبيت..." : "أو التثبيت السريع عبر Chrome مباشرة ⚡"}</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={copyInstallLink}
                    className="touch-manipulation w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 font-bold text-[11px] flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    {copiedUrl ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} className="text-emerald-400" />}
                    <span>{copiedUrl ? "تم نسخ رابط التطبيق ✅" : "نسخ رابط المنظومة للمتصفح"}</span>
                  </button>
                </div>

                {/* 2. iPhone & iPad Safari Visual Guide */}
                <div
                  className={`p-3.5 rounded-2xl border space-y-2 ${
                    isAppleDevice
                      ? "bg-amber-500/15 border-amber-400/60"
                      : "bg-white/5 border-white/10"
                  }`}
                >
                  <div className="font-black text-amber-300 flex items-center gap-2">
                    <Apple size={16} />
                    <span>لأجهزة الآيفون والآيباد (Apple iPhone &amp; iPad):</span>
                  </div>
                  <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-white/80 pr-1 leading-relaxed">
                    <li>
                      تأكد من فتح الموقع داخل متصفح <strong>Safari الرسمي</strong> (لا يظهر زر التثبيت من داخل Chrome على iOS).
                    </li>
                    <li className="flex flex-wrap items-center gap-1">
                      <span>اضغط على أيقونة</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 text-amber-300 font-bold">
                        <Share2 size={12} /> المشاركة (Share)
                      </span>
                      <span>في شريط سفاري (بالأسفل في الآيفون أو بالأعلى في الآيباد).</span>
                    </li>
                    <li className="flex flex-wrap items-center gap-1">
                      <span>اختر</span>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                        <PlusSquare size={12} /> إضافة إلى الشاشة الرئيسية (Add to Home Screen)
                      </span>
                    </li>
                    <li>
                      اضغط <strong>إضافة (Add)</strong> — سيظهر التطبيق بأيقونة الباشا كـ App مستقل!
                    </li>
                  </ol>
                </div>

                {/* 3. QR Code for instant scan from tablet/phone camera */}
                <div className="p-3.5 rounded-2xl bg-black/60 border border-white/10 text-center flex flex-col items-center justify-center space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[10px] text-emerald-300 font-bold">
                    <QrCode size={12} />
                    <span>امسح الكود بكاميرا التابلت أو الآيفون لفتحه وتثبيته مباشرة:</span>
                  </div>
                  <div className="p-2 bg-white rounded-2xl shadow-xl border-2 border-emerald-400 inline-block">
                    {qrCodeUrl ? (
                      <img src={qrCodeUrl} alt="Install QR" className="w-36 h-36 object-contain rounded-lg" />
                    ) : (
                      <div className="w-36 h-36 flex items-center justify-center text-black font-bold">
                        جاري التجهيز...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: WINDOWS DESKTOP + SILENT KIOSK PRINTING */}
            {activeTab === "WINDOWS" && (
              <div className="space-y-3.5 text-xs text-white/80">
                <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/15 via-black/40 to-black/60 border border-amber-500/30 space-y-2.5">
                  <div className="font-black text-amber-300 text-xs flex items-center gap-2">
                    <Printer size={16} />
                    <span>تثبيت تطبيق الكاشير + تفعيل الطباعة المباشرة بدون نافذة تأكيد:</span>
                  </div>
                  <p className="text-[11px] text-white/75 leading-relaxed">
                    ملف التثبيت ينشئ اختصارات مستقلة على سطح المكتب مع تفعيل خيار{" "}
                    <code className="px-1.5 py-0.5 rounded bg-black/60 text-amber-300 font-mono text-[10px]">
                      --kiosk-printing
                    </code>{" "}
                    للطباعة الفورية الصامتة على طابعة Xprinter XP-80 بدون ظهور نافذة Print في كل فاتورة!
                  </p>
                  <a
                    href="/api/desktop-installer"
                    download="Install-DaknElBasha-DirectPrint.bat"
                    className="w-full py-3 px-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:brightness-110 text-black font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-95 transition-all text-center cursor-pointer"
                  >
                    <Download size={16} />
                    <span>تحميل أداة التثبيت والطباعة الصامتة (.bat) 💻</span>
                  </a>
                </div>

                <div className="p-3 rounded-2xl bg-black/50 border border-white/10 space-y-1 text-[11px] text-white/70">
                  <div className="font-bold text-amber-300 flex items-center gap-1.5">
                    <Info size={14} />
                    <span>أو التثبيت العادي من متصفح Chrome / Edge:</span>
                  </div>
                  <p>
                    اضغط على أيقونة التثبيت الصغيرة في نهاية شريط العنوان بالأعلى ثم اختر{" "}
                    <strong>&quot;تثبيت (Install)&quot;</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowHelpModal(false)}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition-all cursor-pointer"
            >
              إغلاق النافذة
            </button>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
