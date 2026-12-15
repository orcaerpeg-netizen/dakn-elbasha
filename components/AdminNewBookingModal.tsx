"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Calendar, CheckCircle2, Plus, Sparkles, X } from "lucide-react";

const TIME_SLOTS = [
  "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM",
  "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM",
  "06:00 PM", "06:30 PM", "07:00 PM", "07:30 PM", "08:00 PM", "08:30 PM",
  "09:00 PM", "09:30 PM", "10:00 PM", "10:30 PM", "11:00 PM", "11:30 PM",
  "12:00 AM", "12:30 AM", "01:00 AM",
];

interface AdminNewBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: any;
  branches: any[];
  specialists: any[];
  services: any[];
  offers?: any[];
  defaultBranchId?: string;
  onSuccess: (booking: any) => void;
  onError: (msg: string) => void;
}

export default function AdminNewBookingModal({
  isOpen,
  onClose,
  currentUser,
  branches,
  specialists,
  services,
  offers = [],
  defaultBranchId,
  onSuccess,
  onError,
}: AdminNewBookingModalProps) {
  const crossOffers = useMemo(() => offers.filter((o) => o.isCrossBranch && o.isActive), [offers]);
  const [bookingMode, setBookingMode] = useState<"SINGLE" | "CROSS_BRANCH">("SINGLE");
  const [selectedOfferId, setSelectedOfferId] = useState("");
  const [crossLegs, setCrossLegs] = useState<
    {
      enabled: boolean;
      branchId: string;
      branchName: string;
      shareAmount: number;
      servicesSummary: string;
      bookingDate: string;
      timeSlot: string;
      specialistId: string;
    }[]
  >([]);
  const initialBranch =
    defaultBranchId && defaultBranchId !== "ALL"
      ? defaultBranchId
      : currentUser?.branchId || branches[0]?.id || "";

  const [branchId, setBranchId] = useState(initialBranch);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [specialistId, setSpecialistId] = useState("");
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [timeSlot, setTimeSlot] = useState("06:00 PM");
  const [notes, setNotes] = useState("");
  const [selectedServices, setSelectedServices] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");

  useEffect(() => {
    if (!isOpen) {
      setModalError("");
      return;
    }
    const resolved =
      defaultBranchId && defaultBranchId !== "ALL"
        ? defaultBranchId
        : currentUser?.branchId || branches[0]?.id || "";
    if (resolved && (!branchId || !branches.some((b) => b.id === branchId))) {
      setBranchId(resolved);
    } else if (!branchId && branches[0]?.id) {
      setBranchId(branches[0].id);
    }
  }, [isOpen, defaultBranchId, currentUser?.branchId, branches, branchId]);

  const selectedBranch = branches.find((b) => b.id === branchId);
  const isWomen = Boolean(selectedBranch?.name?.includes("حمام") || selectedBranch?.name?.includes("حريمي"));
  const isClinic = Boolean(selectedBranch?.name?.includes("Care") || selectedBranch?.name?.includes("كيف"));

  const branchSpecs = useMemo(
    () => specialists.filter((s) => !branchId || s.branchId === branchId),
    [specialists, branchId]
  );

  const branchServices = useMemo(() => {
    return services.filter((s) => {
      const cat = (s.category || "").toUpperCase();
      if (isWomen) {
        return !cat.includes("BEARD") && !cat.includes("KIDS");
      }
      if (isClinic) {
        return cat.includes("SKIN") || cat.includes("CARE") || cat.includes("LASER") || cat.includes("CLINIC") || true;
      }
      return !cat.includes("MOROCCAN") && !cat.includes("BRIDAL");
    });
  }, [services, isWomen, isClinic]);

  if (!isOpen) return null;

  const toggleService = (srv: any) => {
    setSelectedServices((prev) =>
      prev.some((x) => x.id === srv.id)
        ? prev.filter((x) => x.id !== srv.id)
        : [...prev, { id: srv.id, nameAr: srv.nameAr, price: Number(srv.price || 0), durationMinutes: srv.durationMinutes || 30 }]
    );
  };

  const totalAmount = selectedServices.reduce((s, x) => s + Number(x.price || 0), 0);

  const handlePickCrossOffer = (offerId: string) => {
    setSelectedOfferId(offerId);
    const offer = crossOffers.find((o) => o.id === offerId);
    if (!offer) {
      setCrossLegs([]);
      return;
    }
    let allocs: any[] = [];
    try {
      allocs =
        typeof offer.branchAllocations === "string"
          ? JSON.parse(offer.branchAllocations || "[]")
          : offer.branchAllocations || [];
    } catch {
      allocs = [];
    }
    const today = bookingDate || new Date().toISOString().split("T")[0];
    setCrossLegs(
      allocs.map((a: any, i: number) => ({
        enabled: true,
        branchId: a.branchId,
        branchName: a.branchName || branches.find((b) => b.id === a.branchId)?.name || "",
        shareAmount: Number(a.shareAmount || 0),
        servicesSummary: a.servicesSummary || offer.titleAr,
        bookingDate: today,
        timeSlot: i === 0 ? "04:00 PM" : "06:30 PM",
        specialistId: "",
      }))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError("");
    const activeBranch = branchId || branches[0]?.id || "";

    if (bookingMode === "CROSS_BRANCH") {
      const activeLegs = crossLegs.filter((l) => l.enabled);
      const offer = crossOffers.find((o) => o.id === selectedOfferId);
      if (!offer || !customerPhone.trim() || activeLegs.length === 0) {
        const msg = "يرجى اختيار الباكدج المشترك وإدخال هاتف العميل وتحديد الفروع المطلوبة";
        setModalError(msg);
        onError(msg);
        return;
      }
      try {
        setSubmitting(true);
        const res = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "CREATE_CROSS_BRANCH_BOOKING",
            customerName: customerName.trim() || undefined,
            customerPhone: customerPhone.trim(),
            offerId: offer.id,
            offerTitle: offer.titleAr,
            totalPackagePrice: offer.price,
            legs: activeLegs,
            notes: notes.trim() || null,
            createdByUserId: currentUser?.id,
            createdByName: currentUser?.name,
            createdByRole: currentUser?.role,
          }),
        });
        const data = await res.json();
        if (data.success) {
          onSuccess(data.booking);
          setCustomerName("");
          setCustomerPhone("");
          setNotes("");
          setModalError("");
          setBookingMode("SINGLE");
          onClose();
        } else {
          const msg = data.error || "فشل تسجيل الحجز المشترك";
          setModalError(msg);
          onError(msg);
        }
      } catch {
        const msg = "تعذر الاتصال بالخادم";
        setModalError(msg);
        onError(msg);
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!activeBranch) {
      const msg = "يرجى اختيار الفرع المطلوب أولاً";
      setModalError(msg);
      onError(msg);
      return;
    }

    if (!customerPhone.trim()) {
      const msg = "يرجى إدخال رقم هاتف العميل";
      setModalError(msg);
      onError(msg);
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: activeBranch,
          customerName: customerName.trim() || undefined,
          customerPhone: customerPhone.trim(),
          specialistId: specialistId || null,
          bookingDate,
          timeSlot,
          notes: notes.trim() || null,
          serviceIds: selectedServices,
          status: "CONFIRMED",
          createdByUserId: currentUser?.id,
          createdByName: currentUser?.name,
          createdByRole: currentUser?.role,
        }),
      });
      const data = await res.json();
      if (data.success && data.booking) {
        onSuccess(data.booking);
        setCustomerName("");
        setCustomerPhone("");
        setSelectedServices([]);
        setNotes("");
        setModalError("");
        onClose();
      } else {
        const msg = data.error || "فشل تسجيل الحجز";
        setModalError(msg);
        onError(msg);
      }
    } catch {
      const msg = "تعذر الاتصال بالخادم";
      setModalError(msg);
      onError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="w-full max-w-2xl my-auto bg-[#12121a] border-2 border-amber-500/45 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
          <div>
            <h3 className="text-base font-black text-amber-400 flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              <span>تسجيل حجز عميل جديد من الإدارة 👑</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              يظهر الحجز مباشرة في جدول الفرع مع تسجيل اسمك ({currentUser?.name}) كمنشئ للحجز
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

        <form onSubmit={handleSubmit} noValidate className="overflow-y-auto pr-1 space-y-3.5 text-xs flex-1">
          {crossOffers.length > 0 && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-black/60 border border-white/10">
              <button
                type="button"
                onClick={() => setBookingMode("SINGLE")}
                className={`py-2 px-3 rounded-xl font-black transition cursor-pointer ${
                  bookingMode === "SINGLE" ? "bg-amber-500 text-slate-950" : "text-slate-300"
                }`}
              >
                📅 حجز فرع واحد
              </button>
              <button
                type="button"
                onClick={() => {
                  setBookingMode("CROSS_BRANCH");
                  if (!selectedOfferId && crossOffers[0]) {
                    handlePickCrossOffer(crossOffers[0].id);
                  }
                }}
                className={`py-2 px-3 rounded-xl font-black transition cursor-pointer ${
                  bookingMode === "CROSS_BRANCH"
                    ? "bg-purple-500 text-white"
                    : "text-purple-200 hover:bg-white/5"
                }`}
              >
                🎁 حجز عرض مشترك بين الفروع
              </button>
            </div>
          )}

          {bookingMode === "CROSS_BRANCH" ? (
            <div className="space-y-3">
              <div>
                <label className="text-purple-300 font-bold block mb-1">اختر العرض / الباكدج المشترك *:</label>
                <select
                  value={selectedOfferId}
                  onChange={(e) => handlePickCrossOffer(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-purple-500/40 text-white font-bold"
                >
                  <option value="">— اختر الباكدج المشترك —</option>
                  {crossOffers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.titleAr} ({o.price} ج.م)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">رقم هاتف العميل *:</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="010XXXXXXXX"
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اسم العميل:</label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="اسم العميل"
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                {crossLegs.map((leg, idx) => {
                  const specs = specialists.filter((s) => s.branchId === leg.branchId);
                  return (
                    <div key={leg.branchId} className="p-3 rounded-2xl bg-black/45 border border-purple-500/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 font-black text-white cursor-pointer">
                          <input
                            type="checkbox"
                            checked={leg.enabled}
                            onChange={(e) =>
                              setCrossLegs((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x))
                              )
                            }
                          />
                          <span>{leg.branchName}</span>
                        </label>
                        <span className="font-mono text-emerald-300 font-black">رصيد الفرع: {leg.shareAmount} ج</span>
                      </div>
                      {leg.enabled && (
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="date"
                            value={leg.bookingDate}
                            onChange={(e) =>
                              setCrossLegs((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, bookingDate: e.target.value } : x))
                              )
                            }
                            className="bg-black/60 border border-white/15 rounded-xl px-2 py-1.5 font-mono text-white"
                          />
                          <select
                            value={leg.timeSlot}
                            onChange={(e) =>
                              setCrossLegs((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, timeSlot: e.target.value } : x))
                              )
                            }
                            className="bg-black/60 border border-white/15 rounded-xl px-2 py-1.5 font-mono text-white"
                          >
                            {TIME_SLOTS.map((t) => (
                              <option key={t} value={t}>
                                {t}
                              </option>
                            ))}
                          </select>
                          <select
                            value={leg.specialistId}
                            onChange={(e) =>
                              setCrossLegs((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, specialistId: e.target.value } : x))
                              )
                            }
                            className="bg-black/60 border border-white/15 rounded-xl px-2 py-1.5 text-white"
                          >
                            <option value="">أول متاح</option>
                            {specs.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-slate-300 font-bold block mb-1">الفرع المطلوب *:</label>
              <select
                required
                value={branchId}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  setSpecialistId("");
                  setSelectedServices([]);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-bold"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-300 font-bold block mb-1">المتخصص:</label>
              <select
                value={specialistId}
                onChange={(e) => setSpecialistId(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
              >
                <option value="">⚡ أول متخصص متاح</option>
                {branchSpecs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (ك #{s.chairNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-slate-300 font-bold block mb-1">رقم هاتف العميل *:</label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-slate-300 font-bold block mb-1">اسم العميل (اختياري):</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="اسم العميل"
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
              />
            </div>
            <div>
              <label className="text-slate-300 font-bold block mb-1">التاريخ *:</label>
              <input
                type="date"
                required
                value={bookingDate}
                onChange={(e) => setBookingDate(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-slate-300 font-bold block mb-1">الموعد *:</label>
              <select
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-black/45 border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-black text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>الخدمات المطلوبة ({selectedServices.length}):</span>
              </span>
              <span className="font-mono font-black text-emerald-400">الإجمالي: {totalAmount} ج.م</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-44 overflow-y-auto pr-1">
              {branchServices.map((srv) => {
                const picked = selectedServices.some((x) => x.id === srv.id);
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => toggleService(srv)}
                    className={`p-2 rounded-xl border text-right flex items-center justify-between gap-2 transition cursor-pointer ${
                      picked
                        ? "bg-amber-500/20 border-amber-400 text-amber-200 font-bold"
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
            </>
          )}

          <div>
            <label className="text-slate-300 font-bold block mb-1">ملاحظات الحجز:</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="أي طلب خاص أو تفاصيل للفرع"
              className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
            />
          </div>

          {modalError && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/45 text-rose-200 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <span>جاري تأكيد الحجز...</span>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>تأكيد وتسجيل الحجز في الفرع فوراً 📅</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
