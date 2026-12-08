"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export default function WaterDropletSplash() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // Do not interrupt receipt QR scan view or replay repeatedly within the same browser session
    if (pathname?.startsWith("/receipt")) return;
    try {
      if (window.sessionStorage.getItem("basha_droplet_splash_seen") === "1") {
        return;
      }
      window.sessionStorage.setItem("basha_droplet_splash_seen", "1");
    } catch {}

    setVisible(true);
    const fadeTimer = setTimeout(() => setClosing(true), 1950);
    const hideTimer = setTimeout(() => setVisible(false), 2450);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [pathname]);

  if (!visible) return null;

  const dismissNow = () => {
    setClosing(true);
    setTimeout(() => setVisible(false), 320);
  };

  return (
    <div
      onClick={dismissNow}
      dir="rtl"
      className={`fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#06060b] select-none cursor-pointer transition-opacity duration-500 ${
        closing ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
    >
      {/* Ambient Radial Gold & Crystal Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.16)_0%,rgba(56,189,248,0.06)_32%,transparent_68%)]" />

      {/* Center Stage */}
      <div className="relative flex flex-col items-center justify-center w-80 h-80 sm:w-96 sm:h-96">
        {/* Stage 1: Falling Crystal-Gold Water Droplet */}
        <svg
          viewBox="0 0 80 110"
          className="absolute w-14 h-20 splash-drop-fall"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="bashaDropGrad" x1="25%" y1="10%" x2="80%" y2="95%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="45%" stopColor="#f59e0b" />
              <stop offset="85%" stopColor="#38bdf8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#ffffff" />
            </linearGradient>
          </defs>
          <path
            d="M40 6 C40 6 10 48 10 72 C10 89.6 23.4 104 40 104 C56.6 104 70 89.6 70 72 C70 48 40 6 40 6 Z"
            fill="url(#bashaDropGrad)"
          />
          <ellipse cx="30" cy="64" rx="6" ry="13" fill="rgba(255,255,255,0.65)" transform="rotate(-18 30 64)" />
        </svg>

        {/* Stage 2: Concentric Expanding Liquid Ripples */}
        <div className="absolute w-24 h-24 rounded-full border-2 border-amber-300/80 splash-ripple-1" />
        <div className="absolute w-24 h-24 rounded-full border-2 border-sky-300/65 splash-ripple-2" />
        <div className="absolute w-24 h-24 rounded-full border border-amber-400/50 splash-ripple-3" />

        {/* Stage 2b: Micro Splash Droplets */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <span
            key={deg}
            className="absolute w-2 h-2 rounded-full bg-gradient-to-br from-amber-200 to-sky-300 splash-bead"
            style={{ ["--bead-rot" as string]: `${deg}deg` }}
          />
        ))}

        {/* Stage 3: Emerging Brand Reveal from inside the Droplet */}
        <div className="relative z-10 flex flex-col items-center text-center space-y-3 splash-brand-emerge">
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden border-2 border-amber-400/90 shadow-[0_0_45px_rgba(245,158,11,0.45)] bg-black p-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/dakn-logo.jpg"
              alt="الباشا VIP"
              className="w-full h-full object-cover rounded-2xl"
            />
          </div>

          <div className="space-y-1 px-4">
            <h1 className="text-3xl sm:text-4xl font-black tracking-wide bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-200 bg-clip-text text-transparent drop-shadow-[0_4px_20px_rgba(245,158,11,0.45)]">
              الباشا VIP
            </h1>
            <p className="text-[11px] sm:text-xs font-mono font-bold tracking-[0.22em] text-amber-200/80 uppercase">
              EL BASHA LUXURY COLLECTION
            </p>
            <p className="text-xs text-slate-300 font-bold pt-0.5">
              دقن الباشا • حمام الباشا • كير إن كيف
            </p>
          </div>
        </div>
      </div>

      <span className="absolute bottom-6 text-[11px] text-slate-500 font-bold">
        اضغط في أي مكان للتخطي ✕
      </span>

      <style jsx>{`
        @keyframes dropFall {
          0% {
            transform: translateY(-220px) scale(0.75);
            opacity: 0;
          }
          25% {
            opacity: 1;
          }
          82% {
            transform: translateY(0px) scaleY(1.12) scaleX(0.92);
            opacity: 1;
          }
          100% {
            transform: translateY(8px) scale(0.2);
            opacity: 0;
          }
        }
        @keyframes rippleExpand {
          0% {
            transform: scale(0.15);
            opacity: 0;
          }
          20% {
            opacity: 0.95;
          }
          100% {
            transform: scale(3.4);
            opacity: 0;
          }
        }
        @keyframes beadBurst {
          0% {
            transform: rotate(var(--bead-rot)) translateY(0px) scale(0.2);
            opacity: 0;
          }
          30% {
            opacity: 1;
          }
          100% {
            transform: rotate(var(--bead-rot)) translateY(-108px) scale(0);
            opacity: 0;
          }
        }
        @keyframes brandEmerge {
          0% {
            transform: scale(0.45);
            opacity: 0;
            filter: blur(10px);
          }
          55% {
            transform: scale(1.04);
            opacity: 1;
            filter: blur(0px);
          }
          100% {
            transform: scale(1);
            opacity: 1;
            filter: blur(0px);
          }
        }
        .splash-drop-fall {
          animation: dropFall 0.56s cubic-bezier(0.55, 0.055, 0.675, 0.19) forwards;
        }
        .splash-ripple-1 {
          opacity: 0;
          animation: rippleExpand 1.05s 0.44s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .splash-ripple-2 {
          opacity: 0;
          animation: rippleExpand 1.15s 0.56s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .splash-ripple-3 {
          opacity: 0;
          animation: rippleExpand 1.25s 0.68s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .splash-bead {
          opacity: 0;
          animation: beadBurst 0.72s 0.45s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .splash-brand-emerge {
          opacity: 0;
          animation: brandEmerge 0.85s 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
      `}</style>
    </div>
  );
}
