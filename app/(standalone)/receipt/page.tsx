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
      const raw = ticket?.services ?? ticket?.servicesJson;
      return typeof raw === "string" ? JSON.parse(raw) : raw || [];
    } catch {
      return [];
    }
  })();

  const retailItems: any[] = (() => {
    try {
      const raw = ticket?.retailItems ?? ticket?.retailJson;
      return typeof raw === "string" ? JSON.parse(raw) : raw || [];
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
              <div className="flex justify-between items-center pb-1 border-b border-white/10">
                <span className="text-slate-400">رقم الشيك:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-amber-300">#{ticket.ticketNumber}</span>
                  {ticket.status && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                        ticket.status === "COMPLETED"
                          ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          : ticket.status === "REFUNDED"
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          : ticket.status === "CANCELLED"
                          ? "bg-slate-500/20 text-slate-300 border border-slate-500/40"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      }`}
                    >
                      {ticket.status === "COMPLETED"
                        ? "تم التحصيل ✓"
                        : ticket.status === "REFUNDED"
                        ? "مسترجع ↩"
                        : ticket.status === "CANCELLED"
                        ? "ملغي"
                        : "مفتوح"}
                    </span>
                  )}
                </div>
              </div>
              {ticket.branch?.name && (
                <div className="flex justify-between">
                  <span className="text-slate-400">الفرع:</span>
                  <span className="font-bold text-white">{ticket.branch.name}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">العميل:</span>
                <span className="font-bold text-white">
                  {ticket.customerName || "عميل صالون"}
                  {ticket.customerPhone ? ` (${ticket.customerPhone})` : ""}
                </span>
              </div>
              {ticket.specialist?.name && (
                <div className="flex justify-between">
                  <span className="text-slate-400">المتخصص:</span>
                  <span className="font-bold text-amber-200">
                    {ticket.specialist.name}
                    {ticket.chairNumber ? ` — كرسي #${ticket.chairNumber}` : ""}
                  </span>
                </div>
              )}
              {ticket.cashierName && (
                <div className="flex justify-between">
                  <span className="text-slate-400">الكاشير:</span>
                  <span className="font-bold text-sky-300">{ticket.cashierName}</span>
                </div>
              )}
              {ticket.paymentMethod && (
                <div className="flex justify-between">
                  <span className="text-slate-400">طريقة الدفع:</span>
                  <span className="font-bold text-emerald-300">
                    {ticket.paymentMethod === "CASH"
                      ? "كاش (نقدي)"
                      : ticket.paymentMethod === "CARD" || ticket.paymentMethod === "VISA"
                      ? "فيزا / بطاقة"
                      : ticket.paymentMethod === "INSTAPAY"
                      ? "إنستا باي"
                      : ticket.paymentMethod === "WALLET"
                      ? "محفظة إلكترونية"
                      : ticket.paymentMethod === "PACKAGE"
                      ? "باكدج / رصيد"
                      : ticket.paymentMethod}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">التاريخ والوقت:</span>
                <span className="font-mono text-slate-300">
                  {new Date(ticket.completedAt || ticket.createdAt).toLocaleString("ar-EG", {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-black text-slate-300 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-amber-400" />
                <span>الخدمات والمنتجات:</span>
              </div>
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1.5">
                {services.length === 0 && retailItems.length === 0 && (
                  <div className="text-center text-slate-500 py-2">لا توجد بنود مسجلة</div>
                )}
                {services.map((s, idx) => (
                  <div key={`s-${idx}`} className="flex justify-between border-b border-white/5 pb-1">
                    <span className="font-bold flex items-center gap-1">
                      <Scissors className="w-3 h-3 text-amber-400" /> {s.nameAr || s.name}
                    </span>
                    <span className="font-mono font-black text-amber-300">{s.price} ج</span>
                  </div>
                ))}
                {retailItems.map((r, idx) => (
                  <div key={`r-${idx}`} className="flex justify-between border-b border-white/5 pb-1">
                    <span className="font-bold">{r.nameAr || r.name} × {r.qty || 1}</span>
                    <span className="font-mono font-black text-amber-300">{r.total ?? (Number(r.price || 0) * Number(r.qty || 1))} ج</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1 text-[11px]">
              {Number(ticket.servicesTotal || 0) > 0 && (
                <div className="flex justify-between text-slate-300">
                  <span>إجمالي الخدمات:</span>
                  <span className="font-mono font-bold">{ticket.servicesTotal} ج.م</span>
                </div>
              )}
              {Number(ticket.retailTotal || 0) > 0 && (
                <div className="flex justify-between text-slate-300">
                  <span>إجمالي المنتجات (الريتيل):</span>
                  <span className="font-mono font-bold">{ticket.retailTotal} ج.م</span>
                </div>
              )}
              {Number(ticket.discount || 0) > 0 && (
                <div className="flex justify-between text-rose-300">
                  <span>الخصم:</span>
                  <span className="font-mono font-bold">- {ticket.discount} ج.م</span>
                </div>
              )}
              {Number(ticket.tipAmount || 0) > 0 && (
                <div className="flex justify-between text-amber-300">
                  <span>إكرامية (Tips):</span>
                  <span className="font-mono font-bold">+ {ticket.tipAmount} ج.م</span>
                </div>
              )}
            </div>

            {ticket.status === "REFUNDED" && ticket.refundReason && (
              <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-[11px] text-rose-200">
                <strong>سبب الاسترجاع:</strong> {ticket.refundReason}
                {ticket.refundedBy ? ` (بواسطة: ${ticket.refundedBy})` : ""}
              </div>
            )}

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
