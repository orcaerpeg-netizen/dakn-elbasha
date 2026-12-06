"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Package,
  Search,
  Barcode,
  Plus,
  CheckCircle2,
  X,
  RefreshCw,
  ArrowDownToLine,
  Scissors,
  ShoppingBag,
  AlertTriangle,
  Truck,
  Edit,
  Lock,
  Save,
} from "lucide-react";
import { isBigFourRole } from "@/lib/staff-session";

interface BranchWarehouseModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchId: string;
  branchName: string;
  cashierName: string;
  userRole?: string;
  actorUserId?: string;
  pendingTransfers: any[];
  isWomenTheme?: boolean;
  onRefreshPos: () => Promise<void>;
  onToast: (type: "success" | "error" | "info", msg: string) => void;
}

export default function BranchWarehouseModal({
  isOpen,
  onClose,
  branchId,
  branchName,
  cashierName,
  userRole,
  actorUserId,
  pendingTransfers,
  isWomenTheme = false,
  onRefreshPos,
  onToast,
}: BranchWarehouseModalProps) {
  const canEditBranchInventory = isBigFourRole(userRole);
  const [tab, setTab] = useState<"stock" | "opening" | "incoming">(
    pendingTransfers.length > 0 ? "incoming" : "stock"
  );
  const [branchProducts, setBranchProducts] = useState<any[]>([]);
  const [centralCatalog, setCentralCatalog] = useState<any[]>([]);
  const [completedTransfers, setCompletedTransfers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQ, setSearchQ] = useState("");
  const [usageFilter, setUsageFilter] = useState<"ALL" | "RETAIL" | "CONSUMABLE" | "GENERAL">("ALL");

  // Big Four Inline Edit / Cost Pricing State for existing branch items
  const [editingBranchItem, setEditingBranchItem] = useState<any>(null);
  const [editItemForm, setEditItemForm] = useState({
    nameAr: "",
    usageType: "RETAIL" as "RETAIL" | "CONSUMABLE" | "GENERAL",
    stockQty: "0",
    price: "0",
    costPrice: "0",
    minStockAlert: "5",
  });
  const [savingEditItem, setSavingEditItem] = useState(false);

  // Incoming transfer checklist
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [confirming, setConfirming] = useState(false);

  // Branch Opening Balance Form (Barcode-first fixed SKU)
  const [barcodeInput, setBarcodeInput] = useState("");
  const [barcodeLookupMsg, setBarcodeLookupMsg] = useState("");
  const [matchedMaster, setMatchedMaster] = useState<any>(null);
  const [openingForm, setOpeningForm] = useState({
    nameAr: "",
    category: "STYLING",
    usageType: "RETAIL" as "RETAIL" | "CONSUMABLE" | "GENERAL",
    unit: "قطعة",
    barcodeType: "AUTO" as "AUTO" | "EXISTING",
    price: "150",
    costPrice: "80",
    quantity: "10",
    minStockAlert: "5",
    notes: "",
  });
  const [savingOpening, setSavingOpening] = useState(false);
  const openingQtyRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      loadBranchWarehouse();
      const map: Record<string, boolean> = {};
      pendingTransfers.forEach((t) => {
        map[t.id] = true;
      });
      setSelectedIds(map);
    }
  }, [isOpen, branchId]);

  async function loadBranchWarehouse() {
    if (!branchId || branchId === "ALL") return;
    setLoading(true);
    try {
      const [allStockRes, trfRes] = await Promise.all([
        fetch("/api/warehouse?action=get_stock&branchId=ALL&usageType=ALL"),
        fetch(`/api/warehouse?action=get_transfers&branchId=${encodeURIComponent(branchId)}&status=COMPLETED`),
      ]);
      const [stockData, trfData] = await Promise.all([allStockRes.json(), trfRes.json()]);
      if (stockData.success) {
        const all = stockData.products || [];
        setBranchProducts(all.filter((p: any) => p.branchId === branchId));
        setCentralCatalog(all.filter((p: any) => !p.branchId));
      }
      if (trfData.success) {
        setCompletedTransfers(trfData.transfers || []);
      }
    } catch {
      onToast("error", "تعذر تحميل بيانات مخزن الفرع");
    } finally {
      setLoading(false);
    }
  }

  async function handleBarcodeLookup(rawCode?: string) {
    const code = (rawCode !== undefined ? rawCode : barcodeInput).trim();
    if (!code) return;
    try {
      const res = await fetch(
        `/api/warehouse?action=lookup_barcode&barcode=${encodeURIComponent(code)}`
      );
      const data = await res.json();
      if (data.success && data.found && data.master) {
        const m = data.master;
        setMatchedMaster(m);
        setBarcodeLookupMsg(
          `✅ باركود ثابت مسجل: "${m.nameAr}" (${
            m.usageType === "CONSUMABLE" ? "خامة تشغيل" : m.usageType === "GENERAL" ? "عام: بيع+خامة" : "منتج بيع"
          })`
        );
        setOpeningForm({
          nameAr: m.nameAr,
          category: m.category || "STYLING",
          usageType:
            m.usageType === "CONSUMABLE" ? "CONSUMABLE" : m.usageType === "GENERAL" ? "GENERAL" : "RETAIL",
          unit: m.unit || "قطعة",
          barcodeType: m.barcodeType === "EXISTING" ? "EXISTING" : "AUTO",
          price: String(m.price || 0),
          costPrice: String(m.costPrice || 0),
          quantity: "10",
          minStockAlert: String(m.minStockAlert || 5),
          notes: "",
        });
        setTimeout(() => openingQtyRef.current?.focus(), 60);
      } else {
        setMatchedMaster(null);
        setBarcodeLookupMsg(
          "🆕 باركود جديد — أدخل الاسم والسعر والكمية ليتم اعتماده كباركود ثابت بكل الفروع"
        );
        setOpeningForm((prev) => ({ ...prev, barcodeType: "EXISTING" }));
      }
    } catch {}
  }

  async function handleSubmitOpening(e: React.FormEvent) {
    e.preventDefault();
    if (!branchId || branchId === "ALL") {
      onToast("error", "اختر الفرع أولاً من الترويسة");
      return;
    }
    setSavingOpening(true);
    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "branch_opening_stock",
          branchId,
          barcode: barcodeInput.trim() || undefined,
          barcodeType: barcodeInput.trim() ? "EXISTING" : openingForm.barcodeType,
          nameAr: openingForm.nameAr,
          category: openingForm.category,
          usageType: openingForm.usageType,
          unit: openingForm.unit,
          price: Number(openingForm.price || 0),
          costPrice: Number(openingForm.costPrice || 0),
          quantity: Number(openingForm.quantity || 0),
          minStockAlert: Number(openingForm.minStockAlert || 5),
          recordedBy: cashierName,
          callerRole: userRole,
          actorUserId,
          notes: openingForm.notes,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast("success", data.message || "تم تسجيل رصيد الفرع بنجاح");
        setBarcodeInput("");
        setBarcodeLookupMsg("");
        setMatchedMaster(null);
        setOpeningForm((p) => ({ ...p, nameAr: "", quantity: "10", notes: "" }));
        await loadBranchWarehouse();
        await onRefreshPos();
        setTab("stock");
      } else {
        onToast("error", data.error || "تعذر تسجيل الرصيد");
      }
    } catch {
      onToast("error", "خطأ في الاتصال بالخادم");
    } finally {
      setSavingOpening(false);
    }
  }

  async function handleQuickConsume(prod: any) {
    if (prod.stockQty <= 0) {
      onToast("error", "لا يوجد رصيد متاح بالفرع للصرف");
      return;
    }
    const res = await fetch("/api/warehouse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "consume_material",
        productId: prod.id,
        branchId,
        quantity: 1,
        type: prod.usageType === "CONSUMABLE" ? "OPEN_STATION_BOTTLE" : "MANUAL_DEPLETION",
        serviceName: `صرف تشغيل مباشر بواسطة ${cashierName}`,
      }),
    });
    const data = await res.json();
    if (data.success) {
      onToast("success", `تم صرف 1 ${prod.unit || "قطعة"} من (${prod.nameAr})`);
      await loadBranchWarehouse();
      await onRefreshPos();
    } else {
      onToast("error", data.error || "تعذر تسجيل الصرف");
    }
  }

  function handleOpenEditBranchItem(prod: any) {
    if (!canEditBranchInventory) {
      onToast("error", "غير مصرح: تعديل الأصناف أو الأرصدة وتسعير التكلفة للأربعة الكبار فقط 🔒");
      return;
    }
    setEditingBranchItem(prod);
    setEditItemForm({
      nameAr: prod.nameAr || "",
      usageType: (prod.usageType || "RETAIL") as "RETAIL" | "CONSUMABLE" | "GENERAL",
      stockQty: String(prod.stockQty ?? 0),
      price: String(prod.price ?? 0),
      costPrice: String(prod.costPrice ?? 0),
      minStockAlert: String(prod.minStockAlert ?? 5),
    });
  }

  async function handleSaveBranchEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBranchItem || !canEditBranchInventory) return;
    setSavingEditItem(true);
    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_product",
          id: editingBranchItem.id,
          branchId,
          nameAr: editItemForm.nameAr.trim(),
          category: editingBranchItem.category || "STYLING",
          usageType: editItemForm.usageType,
          unit: editingBranchItem.unit || "قطعة",
          barcode: editingBranchItem.barcode || undefined,
          barcodeType: editingBranchItem.barcodeType || "AUTO",
          stockQty: Number(editItemForm.stockQty || 0),
          centralStockQty: editingBranchItem.centralStockQty || 0,
          price: Number(editItemForm.price || 0),
          costPrice: Number(editItemForm.costPrice || 0),
          minStockAlert: Number(editItemForm.minStockAlert || 5),
          callerRole: userRole,
          actorUserId,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast("success", `✅ تم تحديث (${editItemForm.nameAr}) وسعر التكلفة بنجاح`);
        setEditingBranchItem(null);
        await loadBranchWarehouse();
        await onRefreshPos();
      } else {
        onToast("error", data.error || "تعذر حفظ التعديل");
      }
    } catch {
      onToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSavingEditItem(false);
    }
  }

  async function handleConfirmIncoming() {
    const ids = pendingTransfers.filter((t) => selectedIds[t.id]).map((t) => t.id);
    if (ids.length === 0) {
      onToast("error", "حدد صنفاً واحداً على الأقل للاستلام");
      return;
    }
    setConfirming(true);
    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_branch_receipt",
          transferIds: ids,
          branchId,
          receivedBy: cashierName,
        }),
      });
      const data = await res.json();
      if (data.success) {
        onToast("success", data.message || "تم تأكيد الاستلام وإضافة الأرصدة للفرع");
        await loadBranchWarehouse();
        await onRefreshPos();
        setTab("stock");
      } else {
        onToast("error", data.error || "تعذر تأكيد الاستلام");
      }
    } finally {
      setConfirming(false);
    }
  }

  if (!isOpen) return null;

  const filteredBranchStock = branchProducts.filter((p) => {
    const matchUsage = usageFilter === "ALL" || p.usageType === usageFilter;
    const q = searchQ.trim().toLowerCase();
    const matchText =
      !q ||
      p.nameAr?.toLowerCase().includes(q) ||
      (p.barcode || "").toLowerCase().includes(q);
    return matchUsage && matchText;
  });

  const lowStockCount = branchProducts.filter((p) => p.stockQty <= p.minStockAlert).length;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 no-print"
      dir="rtl"
    >
      <div className="w-full max-w-4xl bg-[#11111a] border border-emerald-500/35 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-emerald-500/10 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                مخزن فرع ({branchName}) — الأرصدة والجرد والاستلام
              </h3>
              <p className="text-[11px] text-slate-400">
                متابعة منتجات البيع وخامات التشغيل بالفرع • أي باركود ثابت موحد على مستوى الفروع والمخزن العام
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadBranchWarehouse}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              title="تحديث أرصدة الفرع"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 pt-3 border-b border-white/10 flex flex-wrap gap-2 bg-black/30 pb-3">
          <button
            type="button"
            onClick={() => setTab("stock")}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
              tab === "stock"
                ? "bg-emerald-500 text-slate-950"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <Package className="w-4 h-4" />
            <span>أرصدة مخزن الفرع ({branchProducts.length})</span>
            {lowStockCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
                {lowStockCount} حرج
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab("opening")}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
              tab === "opening"
                ? "bg-amber-500 text-slate-950"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>جرد أول المدة / إضافة بالباركود للفرع</span>
          </button>

          <button
            type="button"
            onClick={() => setTab("incoming")}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer transition ${
              tab === "incoming"
                ? "bg-sky-500 text-slate-950"
                : "bg-white/5 text-slate-300 hover:bg-white/10"
            }`}
          >
            <Truck className="w-4 h-4" />
            <span>تحويلات المخزن العام ({pendingTransfers.length} معلق)</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {tab === "stock" && (
            <>
              <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center justify-between">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="امسح الباركود بالإسكانر أو ابحث باسم الصنف بالفرع..."
                    className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-black/60 border border-white/15 text-xs text-white focus:border-emerald-400 outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "ALL", label: `الكل (${branchProducts.length})` },
                    { id: "RETAIL", label: "منتجات بيع 🛍️" },
                    { id: "CONSUMABLE", label: "خامات تشغيل ✂️" },
                    { id: "GENERAL", label: "عام: بيع+خامة 🔄" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setUsageFilter(f.id as any)}
                      className={`px-3 py-2 rounded-xl text-[11px] font-black cursor-pointer ${
                        usageFilter === f.id
                          ? "bg-emerald-500 text-slate-950"
                          : "bg-white/5 text-slate-300"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {!canEditBranchInventory ? (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-2 text-[11px] font-bold text-amber-200">
                  <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    تعديل أصناف المخزن أو تغيير الأرصدة وتسعير التكلفة بأي فرع مقفول ومصرح به للأربعة الكبار فقط 🔒
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2 text-[11px] font-bold text-emerald-200">
                  <Edit className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    صلاحية الأربعة الكبار مفعّلة: يمكنك تعديل الأرصدة والأسعار واستكمال أسعار التكلفة لأي صنف بالفرع مباشرة.
                  </span>
                </div>
              )}

              {editingBranchItem && canEditBranchInventory && (
                <form
                  onSubmit={handleSaveBranchEdit}
                  className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/40 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                      <Edit className="w-4 h-4" />
                      <span>تعديل صنف الفرع وتسعير التكلفة: {editingBranchItem.nameAr}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingBranchItem(null)}
                      className="text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      ✕ إلغاء
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                    <div className="sm:col-span-2">
                      <label className="text-[10px] text-slate-300 font-bold block mb-1">اسم الصنف</label>
                      <input
                        required
                        value={editItemForm.nameAr}
                        onChange={(e) => setEditItemForm({ ...editItemForm, nameAr: e.target.value })}
                        className="w-full py-1.5 px-2.5 rounded-lg bg-black/70 border border-white/15 text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-300 font-bold block mb-1">التصنيف</label>
                      <select
                        value={editItemForm.usageType}
                        onChange={(e) => setEditItemForm({ ...editItemForm, usageType: e.target.value as any })}
                        className="w-full py-1.5 px-2 rounded-lg bg-black/70 border border-white/15 text-white"
                      >
                        <option value="RETAIL">بيع للعملاء</option>
                        <option value="CONSUMABLE">خامة تشغيل</option>
                        <option value="GENERAL">عام (بيع+خامة)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-300 font-bold block mb-1">الرصيد بالفرع</label>
                      <input
                        type="number"
                        min={0}
                        value={editItemForm.stockQty}
                        onChange={(e) => setEditItemForm({ ...editItemForm, stockQty: e.target.value })}
                        className="w-full py-1.5 px-2 rounded-lg bg-black/70 border border-white/15 text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-300 font-bold block mb-1">سعر البيع</label>
                      <input
                        type="number"
                        min={0}
                        value={editItemForm.price}
                        onChange={(e) => setEditItemForm({ ...editItemForm, price: e.target.value })}
                        className="w-full py-1.5 px-2 rounded-lg bg-black/70 border border-white/15 text-amber-300 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-emerald-300 font-bold block mb-1">سعر التكلفة</label>
                      <input
                        type="number"
                        min={0}
                        value={editItemForm.costPrice}
                        onChange={(e) => setEditItemForm({ ...editItemForm, costPrice: e.target.value })}
                        className="w-full py-1.5 px-2 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-mono font-bold"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingEditItem}
                      className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingEditItem ? "جاري الحفظ..." : "حفظ التعديلات وتسعير التكلفة"}</span>
                    </button>
                  </div>
                </form>
              )}

              {filteredBranchStock.length === 0 ? (
                <div className="p-10 rounded-2xl border border-dashed border-white/15 text-center space-y-3">
                  <Package className="w-10 h-10 text-slate-600 mx-auto" />
                  <div className="text-sm font-black text-slate-300">
                    لا توجد أرصدة مسجلة في مخزن هذا الفرع حالياً
                  </div>
                  <p className="text-xs text-slate-500">
                    يمكنك إضافة أرصدة أول المدة بالباركود الآن أو استلام شحنات من المخزن المركزي.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab("opening")}
                    className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    + تسجيل رصيد أول المدة للفرع الآن
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-white/10">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-black/60 text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="p-3">الصنف</th>
                        <th className="p-3">الباركود الثابت</th>
                        <th className="p-3">النوع</th>
                        <th className="p-3">الرصيد بالفرع</th>
                        <th className="p-3">السعر / التكلفة</th>
                        <th className="p-3">إجراء سريع / تعديل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {filteredBranchStock.map((p) => {
                        const isLow = p.stockQty <= p.minStockAlert;
                        return (
                          <tr key={p.id} className="hover:bg-white/[0.03]">
                            <td className="p-3 font-bold text-white">{p.nameAr}</td>
                            <td className="p-3 font-mono text-amber-300">{p.barcode || "-"}</td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black inline-flex items-center gap-1 ${
                                  p.usageType === "CONSUMABLE"
                                    ? "bg-sky-500/20 text-sky-300"
                                    : p.usageType === "GENERAL"
                                    ? "bg-purple-500/20 text-purple-300"
                                    : "bg-emerald-500/20 text-emerald-300"
                                }`}
                              >
                                {p.usageType === "CONSUMABLE" ? (
                                  <>
                                    <Scissors className="w-3 h-3" /> خامة تشغيل
                                  </>
                                ) : p.usageType === "GENERAL" ? (
                                  <>
                                    <span>🔄 عام (بيع+خامة)</span>
                                  </>
                                ) : (
                                  <>
                                    <ShoppingBag className="w-3 h-3" /> بيع عملاء
                                  </>
                                )}
                              </span>
                            </td>
                            <td className="p-3">
                              <span
                                className={`font-mono font-black px-2 py-0.5 rounded-lg ${
                                  isLow
                                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                    : "bg-white/10 text-white"
                                }`}
                              >
                                {p.stockQty} {p.unit || "قطعة"}
                                {isLow && " ⚠️"}
                              </span>
                            </td>
                            <td className="p-3 font-mono font-bold text-emerald-300">
                              <div>{p.price} ج.م</div>
                              <div className="text-[10px] text-slate-400">
                                تكلفة: {p.costPrice ? `${p.costPrice} ج.م` : "لاحقاً"}
                              </div>
                            </td>
                            <td className="p-3">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {(p.usageType === "CONSUMABLE" || p.usageType === "GENERAL") && (
                                  <button
                                    type="button"
                                    disabled={p.stockQty <= 0}
                                    onClick={() => handleQuickConsume(p)}
                                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-black cursor-pointer disabled:opacity-40"
                                  >
                                    -1 صرف للعمل
                                  </button>
                                )}
                                {canEditBranchInventory ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditBranchItem(p)}
                                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                    title="تعديل الصنف / تسعير التكلفة (الأربعة الكبار)"
                                  >
                                    <Edit className="w-3 h-3 text-amber-300" />
                                    <span>تعديل</span>
                                  </button>
                                ) : (
                                  p.usageType === "RETAIL" && (
                                    <span className="text-[10px] text-slate-400 inline-flex items-center gap-1">
                                      <Lock className="w-3 h-3 text-slate-500" /> متاح للبيع
                                    </span>
                                  )
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}

          {tab === "opening" && (
            <form onSubmit={handleSubmitOpening} className="space-y-4">
              {/* Persistent Barcode Scanner */}
              <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2 text-amber-300 font-black text-xs">
                    <Barcode className="w-4 h-4" />
                    <span>1) امسح الباركود بالإسكانر (أو اختر صنفاً موجوداً بالكتالوج):</span>
                  </div>
                  <span className="text-[10px] text-amber-200/80">
                    نفس الباركود يظل ثابتاً لنفس الصنف في كل الفروع والمخزن المركزي
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleBarcodeLookup();
                      }
                    }}
                    placeholder="وجه مسدس الباركود هنا واضغط Enter أو اكتب الباركود..."
                    className="flex-1 py-2.5 px-3 rounded-xl bg-black/70 border border-amber-400/40 text-white font-mono text-xs outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleBarcodeLookup()}
                    className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs cursor-pointer"
                  >
                    فحص الباركود
                  </button>
                </div>

                {centralCatalog.length > 0 && (
                  <div className="pt-1">
                    <select
                      value={matchedMaster?.id || ""}
                      onChange={(e) => {
                        const found = centralCatalog.find((c) => c.id === e.target.value);
                        if (found) {
                          setBarcodeInput(found.barcode || "");
                          if (found.barcode) {
                            handleBarcodeLookup(found.barcode);
                          } else {
                            setMatchedMaster(found);
                            setOpeningForm({
                              nameAr: found.nameAr,
                              category: found.category || "STYLING",
                              usageType: found.usageType || "RETAIL",
                              unit: found.unit || "قطعة",
                              barcodeType: found.barcodeType || "AUTO",
                              price: String(found.price || 0),
                              costPrice: String(found.costPrice || 0),
                              quantity: "10",
                              minStockAlert: String(found.minStockAlert || 5),
                              notes: "",
                            });
                          }
                        }
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-xs text-slate-200"
                    >
                      <option value="">— أو اختر سريعاً من الأصناف المعرفة بالكتالوج العام ({centralCatalog.length}) —</option>
                      {centralCatalog.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nameAr} {c.barcode ? `[${c.barcode}]` : ""} — {c.price} ج.م
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {barcodeLookupMsg && (
                  <div className="text-xs font-bold text-emerald-300 bg-black/40 p-2 rounded-xl border border-emerald-500/20">
                    {barcodeLookupMsg}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اسم المنتج / الخامة *</label>
                  <input
                    required
                    value={openingForm.nameAr}
                    onChange={(e) => setOpeningForm({ ...openingForm, nameAr: e.target.value })}
                    placeholder="مثال: كير مرطب / شفرة حلاقة / شمع..."
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">تصنيف الاستخدام *</label>
                  <select
                    value={openingForm.usageType}
                    onChange={(e) =>
                      setOpeningForm({ ...openingForm, usageType: e.target.value as any })
                    }
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  >
                    <option value="RETAIL">بضاعة بيع للعملاء (Retail)</option>
                    <option value="CONSUMABLE">خامة تشغيل واستهلاك (Consumable)</option>
                    <option value="GENERAL">عام — بيع للعملاء + خامة تشغيل (General) 🔄</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوحدة</label>
                  <input
                    value={openingForm.unit}
                    onChange={(e) => setOpeningForm({ ...openingForm, unit: e.target.value })}
                    placeholder="قطعة / عبوة / علبة"
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الكمية المجرودة بالفرع *</label>
                  <input
                    ref={openingQtyRef}
                    required
                    type="number"
                    min={1}
                    value={openingForm.quantity}
                    onChange={(e) => setOpeningForm({ ...openingForm, quantity: e.target.value })}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 font-mono font-black text-sm"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">سعر البيع للعميل (ج.م)</label>
                  <input
                    type="number"
                    min={0}
                    value={openingForm.price}
                    onChange={(e) => setOpeningForm({ ...openingForm, price: e.target.value })}
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    تكلفة الشراء للوحدة (ج.م) <span className="text-[10px] text-slate-400 font-normal">(اختياري حالياً)</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={openingForm.costPrice}
                    onChange={(e) => setOpeningForm({ ...openingForm, costPrice: e.target.value })}
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/15 text-white font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingOpening}
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <ArrowDownToLine className="w-4 h-4" />
                <span>
                  {savingOpening
                    ? "جاري الحفظ..."
                    : `اعتماد وإضافة لرصيد فرع (${branchName}) ✅`}
                </span>
              </button>
            </form>
          )}

          {tab === "incoming" && (
            <div className="space-y-4">
              {pendingTransfers.length === 0 ? (
                <div className="p-8 rounded-2xl bg-black/30 border border-white/10 text-center text-xs text-slate-400 font-bold">
                  لا توجد شحنات معلقة للاستلام حالياً من المخزن العام
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/35 space-y-3">
                  <div className="text-xs font-black text-emerald-300">
                    شحنات مرسلة بانتظار تأكيد استلام الفرع ({pendingTransfers.length}):
                  </div>
                  <div className="space-y-2">
                    {pendingTransfers.map((trf) => (
                      <label
                        key={trf.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-black/50 border border-white/10 cursor-pointer"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={Boolean(selectedIds[trf.id])}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [trf.id]: e.target.checked,
                              }))
                            }
                            className="w-4 h-4 accent-emerald-500"
                          />
                          <div>
                            <div className="text-xs font-black text-white">
                              {trf.product?.nameAr}
                            </div>
                            <div className="text-[10px] font-mono text-amber-300">
                              #{trf.transferNumber} • باركود: {trf.product?.barcode || "-"}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono font-black text-emerald-300 text-sm">
                          +{trf.quantity} {trf.product?.unit || "قطعة"}
                        </span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={handleConfirmIncoming}
                    className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {confirming ? "جاري التأكيد..." : "تمام — تأكيد استلام الأصناف وإضافتها لرصيد الفرع ✅"}
                    </span>
                  </button>
                </div>
              )}

              {completedTransfers.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-black text-slate-400">
                    أحدث الشحنات المستلمة بالفرع:
                  </div>
                  <div className="divide-y divide-white/5 rounded-2xl border border-white/10 bg-black/30">
                    {completedTransfers.slice(0, 10).map((t) => (
                      <div key={t.id} className="p-3 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-white">{t.product?.nameAr}</span>{" "}
                          <span className="text-[10px] font-mono text-slate-400">
                            (#{t.transferNumber})
                          </span>
                          <div className="text-[10px] text-slate-500">
                            استلمها: {t.receivedBy || "-"}
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-400">
                          +{t.quantity} {t.product?.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
