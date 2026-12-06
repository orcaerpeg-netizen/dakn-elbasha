"use client";

import React, { useState, useEffect } from "react";
import { FlaskConical, Plus, Trash2, Save, Search, CheckCircle2 } from "lucide-react";

interface RecipeItem {
  productId?: string;
  barcode?: string | null;
  nameAr: string;
  qty: number;
  unit: string;
}

interface ServiceRecipesPanelProps {
  services: any[];
  onRefresh: () => Promise<void>;
  isWomenTheme?: boolean;
}

export default function ServiceRecipesPanel({
  services,
  onRefresh,
  isWomenTheme = false,
}: ServiceRecipesPanelProps) {
  const [products, setProducts] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState("");
  const [selectedService, setSelectedService] = useState<any>(null);
  const [recipeDraft, setRecipeDraft] = useState<RecipeItem[]>([]);
  const [pickedProductId, setPickedProductId] = useState("");
  const [customMatName, setCustomMatName] = useState("");
  const [pickedQty, setPickedQty] = useState("1");
  const [pickedUnit, setPickedUnit] = useState("قطعة");
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    fetch("/api/warehouse?action=get_stock&branchId=ALL&usageType=ALL")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          // Deduplicate catalog products by barcode/name so admin picks cleanly
          const seen = new Set<string>();
          const uniqueList: any[] = [];
          for (const p of d.products || []) {
            const key = p.barcode || p.nameAr;
            if (!seen.has(key)) {
              seen.add(key);
              uniqueList.push(p);
            }
          }
          setProducts(uniqueList);
        }
      })
      .catch(() => {});
  }, []);

  const parseRecipe = (raw?: string | null): RecipeItem[] => {
    if (!raw) return [];
    try {
      const p = typeof raw === "string" ? JSON.parse(raw) : raw;
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  };

  const openEditor = (srv: any) => {
    setSelectedService(srv);
    setRecipeDraft(parseRecipe(srv.materialRecipe));
    setPickedProductId("");
    setCustomMatName("");
    setPickedQty("1");
    setPickedUnit("قطعة");
  };

  const handleAddIngredient = () => {
    const prod = products.find((p) => p.id === pickedProductId);
    const name = prod ? prod.nameAr : customMatName.trim();
    const qtyNum = Math.max(0.01, Number(pickedQty || 1));
    if (!name) return;

    setRecipeDraft((prev) => [
      ...prev,
      {
        productId: prod?.id || undefined,
        barcode: prod?.barcode || null,
        nameAr: name,
        qty: qtyNum,
        unit: prod?.unit || pickedUnit || "قطعة",
      },
    ]);
    setPickedProductId("");
    setCustomMatName("");
    setPickedQty("1");
  };

  const handleSaveRecipe = async () => {
    if (!selectedService) return;
    setSaving(true);
    try {
      const res = await fetch("/api/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedService.id,
          materialRecipe: recipeDraft,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setToastMsg(`✅ تم حفظ ريسبي الخامات لخدمة (${selectedService.nameAr})`);
        setTimeout(() => setToastMsg(""), 3500);
        await onRefresh();
        setSelectedService(data.service);
      }
    } finally {
      setSaving(false);
    }
  };

  const filteredServices = (services || []).filter(
    (s) =>
      !searchQ.trim() ||
      s.nameAr?.toLowerCase().includes(searchQ.trim().toLowerCase()) ||
      s.category?.toLowerCase().includes(searchQ.trim().toLowerCase())
  );

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-400 flex items-center justify-center">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-black text-sm text-white">
              منظومة ريسبي استهلاك الخامات لكل خدمة (Service Material Recipe)
            </h4>
            <p className="text-[11px] text-slate-400">
              حدد الخامات المستهلكة مع كل خدمة (مثلاً: حلاقة شعر ← 1 شفرة + 1 فوطة استخدام واحد) ليتم الخصم الآلي من المخزن ومطابقتها في تقرير الوردية التفصيلي.
            </p>
          </div>
        </div>
        {toastMsg && (
          <div className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black">
            {toastMsg}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Services list */}
        <div className="lg:col-span-6 space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="ابحث عن خدمة لتحديد خاماتها..."
              className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-black/60 border border-white/10 text-xs text-white"
            />
          </div>

          <div className="max-h-[460px] overflow-y-auto space-y-2 pr-1">
            {filteredServices.map((srv) => {
              const rec = parseRecipe(srv.materialRecipe);
              const isSel = selectedService?.id === srv.id;
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => openEditor(srv)}
                  className={`w-full text-right p-3.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${
                    isSel
                      ? isWomenTheme
                        ? "bg-rose-500/15 border-rose-400"
                        : "bg-amber-500/15 border-amber-400"
                      : "bg-[#14141e] border-white/10 hover:border-white/25"
                  }`}
                >
                  <div>
                    <div className="font-black text-xs sm:text-sm text-white">{srv.nameAr}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {srv.category} • {srv.price} ج.م
                    </div>
                  </div>
                  <div className="shrink-0">
                    {rec.length > 0 ? (
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 text-[10px] font-black">
                        {rec.length} خامات محددة ✓
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-full bg-white/5 text-slate-400 text-[10px] font-bold">
                        بدون ريسبي
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recipe Editor */}
        <div className="lg:col-span-6">
          {!selectedService ? (
            <div className="p-10 rounded-3xl bg-[#14141e] border border-white/10 text-center text-xs text-slate-400 space-y-2">
              <FlaskConical className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="font-black text-slate-200">اختر خدمة من القائمة لتعديل الريسبي الخاص بها</div>
            </div>
          ) : (
            <div className="p-5 rounded-3xl bg-[#14141e] border-2 border-amber-500/35 space-y-4">
              <div className="border-b border-white/10 pb-3">
                <span className="text-[10px] text-amber-400 font-bold">تعديل ريسبي خامات الخدمة:</span>
                <h5 className="font-black text-base text-white">{selectedService.nameAr}</h5>
              </div>

              {/* Current Ingredients */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300">
                  الخامات المستهلكة في كل تنفيذ للخدمة ({recipeDraft.length}):
                </div>
                {recipeDraft.length === 0 ? (
                  <div className="p-4 rounded-xl bg-black/40 border border-dashed border-white/10 text-center text-[11px] text-slate-400">
                    لم تتم إضافة خامات بعد لهذه الخدمة
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {recipeDraft.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-black text-white">{item.nameAr}</span>
                          {item.barcode && (
                            <span className="text-[10px] font-mono text-slate-400 mr-2">
                              [{item.barcode}]
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-amber-300">
                            {item.qty} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRecipeDraft((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 rounded-lg bg-rose-500/15 text-rose-400 hover:bg-rose-500/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Ingredient Box */}
              <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-2.5 text-xs">
                <div className="font-bold text-sky-300">+ إضافة خامة للريسبي:</div>
                <select
                  value={pickedProductId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    setPickedProductId(e.target.value);
                    if (p) {
                      setPickedUnit(p.unit || "قطعة");
                      setCustomMatName("");
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-black/70 border border-white/15 text-white"
                >
                  <option value="">— اختر من أصناف المخزن أو اكتب خامة يدوياً بالأسفل —</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} (
                      {p.usageType === "CONSUMABLE"
                        ? "خامة تشغيل"
                        : p.usageType === "GENERAL"
                        ? "عام: بيع+خامة"
                        : "منتج بيع"}
                      ) • {p.unit}
                    </option>
                  ))}
                </select>

                {!pickedProductId && (
                  <input
                    type="text"
                    value={customMatName}
                    onChange={(e) => setCustomMatName(e.target.value)}
                    placeholder="أو اكتب اسم الخامة يدوياً (مثال: فوطة استخدام واحد / شفرة)..."
                    className="w-full py-2 px-3 rounded-xl bg-black/70 border border-white/15 text-white"
                  />
                )}

                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    step="0.05"
                    min="0.01"
                    value={pickedQty}
                    onChange={(e) => setPickedQty(e.target.value)}
                    placeholder="الكمية"
                    className="py-2 px-3 rounded-xl bg-black/70 border border-white/15 text-white font-mono"
                  />
                  <input
                    type="text"
                    value={pickedUnit}
                    onChange={(e) => setPickedUnit(e.target.value)}
                    placeholder="الوحدة"
                    className="py-2 px-3 rounded-xl bg-black/70 border border-white/15 text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    className="py-2 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSaveRecipe}
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving ? (
                  <span>جاري الحفظ...</span>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>حفظ الريسبي واعتماده للخصم الآلي والتقارير</span>
                    <CheckCircle2 className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
