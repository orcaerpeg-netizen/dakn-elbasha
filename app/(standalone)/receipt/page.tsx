"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Calendar, CheckCircle2, Receipt, Scissors, Sparkles } from "lucide-react";

function ReceiptViewerContent() {
  const searchParams = useSearchParams();
  const ticketNum = searchParams.get("ticket") || "";
  const fallbackAmount = searchParams.get("amount") || "";
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!ticketNum) {
      setLoading(false);
      return;
    }
    fetch(`/api/tickets?ticketNumber=${encodeURIComponent(ticketNum)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d?.success && d.ticket) {
          setTicket(d.ticket);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [ticketNum]);

  const services: any[] = (() => {
    try {
      return typeof ticket?.services === "string"
        ? JSON.parse(ticket.services)
        : ticket?.services || [];
    } catch {
      return [];
    }
  })();

  const retailItems: any[] = (() => {
    try {
      return typeof ticket?.retailItems === "string"
        ? JSON.parse(ticket.retailItems)
        : ticket?.retailItems || [];
    } catch {
      return [];
    }
  })();

  const isHammam = (ticket?.branch?.name || "").includes("حمام");

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 font-sans ${
        isHammam ? "bg-[#0d050c] text-white" : "bg-[#0a0a0e] text-white"
      }`}
      dir="rtl"
    >
      <div
        className={`w-full max-w-md rounded-3xl border-2 p-6 shadow-2xl space-y-5 ${
          isHammam
            ? "bg-[#160814] border-rose-500/40"
            : "bg-[#13131b] border-amber-500/40"
        }`}
      >
        <div className="text-center space-y-2 border-b border-white/10 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-black text-amber-400">
            فاتورة إلكترونية معتمدة 👑
          </h1>
          <p className="text-xs text-slate-400">
            مجموعة صالونات وسبا الباشا VIP
          </p>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400 font-bold">
            جاري التحقق من بيانات الإيصال...
          </div>
        ) : ticket ? (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10 space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-400">رقم الشيك:</span>
                <span className="font-mono font-black text-amber-300">#{ticket.ticketNumber}</span>
              </div>
              {ticket.branch?.name && (
                <div className="flex justify-between">
                  <span className="text-slate-400">الفرع:</span>
                  <span className="font-bold text-white">{ticket.branch.name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">العميل:</span>
                <span className="font-bold text-white">{ticket.customerName}</span>
              </div>
              {ticket.specialist?.name && (
                <div className="flex justify-between">
                  <span className="text-slate-400">المتخصص:</span>
                  <span className="font-bold text-amber-200">{ticket.specialist.name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">التاريخ:</span>
                <span className="font-mono text-slate-300">
                  {new Date(ticket.createdAt).toLocaleDateString("ar-EG")}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-black text-slate-300 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-amber-400" />
                <span>الخدمات والمنتجات:</span>
              </div>
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1.5">
                {services.map((s, idx) => (
                  <div key={`s-${idx}`} className="flex justify-between border-b border-white/5 pb-1">
                    <span className="font-bold flex items-center gap-1">
                      <Scissors className="w-3 h-3 text-amber-400" /> {s.nameAr}
                    </span>
                    <span className="font-mono font-black text-amber-300">{s.price} ج</span>
                  </div>
                ))}
                {retailItems.map((r, idx) => (
                  <div key={`r-${idx}`} className="flex justify-between border-b border-white/5 pb-1">
                    <span className="font-bold">{r.nameAr} × {r.qty}</span>
                    <span className="font-mono font-black text-amber-300">{r.total} ج</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-between">
              <span className="font-black text-emerald-200">الإجمالي المدفوع:</span>
              <span className="font-mono font-black text-xl text-emerald-300">
                {ticket.finalAmount} ج.م
              </span>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-black/40 border border-white/10 text-center space-y-2 text-xs">
            <p className="font-bold text-slate-200">
              {ticketNum
                ? `إيصال رقم #${ticketNum}${fallbackAmount ? ` بقيمة ${fallbackAmount} ج.م` : ""}`
                : "أهلاً بك في منظومة الباشا VIP"}
            </p>
            <p className="text-[11px] text-slate-400">
              يمكنك حجز موعدك القادم مباشرة عبر البوابة الإلكترونية.
            </p>
          </div>
        )}

        <Link
          href="/"
          className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-lg transition"
        >
          <Calendar className="w-4 h-4" />
          <span>احجز موعدك القادم أونلاين</span>
          <Sparkles className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

export default function ReceiptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0a0a0e] text-white flex items-center justify-center text-xs">
          جاري التحميل...
        </div>
      }
    >
      <ReceiptViewerContent />
    </Suspense>
  );
}
