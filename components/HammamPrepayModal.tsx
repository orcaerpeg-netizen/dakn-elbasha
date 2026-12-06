"use client";

import React, { useMemo, useState } from "react";
import { Calendar, CheckCircle2, CreditCard, Sparkles, X } from "lucide-react";
import {
  classifyHammamService,
  HammamDeptOrder,
} from "@/lib/hammam-slips";

interface HammamPrepayModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
  specialists: any[];
  services: any[];
  bookings: any[];
  onTicketCreated: (ticket: any) => void;
  onError: (msg: string) => void;
}

function parseBookingServices(raw: any): any[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function HammamPrepayModal({
  isOpen,
  onClose,
  branchId,
  specialists,
  services,
  bookings,
  onTicketCreated,
  onError,
}: HammamPrepayModalProps) {
  const [mode, setMode] = useState<"BOOKINGS" | "WALKIN">("BOOKINGS");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [specialistId, setSpecialistId] = useState("");
  const [selectedServices, setSelectedServices] = useState<any[]>([]);
  const [deptOrder, setDeptOrder] = useState<"AUTO" | HammamDeptOrder>("AUTO");
  const [submitting, setSubmitting] = useState(false);

  const unpaidBookings = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return bookings.filter(
      (b) =>
        (!branchId || branchId === "ALL" || b.branchId === branchId) &&
        (b.status === "PENDING" || b.status === "CONFIRMED") &&
        b.bookingDate >= today &&
        !(b.notes || "").includes("تم الدفع المسبق بشيك")
    );
  }, [bookings, branchId]);

  if (!isOpen) return null;

  const toggleService = (srv: any) => {
    setSelectedServices((prev) =>
      prev.some((x) => x.id === srv.id)
        ? prev.filter((x) => x.id !== srv.id)
        : [
            ...prev,
            {
              id: srv.id,
              nameAr: srv.nameAr,
              price: Number(srv.price || 0),
              category: srv.category || null,
            },
          ]
    );
  };

  const resolveOrderTag = (items: any[]): HammamDeptOrder => {
    if (deptOrder !== "AUTO") return deptOrder;
    if (items.length > 0 && classifyHammamService(items[0], services) === "BEAUTY") {
      return "BEAUTY_FIRST";
    }
    return "HAMMAM_FIRST";
  };

  const createPrepaidCheck = async (params: {
    name: string;
    phone?: string;
    custId?: string;
    specId?: string;
    bookingId?: string;
    items: any[];
  }) => {
    try {
      setSubmitting(true);
      const orderTag = resolveOrderTag(params.items);
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          specialistId: params.specId || null,
          customerId: params.custId || null,
          customerName: params.name,
          customerPhone: params.phone || null,
          bookingId: params.bookingId || null,
          initialServices: params.items,
          isPrepaid: true,
          notes: `[DEPT_ORDER:${orderTag}]`,
        }),
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        onTicketCreated(data.ticket);
        setCustomerName("");
        setCustomerPhone("");
        setSpecialistId("");
        setSelectedServices([]);
        setDeptOrder("AUTO");
        onClose();
      } else {
        onError(data.error || "تعذر تجهيز شيك الدفع المسبق");
      }
    } catch {
      onError("تعذر الاتصال بالخادم");
    } finally {
      setSubmitting(false);
    }
  };

  const walkinTotal = selectedServices.reduce((s, x) => s + Number(x.price || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-2xl my-auto bg-[#12121a] border-2 border-rose-500/45 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
          <div>
            <h3 className="text-base font-black text-rose-300 flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              <span>تحصيل مسبق وإصدار شيك قبل الخدمة (حمام الباشا) 💳</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              يتم تحصيل الحساب وطباعة الشيك أولاً قبل دخول العميلة للخدمة (ومع إمكانية الاسترجاع من الأربعة الكبار عند التراجع)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-black/50 p-1 rounded-2xl border border-white/10 shrink-0 text-xs">
          <button
            type="button"
            onClick={() => setMode("BOOKINGS")}
            className={`py-2 px-3 rounded-xl font-black transition cursor-pointer ${
              mode === "BOOKINGS" ? "bg-rose-500 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            📅 من الحجوزات المؤكدة ({unpaidBookings.length})
          </button>
          <button
            type="button"
            onClick={() => setMode("WALKIN")}
            className={`py-2 px-3 rounded-xl font-black transition cursor-pointer ${
              mode === "WALKIN" ? "bg-rose-500 text-white" : "text-slate-400 hover:text-white"
            }`}
          >
            🧖‍♀️ عميلة جديدة بالفرع
          </button>
        </div>

        <div className="p-2.5 rounded-2xl bg-black/50 border border-rose-500/25 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <span className="font-black text-rose-200">
            🧾 ترتيب طباعة بونات التشغيل (بدون أسعار):
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: "AUTO", label: "تلقائي حسب أول خدمة" },
              { id: "HAMMAM_FIRST", label: "1️⃣ الحمام أولاً ➔ 2️⃣ التجميل" },
              { id: "BEAUTY_FIRST", label: "1️⃣ التجميل أولاً ➔ 2️⃣ الحمام" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDeptOrder(opt.id as any)}
                className={`px-2.5 py-1 rounded-lg font-black transition cursor-pointer ${
                  deptOrder === opt.id
                    ? "bg-rose-500 text-white shadow"
                    : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-y-auto pr-1 flex-1 space-y-3 text-xs">
          {mode === "BOOKINGS" ? (
            unpaidBookings.length === 0 ? (
              <div className="p-8 rounded-2xl bg-black/40 border border-white/10 text-center text-slate-400 font-bold">
                لا توجد حجوزات قادمة بانتظار الدفع المسبق حالياً — يمكنك التحصيل من تبويب &quot;عميلة جديدة بالفرع&quot;.
              </div>
            ) : (
              unpaidBookings.map((bk) => {
                const bkServices = parseBookingServices(bk.serviceIds);
                return (
                  <div
                    key={bk.id}
                    className="p-3.5 rounded-2xl bg-black/45 border border-rose-500/25 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-black text-rose-300">#{bk.bookingNumber}</span>
                        <span className="font-black text-white">{bk.customer?.name || "عميلة VIP"}</span>
                        <span className="text-[11px] font-mono text-slate-400">{bk.customer?.phone}</span>
                      </div>
                      <div className="text-[11px] text-slate-300 flex items-center gap-2 flex-wrap">
                        <span>
                          <Calendar className="w-3 h-3 inline ml-1 text-rose-400" />
                          {bk.bookingDate} • {bk.timeSlot}
                        </span>
                        <span>• {bk.specialist?.name || "أول كابتن متاح"}</span>
                        {bk.createdByName && (
                          <span className="text-amber-300">• حجز: {bk.createdByName}</span>
                        )}
                      </div>
                      {bkServices.length > 0 && (
                        <div className="text-[10px] text-rose-200">
                          {bkServices.map((s: any) => s.nameAr).join(" + ")}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() =>
                        createPrepaidCheck({
                          name: bk.customer?.name || "عميلة VIP",
                          phone: bk.customer?.phone,
                          custId: bk.customerId,
                          specId: bk.specialistId,
                          bookingId: bk.id,
                          items: bkServices,
                        })
                      }
                      className="py-2 px-3.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer disabled:opacity-50"
                    >
                      تحصيل وإصدار شيك ({bk.totalAmount} ج) 💳
                    </button>
                  </div>
                );
              })
            )
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (selectedServices.length === 0) {
                  onError("يرجى اختيار خدمة واحدة على الأقل");
                  return;
                }
                createPrepaidCheck({
                  name: customerName.trim() || "عميلة حمام الباشا VIP",
                  phone: customerPhone.trim(),
                  specId: specialistId,
                  items: selectedServices,
                });
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اسم العميلة (اختياري):</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="عميلة VIP"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الهاتف (اختياري):</label>
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الخبيرة المنفذة:</label>
                  <select
                    value={specialistId}
                    onChange={(e) => setSpecialistId(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  >
                    <option value="">تحدد لاحقاً عند الدخول</option>
                    {specialists.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} (محطة #{s.chairNumber})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/45 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-black text-rose-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>اختيار الخدمات المطلوب دفعها مسبقاً ({selectedServices.length}):</span>
                  </span>
                  <span className="font-mono font-black text-emerald-400">الإجمالي: {walkinTotal} ج.م</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
                  {services.map((srv) => {
                    const picked = selectedServices.some((x) => x.id === srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => toggleService(srv)}
                        className={`p-2 rounded-xl border text-right flex items-center justify-between gap-2 transition cursor-pointer ${
                          picked
                            ? "bg-rose-500/20 border-rose-400 text-rose-200 font-bold"
                            : "bg-white/5 border-white/10 text-slate-300 hover:bg-white/10"
                        }`}
                      >
                        <span className="truncate">{srv.nameAr}</span>
                        <span className="font-mono text-[11px] shrink-0">{srv.price} ج</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? "جاري التجهيز..." : "إنشاء الشيك وتحصيله الآن قبل الخدمة 💳"}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
