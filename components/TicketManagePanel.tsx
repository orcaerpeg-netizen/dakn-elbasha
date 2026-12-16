"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Receipt,
  RotateCcw,
  Edit3,
  Search,
  RefreshCw,
  ShieldAlert,
  X,
  Plus,
  Trash2,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { isBigFourRole } from "@/lib/staff-session";

interface TicketManagePanelProps {
  currentUser: any;
  branchId?: string;
  specialists: any[];
  services: any[];
  products: any[];
  onRefreshParent?: () => void;
  onNotify?: (type: "success" | "error" | "info", msg: string) => void;
  onViewReceipt?: (ticket: any) => void;
  compactHeader?: boolean;
}

function parseJsonList(val: any): any[] {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try {
      const p = JSON.parse(val);
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }
  return [];
}

export default function TicketManagePanel({
  currentUser,
  branchId,
  specialists,
  services,
  products,
  onRefreshParent,
  onNotify,
  onViewReceipt,
  compactHeader = false,
}: TicketManagePanelProps) {
  const isBigFour = isBigFourRole(currentUser?.role);

  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "COMPLETED" | "REFUNDED">("ALL");

  // Refund modal state
  const [refundTarget, setRefundTarget] = useState<any>(null);
  const [refundReason, setRefundReason] = useState("");
  const [refundSubmitting, setRefundSubmitting] = useState(false);

  // Edit modal state
  const [editTarget, setEditTarget] = useState<any>(null);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editCustomerPhone, setEditCustomerPhone] = useState("");
  const [editSpecialistId, setEditSpecialistId] = useState("");
  const [editPaymentMethod, setEditPaymentMethod] = useState("CASH");
  const [editServices, setEditServices] = useState<any[]>([]);
  const [editRetail, setEditRetail] = useState<any[]>([]);
  const [editDiscount, setEditDiscount] = useState(0);
  const [editTip, setEditTip] = useState(0);
  const [editReason, setEditReason] = useState("");
  const [addServiceId, setAddServiceId] = useState("");
  const [addProductId, setAddProductId] = useState("");
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Live approval requests for checks (Refund / Edit)
  const [approvals, setApprovals] = useState<any[]>([]);
  const [executingReqId, setExecutingReqId] = useState<string | null>(null);
  const [restoringTicketId, setRestoringTicketId] = useState<string | null>(null);
  const [localError, setLocalError] = useState("");

  const toast = (type: "success" | "error" | "info", msg: string) => {
    if (onNotify) onNotify(type, msg);
  };

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const bq = branchId && branchId !== "ALL" ? `&branchId=${encodeURIComponent(branchId)}` : "";
      const [resT, resApp] = await Promise.all([
        fetch(`/api/tickets?includeHistory=true&limit=100${bq}`, { cache: "no-store" }),
        fetch(`/api/approvals?status=PENDING,APPROVED,MODIFIED,REJECTED${bq}`, { cache: "no-store" }),
      ]);
      const [dataT, dataApp] = await Promise.all([resT.json(), resApp.json()]);
      if (dataT.success && dataT.tickets) {
        setTickets(dataT.tickets);
      }
      if (dataApp.success && dataApp.requests) {
        setApprovals(
          dataApp.requests.filter(
            (r: any) => r.requestType === "TICKET_REFUND" || r.requestType === "TICKET_EDIT"
          )
        );
      }
    } catch {} finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    fetchHistory();
    const timer = setInterval(fetchHistory, 5000);
    return () => clearInterval(timer);
  }, [fetchHistory]);

  const resetAuthFields = () => {
    setLocalError("");
  };

  const openRefundModal = (t: any) => {
    resetAuthFields();
    setRefundTarget(t);
    setRefundReason("");
  };

  const openEditModal = (t: any) => {
    resetAuthFields();
    setEditTarget(t);
    setEditCustomerName(t.customerName || "");
    setEditCustomerPhone(t.customerPhone || "");
    setEditSpecialistId(t.specialistId || "");
    setEditPaymentMethod(t.paymentMethod || "CASH");
    setEditServices(parseJsonList(t.services));
    setEditRetail(parseJsonList(t.retailItems));
    setEditDiscount(Number(t.discount || 0));
    setEditTip(Number(t.tipAmount || 0));
    setEditReason("");
    setAddServiceId("");
    setAddProductId("");
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    if (!refundReason.trim()) {
      setLocalError("يرجى كتابة سبب استرجاع الشيك");
      return;
    }

    try {
      setRefundSubmitting(true);
      setLocalError("");

      if (isBigFour) {
        const res = await fetch("/api/tickets", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ticketId: refundTarget.id,
            action: "REFUND_TICKET",
            reason: refundReason.trim(),
            actorUserId: currentUser.id,
          }),
        });
        const data = await res.json();
        if (data.success) {
          toast("success", data.message || "تم استرجاع الشيك بنجاح");
          setRefundTarget(null);
          await fetchHistory();
          if (onRefreshParent) onRefreshParent();
        } else {
          setLocalError(data.error || "تعذر استرجاع الشيك");
        }
      } else {
        const res = await fetch("/api/approvals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestType: "TICKET_REFUND",
            branchId: refundTarget.branchId || branchId,
            cashierId: currentUser?.id,
            cashierName: currentUser?.name || "الكاشير",
            ticketId: refundTarget.id,
            ticketNumber: refundTarget.ticketNumber,
            customerName: refundTarget.customerName,
            originalAmount: Number(refundTarget.finalAmount || 0),
            proposedAmount: 0,
            reason: refundReason.trim(),
          }),
        });
        const data = await res.json();
        if (data.success) {
          toast("info", `🔔 تم إرسال طلب استرجاع الشيك #${refundTarget.ticketNumber} للأربعة الكبار — بانتظار القرار`);
          setRefundTarget(null);
          await fetchHistory();
          if (onRefreshParent) onRefreshParent();
        } else {
          setLocalError(data.error || "تعذر إرسال طلب الاسترجاع");
        }
      }
    } catch {
      setLocalError("تعذر الاتصال بالخادم");
    } finally {
      setRefundSubmitting(false);
    }
  };

  const handleAddServiceToEdit = () => {
    if (!addServiceId) return;
    const srv = services.find((s) => s.id === addServiceId);
    if (!srv) return;
    setEditServices((prev) => [
      ...prev,
      { id: srv.id, nameAr: srv.nameAr, price: Number(srv.price || 0) },
    ]);
    setAddServiceId("");
  };

  const handleAddProductToEdit = () => {
    if (!addProductId) return;
    const prod = products.find((p) => p.id === addProductId);
    if (!prod) return;
    setEditRetail((prev) => [
      ...prev,
      {
        id: prod.id,
        nameAr: prod.nameAr,
        price: Number(prod.price || 0),
        qty: 1,
        total: Number(prod.price || 0),
      },
    ]);
    setAddProductId("");
  };

  const editServicesTotal = editServices.reduce((s, i) => s + Number(i.price || 0), 0);
  const editRetailTotal = editRetail.reduce(
    (s, i) => s + Number(i.price || 0) * Math.max(1, Number(i.qty || 1)),
    0
  );
  const editFinalTotal = Math.max(
    0,
    editServicesTotal + editRetailTotal - Number(editDiscount || 0) + Number(editTip || 0)
  );

  const handleConfirmEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;

    const editPayload = {
      customerName: editCustomerName.trim(),
      customerPhone: editCustomerPhone.trim(),
      specialistId: editSpecialistId || null,
      paymentMethod: editPaymentMethod,
      services: editServices,
      retailItems: editRetail,
      discount: Number(editDiscount || 0),
      tipAmount: Number(editTip || 0),
    };

    try {
      setEditSubmitting(true);
      setLocalError("");

      if (isBigFour) {
        const res = await fetch("/api/tickets", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ticketId: editTarget.id,
            action: "EDIT_TICKET",
            ...editPayload,
            reason: editReason.trim() || "تصحيح بيانات الشيك",
            actorUserId: currentUser.id,
          }),
        });
        const data = await res.json();
        if (data.success) {
          toast("success", data.message || "تم تعديل الشيك بنجاح");
          setEditTarget(null);
          await fetchHistory();
          if (onRefreshParent) onRefreshParent();
        } else {
          setLocalError(data.error || "تعذر تعديل الشيك");
        }
      } else {
        const res = await fetch("/api/approvals", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestType: "TICKET_EDIT",
            branchId: editTarget.branchId || branchId,
            cashierId: currentUser?.id,
            cashierName: currentUser?.name || "الكاشير",
            ticketId: editTarget.id,
            ticketNumber: editTarget.ticketNumber,
            customerName: editCustomerName.trim() || editTarget.customerName,
            originalAmount: Number(editTarget.finalAmount || 0),
            proposedAmount: editFinalTotal,
            reason: editReason.trim() || "تصحيح بيانات الشيك بعد الإصدار",
            payload: editPayload,
          }),
        });
        const data = await res.json();
        if (data.success) {
          toast(
            "info",
            `🔔 تم إرسال طلب تعديل الشيك #${editTarget.ticketNumber} (${editTarget.finalAmount} ← ${editFinalTotal} ج.م) للأربعة الكبار`
          );
          setEditTarget(null);
          await fetchHistory();
          if (onRefreshParent) onRefreshParent();
        } else {
          setLocalError(data.error || "تعذر إرسال طلب التعديل");
        }
      }
    } catch {
      setLocalError("تعذر الاتصال بالخادم");
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleExecuteApproved = async (reqId: string) => {
    try {
      setExecutingReqId(reqId);
      const res = await fetch("/api/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reqId, action: "EXECUTE" }),
      });
      const data = await res.json();
      if (data.success) {
        toast("success", data.message || "تم التنفيذ بنجاح وتحديث الدرج ✅");
        await fetchHistory();
        if (onRefreshParent) onRefreshParent();
      } else {
        toast("error", data.error || "تعذر التنفيذ");
      }
    } catch {
      toast("error", "تعذر الاتصال بالخادم");
    } finally {
      setExecutingReqId(null);
    }
  };

  const handleRestoreRefunded = async (t: any) => {
    try {
      setRestoringTicketId(t.id);
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: t.id,
          action: "RESTORE_REFUNDED",
          actorUserId: currentUser?.id,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast("success", data.message || `♻️ تم إعادة تفعيل الشيك #${t.ticketNumber} للتحصيل لدى الكاشير`);
        await fetchHistory();
        if (onRefreshParent) onRefreshParent();
      } else {
        toast("error", data.error || "تعذر إعادة تفعيل الشيك");
      }
    } catch {
      toast("error", "تعذر الاتصال بالخادم");
    } finally {
      setRestoringTicketId(null);
    }
  };

  const filtered = tickets.filter((t) => {
    if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        t.ticketNumber?.toLowerCase().includes(q) ||
        t.customerName?.toLowerCase().includes(q) ||
        t.customerPhone?.toLowerCase().includes(q) ||
        t.specialist?.name?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const renderApprovalNoticeBanner = () => {
    if (isBigFour) return null;
    return (
      <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          سيتم إرسال هذا الطلب فوراً كإشعار للأربعة الكبار — وبمجرد الموافقة سيُفتح لكِ زر التنفيذ مباشرة بدون الحاجة لإدخال كلمة مرور.
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {!compactHeader && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-amber-400" />
              <span>سجل الشيكات الصادرة — الاسترجاع والتعديل (صلاحية الأربعة الكبار 👑)</span>
            </h4>
            <p className="text-[11px] text-slate-400">
              استرجاع أي شيك بعد الدفع (يتخصم تلقائياً من درج الكاشير والإحصاءات) أو تعديل بنوده بعد الإصدار
            </p>
          </div>
          <button
            type="button"
            onClick={fetchHistory}
            className="py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث السجل</span>
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الشيك أو اسم العميل أو الهاتف..."
            className="w-full py-2 pr-9 pl-3 rounded-xl bg-black/60 border border-white/10 text-xs text-white focus:border-amber-400"
          />
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {(["ALL", "COMPLETED", "REFUNDED"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`py-1.5 px-3 rounded-xl font-bold transition cursor-pointer ${
                statusFilter === st
                  ? "bg-amber-500 text-slate-950 font-black"
                  : "bg-white/5 hover:bg-white/10 text-slate-400"
              }`}
            >
              {st === "ALL" && "الكل"}
              {st === "COMPLETED" && "المدفوعة ✅"}
              {st === "REFUNDED" && "المسترجعة ↩️"}
            </button>
          ))}
        </div>
      </div>

      {/* Checks Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#12121a] max-h-[420px] overflow-y-auto">
        <table className="w-full text-right text-xs">
          <thead className="sticky top-0 bg-[#0d0d14] border-b border-white/10 text-slate-400 font-bold z-10">
            <tr>
              <th className="p-3">رقم الشيك</th>
              <th className="p-3">العميل</th>
              <th className="p-3">الفرع والمتخصص</th>
              <th className="p-3">الإجمالي والدفع</th>
              <th className="p-3">الحالة</th>
              <th className="p-3 text-center">إجراء الأربعة الكبار</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-400 font-bold">
                  لا توجد شيكات مطابقة للبحث حالياً
                </td>
              </tr>
            ) : (
              filtered.map((t) => {
                const isRefunded = t.status === "REFUNDED";
                return (
                  <tr key={t.id} className={`hover:bg-white/5 ${isRefunded ? "bg-rose-500/5 opacity-80" : ""}`}>
                    <td className="p-3 font-mono font-black text-amber-400 whitespace-nowrap">
                      <div>#{t.ticketNumber}</div>
                      {t.isPrepaid && (
                        <span className="mt-0.5 inline-block py-0.5 px-1.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-sans">
                          💳 دفع مسبق
                        </span>
                      )}
                      {t.editedBy && (
                        <span className="mt-0.5 mr-1 inline-block py-0.5 px-1.5 rounded bg-sky-500/20 text-sky-300 text-[9px] font-sans">
                          ✏️ معدّل
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-white">{t.customerName}</div>
                      {t.customerPhone && (
                        <div className="text-[10px] font-mono text-slate-400">{t.customerPhone}</div>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="text-[11px] text-slate-300 font-bold">{t.branch?.name}</div>
                      <div className="text-[10px] text-amber-300">
                        {t.specialist?.name ? `✂️ ${t.specialist.name}` : "🛍️ بيع مباشر"} • الكاشير: {t.cashierName || "-"}
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className={`font-mono font-black text-sm ${isRefunded ? "line-through text-rose-400" : "text-emerald-400"}`}>
                        {t.finalAmount} ج.م
                      </div>
                      <div className="text-[10px] text-slate-400">{t.paymentMethod}</div>
                    </td>
                    <td className="p-3">
                      {isRefunded ? (
                        <div className="space-y-0.5">
                          <span className="py-0.5 px-2 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-black inline-block">
                            مسترجع ↩️
                          </span>
                          <div className="text-[10px] text-rose-300">بواسطة: {t.refundedBy}</div>
                          {t.refundReason && (
                            <div className="text-[10px] text-slate-400 max-w-[160px] truncate">{t.refundReason}</div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <span className="py-0.5 px-2 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 text-[10px] font-black inline-block">
                            مدفوع ✅
                          </span>
                          {t.editedBy && (
                            <div className="text-[10px] text-sky-300">آخر تعديل: {t.editedBy}</div>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      {(() => {
                        if (isRefunded) {
                          return (
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {onViewReceipt && (
                                <button
                                  type="button"
                                  onClick={() => onViewReceipt(t)}
                                  className="py-1.5 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[10px] font-black cursor-pointer transition"
                                  title="عرض الشيك كامل"
                                >
                                  عرض 🧾
                                </button>
                              )}
                              {isBigFour ? (
                                <button
                                  type="button"
                                  disabled={restoringTicketId === t.id}
                                  onClick={() => handleRestoreRefunded(t)}
                                  className="py-1.5 px-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/45 text-amber-200 text-[10px] font-black cursor-pointer transition"
                                  title="إعادة الشيك من مسترجع إلى جاهز للتحصيل لدى الكاشير"
                                >
                                  {restoringTicketId === t.id ? "جاري التفعيل..." : "إعادة تفعيل للتحصيل ♻️"}
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-500 font-bold">مقفل مسترجع</span>
                              )}
                            </div>
                          );
                        }
                        const ticketReq = approvals.find((r) => r.ticketId === t.id);
                        if (!isBigFour && ticketReq?.status === "PENDING") {
                          return (
                            <span className="py-1 px-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[10px] font-black inline-block animate-pulse">
                              ⏳ بانتظار موافقة الأربعة الكبار
                            </span>
                          );
                        }
                        if (!isBigFour && (ticketReq?.status === "APPROVED" || ticketReq?.status === "MODIFIED")) {
                          return (
                            <button
                              type="button"
                              disabled={executingReqId === ticketReq.id}
                              onClick={() => handleExecuteApproved(ticketReq.id)}
                              className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer shadow-md"
                            >
                              {executingReqId === ticketReq.id
                                ? "جاري التنفيذ..."
                                : `🚀 تنفيذ ${ticketReq.requestType === "TICKET_REFUND" ? "الاسترجاع" : "التعديل"} (معتمد ✓)`}
                            </button>
                          );
                        }
                        return (
                          <div className="space-y-1">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {onViewReceipt && (
                                <button
                                  type="button"
                                  onClick={() => onViewReceipt(t)}
                                  className="py-1.5 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-black cursor-pointer"
                                  title="عرض الشيك كامل"
                                >
                                  عرض 🧾
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditModal(t)}
                                className="py-1.5 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                                title="تعديل الشيك بعد الإصدار"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>تعديل</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openRefundModal(t)}
                                className="py-1.5 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-[11px] font-black flex items-center gap-1 cursor-pointer"
                                title="استرجاع الشيك وخصمه من الدرج"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>استرجاع</span>
                              </button>
                            </div>
                            {!isBigFour && ticketReq?.status === "REJECTED" && (
                              <div className="text-[10px] text-rose-400 font-bold">
                                ❌ رفضه {ticketReq.reviewedByName}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Refund Check Modal */}
      {refundTarget && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !refundSubmitting && setRefundTarget(null)}
        >
          <div
            className="w-full max-w-md bg-[#12121a] border-2 border-rose-500/45 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setRefundTarget(null)}
              className="absolute top-4 left-4 p-1.5 rounded-xl bg-white/5 text-slate-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-rose-300 font-black text-sm">
              <ShieldAlert className="w-5 h-5" />
              <span>استرجاع شيك #{refundTarget.ticketNumber}</span>
            </div>
            <div className="p-3 rounded-2xl bg-black/50 border border-white/10 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">العميل:</span>
                <strong className="text-white">{refundTarget.customerName}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">قيمة الشيك المسترجع:</span>
                <strong className="text-rose-400 font-mono text-sm">-{refundTarget.finalAmount} ج.م</strong>
              </div>
              <div className="text-[11px] text-amber-300 pt-1">
                سيتم خصم المبلغ فوراً من درج الكاشير، وإرجاع مخزون المنتجات، وإلغاء العمولة المسجلة عليه.
              </div>
            </div>

            {localError && (
              <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs font-bold">
                {localError}
              </div>
            )}

            <form onSubmit={handleConfirmRefund} className="space-y-3 text-xs">
              {renderApprovalNoticeBanner()}
              <div>
                <label className="text-slate-300 font-bold block mb-1">سبب استرجاع الشيك *:</label>
                <input
                  type="text"
                  required
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  placeholder="مثال: العميلة تراجعت عن الخدمة قبل الدخول"
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                />
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  {[
                    "العميلة تراجعت قبل دخول الخدمة",
                    "خطأ في إصدار الشيك من الكاشير",
                    "تغيير رأي العميل قبل البدء",
                  ].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRefundReason(r)}
                      className="py-1 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] text-slate-300 border border-white/10 cursor-pointer"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={refundSubmitting}
                className="w-full py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {refundSubmitting
                    ? "جاري المعالجة..."
                    : isBigFour
                    ? "تأكيد استرجاع الشيك وخصمه من الدرج ↩️"
                    : "إرسال طلب الاسترجاع للأربعة الكبار 🔔"}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Issued Check Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-[70] overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => !editSubmitting && setEditTarget(null)}
        >
          <div
            className="w-full max-w-2xl my-auto bg-[#12121a] border-2 border-sky-500/45 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 relative max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <h3 className="text-sm sm:text-base font-black text-sky-300 flex items-center gap-2">
                <Edit3 className="w-4 h-4" />
                <span>تعديل شيك #{editTarget.ticketNumber} بعد الإصدار</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-xl bg-white/5 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmEdit} className="overflow-y-auto pr-1 space-y-4 text-xs flex-1">
              {localError && (
                <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 font-bold">
                  {localError}
                </div>
              )}

              {renderApprovalNoticeBanner()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اسم العميل:</label>
                  <input
                    type="text"
                    value={editCustomerName}
                    onChange={(e) => setEditCustomerName(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">رقم الهاتف:</label>
                  <input
                    type="text"
                    value={editCustomerPhone}
                    onChange={(e) => setEditCustomerPhone(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">المتخصص:</label>
                  <select
                    value={editSpecialistId}
                    onChange={(e) => setEditSpecialistId(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  >
                    <option value="">بدون متخصص (بيع مباشر)</option>
                    {specialists
                      .filter((s) => !editTarget.branchId || s.branchId === editTarget.branchId)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (ك #{s.chairNumber})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">طريقة الدفع:</label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  >
                    <option value="CASH">كاش 💵</option>
                    <option value="CARD">فيزا / بطاقة 💳</option>
                    <option value="INSTAPAY">إنستاباي ⚡</option>
                    <option value="VODAFONE_CASH">فودافون كاش 📱</option>
                  </select>
                </div>
              </div>

              {/* Edit Services */}
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                <div className="font-black text-amber-300">الخدمات المسجلة ({editServices.length}):</div>
                {editServices.map((srv, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={srv.nameAr || ""}
                      onChange={(e) =>
                        setEditServices((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, nameAr: e.target.value } : x))
                        )
                      }
                      className="flex-1 py-1.5 px-2.5 rounded-lg bg-black/60 border border-white/10 text-white"
                    />
                    <input
                      type="number"
                      value={srv.price || 0}
                      onChange={(e) =>
                        setEditServices((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, price: Number(e.target.value) } : x))
                        )
                      }
                      className="w-24 py-1.5 px-2 rounded-lg bg-black/60 border border-white/10 text-amber-300 font-mono text-center"
                    />
                    <button
                      type="button"
                      onClick={() => setEditServices((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <select
                    value={addServiceId}
                    onChange={(e) => setAddServiceId(e.target.value)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-black/60 border border-white/10 text-white"
                  >
                    <option value="">+ إضافة خدمة للشيك...</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nameAr} ({s.price} ج)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddServiceToEdit}
                    className="py-1.5 px-3 rounded-lg bg-amber-500/20 text-amber-300 font-bold cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>

              {/* Edit Retail Products */}
              <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
                <div className="font-black text-sky-300">المنتجات المباعة ({editRetail.length}):</div>
                {editRetail.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="flex-1 text-white font-bold truncate">{item.nameAr}</span>
                    <input
                      type="number"
                      min={1}
                      value={item.qty || 1}
                      onChange={(e) =>
                        setEditRetail((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, qty: Math.max(1, Number(e.target.value)), total: Math.max(1, Number(e.target.value)) * Number(x.price || 0) }
                              : x
                          )
                        )
                      }
                      className="w-16 py-1.5 px-2 rounded-lg bg-black/60 border border-white/10 text-white font-mono text-center"
                    />
                    <input
                      type="number"
                      value={item.price || 0}
                      onChange={(e) =>
                        setEditRetail((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, price: Number(e.target.value), total: Number(x.qty || 1) * Number(e.target.value) }
                              : x
                          )
                        )
                      }
                      className="w-24 py-1.5 px-2 rounded-lg bg-black/60 border border-white/10 text-sky-300 font-mono text-center"
                    />
                    <button
                      type="button"
                      onClick={() => setEditRetail((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 rounded-lg bg-rose-500/15 text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <select
                    value={addProductId}
                    onChange={(e) => setAddProductId(e.target.value)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-black/60 border border-white/10 text-white"
                  >
                    <option value="">+ إضافة منتج للشيك...</option>
                    {products
                      .filter((p) => p.usageType !== "CONSUMABLE")
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nameAr} ({p.price} ج)
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddProductToEdit}
                    className="py-1.5 px-3 rounded-lg bg-sky-500/20 text-sky-300 font-bold cursor-pointer flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الخصم (ج.م):</label>
                  <input
                    type="number"
                    min={0}
                    value={editDiscount}
                    onChange={(e) => setEditDiscount(Number(e.target.value))}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-rose-300 font-mono"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الإكرامية (ج.م):</label>
                  <input
                    type="number"
                    min={0}
                    value={editTip}
                    onChange={(e) => setEditTip(Number(e.target.value))}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-emerald-300 font-mono"
                  />
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex flex-col justify-center">
                  <span className="text-[10px] text-emerald-200 font-bold">الصافي الجديد بعد التعديل:</span>
                  <span className="text-base font-mono font-black text-emerald-400">{editFinalTotal} ج.م</span>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">سبب التعديل:</label>
                <input
                  type="text"
                  required
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="مثال: تصحيح سعر الخدمة أو تغيير طريقة الدفع"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={editSubmitting}
                className="w-full py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {editSubmitting
                    ? "جاري الحفظ..."
                    : isBigFour
                    ? "اعتماد تعديل الشيك وتحديث الدرج والتقارير ✅"
                    : "إرسال طلب التعديل للأربعة الكبار 🔔"}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
