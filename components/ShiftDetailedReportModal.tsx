"use client";

import React, { useState, useMemo } from "react";
import {
  FileText,
  Printer,
  Download,
  Archive,
  X,
  Scissors,
  FlaskConical,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

interface ShiftDetailedReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  openShift: any;
  liveStats: any;
  archivedShifts: any[];
  branchName: string;
  cashierName: string;
  handedTo: string;
  notes: string;
  actualCash: number;
}

export function buildShiftDetailedHtmlReport(ctx: {
  shiftNumber: string | number;
  branchName: string;
  cashierDisplay: string;
  handedToDisplay: string;
  openTimeStr: string;
  closeTimeStr: string;
  servicesRev: number;
  retailRev: number;
  discountsVal: number;
  tipsVal: number;
  netVal: number;
  cashVal: number;
  visaVal: number;
  instapayVal: number;
  vodafoneVal: number;
  advancesVal: number;
  expensesVal: number;
  expectedCashVal: number;
  actualCashVal: number;
  notes: string;
  servicesBreakdown: any[];
  recipeComparison: any[];
  autoPrint?: boolean;
}) {
  const svcRows =
    ctx.servicesBreakdown.length > 0
      ? ctx.servicesBreakdown
          .map(
            (s) => `
          <tr>
            <td>${s.nameAr}</td>
            <td style="text-align: center; font-family: monospace; font-weight: bold;">${s.count}</td>
            <td style="text-align: left; font-family: monospace;">${s.totalRevenue} ج.م</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="3" style="text-align:center;color:#666;">لا توجد خدمات منفذة مسجلة في هذه الوردية</td></tr>`;

  const matRows =
    ctx.recipeComparison.length > 0
      ? ctx.recipeComparison
          .map((m) => {
            const diffColor =
              m.variance === 0 ? "#0f766e" : m.variance < 0 ? "#b91c1c" : "#b45309";
            const statusTxt =
              m.variance === 0
                ? "مطابق 100%"
                : m.variance > 0
                ? `صرف زائد (+${m.variance})`
                : `نقص خصم (${m.variance})`;
            return `
          <tr>
            <td>${m.nameAr}<br/><small style="color:#666;">${(m.sources || []).join("، ")}</small></td>
            <td style="text-align: center; font-family: monospace;">${m.expectedQty} ${m.unit}</td>
            <td style="text-align: center; font-family: monospace; font-weight: bold;">${m.actualQty} ${m.unit}</td>
            <td style="text-align: left; font-weight: bold; color: ${diffColor};">${statusTxt}</td>
          </tr>`;
          })
          .join("")
      : `<tr><td colspan="4" style="text-align:center;color:#666;">لا توجد خامات مستهلكة مسجلة أو محددة بالريسبي</td></tr>`;

  return `<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8" />
  <title>تقرير تقفيل الوردية التفصيلي #${ctx.shiftNumber}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 14mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, Tahoma, Arial, sans-serif; color: #111; background: #fff; padding: 10mm; font-size: 12.5px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2.5px solid #d4af37; padding-bottom: 10px; margin-bottom: 14px; }
    .title { font-size: 19px; font-weight: 900; }
    .badge { display: inline-block; padding: 4px 12px; background: #fdf6e2; border: 1px solid #d4af37; border-radius: 8px; font-weight: bold; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 14px; }
    .card { border: 1px solid #ddd; border-radius: 10px; padding: 10px; background: #fafafa; }
    h3.sec { font-size: 13.5px; font-weight: 900; margin: 14px 0 6px; color: #111; border-right: 4px solid #d4af37; padding-right: 8px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; font-size: 12px; }
    th { background: #1a1a24; color: #fff; padding: 7px 8px; text-align: right; }
    td { border: 1px solid #ddd; padding: 7px 8px; }
    .stamps { display: flex; justify-content: space-between; margin-top: 26px; }
    .stamp-box { width: 31%; border: 1px dashed #666; border-radius: 10px; padding: 10px; text-align: center; min-height: 78px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="title">مجموعة صالونات وسبا وعيادات الباشا VIP 👑</div>
      <div style="font-weight: bold; font-size: 13.5px; color: #555;">تقرير إقفال الوردية التفصيلي والرقابة على الخامات والخدمات</div>
      <div style="font-size: 11.5px; color: #777;">${ctx.branchName}</div>
    </div>
    <div style="text-align: left;">
      <div class="badge">وردية #${ctx.shiftNumber}</div>
      <div style="font-size: 11px; margin-top: 4px; font-family: monospace;">${new Date().toLocaleDateString("ar-EG")}</div>
    </div>
  </div>

  <div class="grid">
    <div class="card">
      <div>الكاشير المسؤول: <strong>${ctx.cashierDisplay}</strong></div>
      <div>المستلم المعتمد: <strong>${ctx.handedToDisplay}</strong></div>
      <div>بدء الوردية: <span style="font-family: monospace;">${ctx.openTimeStr}</span></div>
      <div>إقفال الوردية: <span style="font-family: monospace;">${ctx.closeTimeStr}</span></div>
    </div>
    <div class="card">
      <div>صافي الإيراد المحقق: <strong>${ctx.netVal} ج.م</strong></div>
      <div>نقدية الكاش المتوقعة: <strong>${ctx.expectedCashVal} ج.م</strong></div>
      <div>النقدية الفعلية المسلمة: <strong style="color:#008000;font-size:14px;">${ctx.actualCashVal} ج.م</strong></div>
      <div>ملاحظات: <em>${ctx.notes || "لا توجد ملاحظات"}</em></div>
    </div>
  </div>

  <h3 class="sec">1) الملخص المالي ووسائل الدفع</h3>
  <table>
    <thead><tr><th>البند</th><th style="text-align:center;">البيان</th><th style="text-align:left;">المبلغ</th></tr></thead>
    <tbody>
      <tr><td>إيراد الخدمات والحلاقة والسبا</td><td style="text-align:center;">إجمالي الخدمات</td><td style="text-align:left;font-family:monospace;font-weight:bold;">${ctx.servicesRev} ج.م</td></tr>
      <tr><td>إيراد مبيعات المنتجات (Retail)</td><td style="text-align:center;">مبيعات</td><td style="text-align:left;font-family:monospace;font-weight:bold;">${ctx.retailRev} ج.م</td></tr>
      <tr><td>الخصومات المصرح بها</td><td style="text-align:center;">خصم</td><td style="text-align:left;font-family:monospace;color:#b00;">-${ctx.discountsVal} ج.م</td></tr>
      <tr><td>الإكرامية</td><td style="text-align:center;">خدمة</td><td style="text-align:left;font-family:monospace;">+${ctx.tipsVal} ج.م</td></tr>
      <tr style="background:#fdf6e2;font-weight:bold;"><td>صافي الدخل</td><td style="text-align:center;">كاش: ${ctx.cashVal} | فيزا: ${ctx.visaVal} | انستا: ${ctx.instapayVal} | محفظة: ${ctx.vodafoneVal}</td><td style="text-align:left;font-family:monospace;">${ctx.netVal} ج.م</td></tr>
      <tr><td>سلف ومصروفات من الدرج</td><td style="text-align:center;">خصم نقدي</td><td style="text-align:left;font-family:monospace;color:#b00;">-${ctx.advancesVal + ctx.expensesVal} ج.م</td></tr>
    </tbody>
  </table>

  <h3 class="sec">2) تفصيل الخدمات المنفذة في الوردية (Service Count Breakdown)</h3>
  <table>
    <thead><tr><th>اسم الخدمة</th><th style="text-align:center;">العدد المنفذ</th><th style="text-align:left;">إجمالي الإيراد</th></tr></thead>
    <tbody>${svcRows}</tbody>
  </table>

  <h3 class="sec">3) مطابقة الخامات المستهلكة مع الخدمات المنفذة (الرقابة الصارمة)</h3>
  <table>
    <thead><tr><th>الخامة والخدمات المرتبطة</th><th style="text-align:center;">المفترض (حسب الريسبي)</th><th style="text-align:center;">المخصوم فعلياً</th><th style="text-align:left;">حالة الرقابة</th></tr></thead>
    <tbody>${matRows}</tbody>
  </table>

  <div class="stamps">
    <div class="stamp-box"><div>توقيع الكاشير المسلّم</div><div style="margin-top:24px;font-weight:bold;">${ctx.cashierDisplay}</div></div>
    <div class="stamp-box"><div>توقيع المستلم المعتمد</div><div style="margin-top:24px;font-weight:bold;">${ctx.handedToDisplay}</div></div>
    <div class="stamp-box"><div>اعتماد الإدارة العليا</div><div style="margin-top:24px;font-weight:bold;color:#b8860b;">مجموعة الباشا VIP 👑</div></div>
  </div>
  ${ctx.autoPrint ? `<script>window.onload = function(){ window.print(); setTimeout(function(){ window.close(); }, 350); };</script>` : ""}
</body>
</html>`;
}

export default function ShiftDetailedReportModal({
  isOpen,
  onClose,
  openShift,
  liveStats,
  archivedShifts,
  branchName,
  cashierName,
  handedTo,
  notes,
  actualCash,
}: ShiftDetailedReportModalProps) {
  const [selectedShiftId, setSelectedShiftId] = useState<string>("CURRENT");

  const activeContext = useMemo(() => {
    if (selectedShiftId === "CURRENT") {
      const openTimeStr = openShift?.openedAt
        ? new Date(openShift.openedAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })
        : "الآن";
      return {
        shiftNumber: openShift?.shiftNumber || "الجارية",
        branchName,
        cashierDisplay: openShift?.cashierName || cashierName,
        handedToDisplay: handedTo || "المالك (Maestro)",
        openTimeStr,
        closeTimeStr: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }),
        servicesRev: liveStats?.servicesTotal || 0,
        retailRev: liveStats?.retailTotal || 0,
        discountsVal: liveStats?.discountsTotal || 0,
        tipsVal: liveStats?.tipsTotal || 0,
        netVal: liveStats?.totalRevenue || 0,
        cashVal: liveStats?.cashCollected || 0,
        visaVal: liveStats?.visaCollected || 0,
        instapayVal: liveStats?.instapayCollected || 0,
        vodafoneVal: liveStats?.vodafoneCollected || 0,
        advancesVal: liveStats?.advancesPayouts || 0,
        expensesVal: liveStats?.expensesTotal || 0,
        expectedCashVal: liveStats?.expectedCash || 0,
        actualCashVal: actualCash || liveStats?.expectedCash || 0,
        notes,
        servicesBreakdown: liveStats?.servicesBreakdown || [],
        recipeComparison: liveStats?.recipeComparison || [],
      };
    }

    const arch = (archivedShifts || []).find((s) => s.id === selectedShiftId);
    let snap: any = {};
    try {
      snap = arch?.detailedSnapshot ? JSON.parse(arch.detailedSnapshot) : {};
    } catch {}
    return {
      shiftNumber: arch?.shiftNumber || "-",
      branchName: arch?.branch?.name || branchName,
      cashierDisplay: arch?.cashierName || "-",
      handedToDisplay: arch?.handedTo || "-",
      openTimeStr: arch?.openedAt
        ? new Date(arch.openedAt).toLocaleString("ar-EG")
        : "-",
      closeTimeStr: arch?.closedAt
        ? new Date(arch.closedAt).toLocaleString("ar-EG")
        : "-",
      servicesRev: arch?.servicesTotal || 0,
      retailRev: arch?.retailTotal || 0,
      discountsVal: snap?.discountsTotal || 0,
      tipsVal: snap?.tipsTotal || 0,
      netVal: (arch?.servicesTotal || 0) + (arch?.retailTotal || 0),
      cashVal: arch?.cashCollected || 0,
      visaVal: arch?.visaCollected || 0,
      instapayVal: arch?.instapayCollected || 0,
      vodafoneVal: arch?.vodafoneCollected || 0,
      advancesVal: arch?.advancesPayouts || 0,
      expensesVal: arch?.expensesTotal || 0,
      expectedCashVal: arch?.expectedCash || 0,
      actualCashVal: arch?.actualCash || 0,
      notes: arch?.notes || "",
      servicesBreakdown: snap?.servicesBreakdown || [],
      recipeComparison: snap?.recipeComparison || [],
    };
  }, [selectedShiftId, openShift, liveStats, archivedShifts, branchName, cashierName, handedTo, notes, actualCash]);

  if (!isOpen) return null;

  const handlePrint = () => {
    const html = buildShiftDetailedHtmlReport({ ...activeContext, autoPrint: true });
    const win = window.open("", "_blank", "width=900,height=950");
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  const handleSaveArchiveFile = () => {
    const html = buildShiftDetailedHtmlReport({ ...activeContext, autoPrint: false });
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Shift-Audit-${activeContext.shiftNumber}-${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const closedList = (archivedShifts || []).filter((s) => s.status === "CLOSED");

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 no-print"
      dir="rtl"
    >
      <div className="w-full max-w-4xl bg-[#11111a] border border-sky-500/40 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-l from-sky-500/10 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-500/40 flex items-center justify-center text-sky-300">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                معاينة وحفظ التقرير التفصيلي والأرشيف — وردية #{activeContext.shiftNumber}
              </h3>
              <p className="text-[11px] text-slate-400">
                تفصيل كل خدمة منفذة + مطابقة الخامات المستهلكة مع الريسبي + حفظ ومراجعة الأرشيف
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source Switcher (Current Shift vs Archive) */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-black/40 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs">
            <Archive className="w-4 h-4 text-amber-400" />
            <span className="font-bold text-slate-300">تصفح الأرشيف:</span>
            <select
              value={selectedShiftId}
              onChange={(e) => setSelectedShiftId(e.target.value)}
              className="py-1.5 px-3 rounded-xl bg-black/70 border border-white/15 text-xs text-white font-bold"
            >
              <option value="CURRENT">📌 الوردية الحالية (معاينة مباشرة قبل/بعد الإقفال)</option>
              {closedList.map((sh) => (
                <option key={sh.id} value={sh.id}>
                  📁 #{sh.shiftNumber} — {sh.branch?.name || ""} ({sh.cashierName}) —{" "}
                  {sh.closedAt ? new Date(sh.closedAt).toLocaleDateString("ar-EG") : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSaveArchiveFile}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>حفظ نسخة للأرشيف (HTML)</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة التقرير رسمي A4 🖨️</span>
            </button>
          </div>
        </div>

        {/* Live Preview Paper */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-5 bg-[#0c0c13]">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-slate-400 text-[10px]">إيراد الخدمات</div>
              <div className="font-mono font-black text-base text-white mt-0.5">
                {activeContext.servicesRev} ج.م
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-slate-400 text-[10px]">إيراد المنتجات</div>
              <div className="font-mono font-black text-base text-white mt-0.5">
                {activeContext.retailRev} ج.م
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <div className="text-slate-400 text-[10px]">المتوقع بالدرج (كاش)</div>
              <div className="font-mono font-black text-base text-amber-400 mt-0.5">
                {activeContext.expectedCashVal} ج.م
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
              <div className="text-emerald-300 text-[10px]">النقدية الفعلية</div>
              <div className="font-mono font-black text-base text-emerald-300 mt-0.5">
                {activeContext.actualCashVal} ج.م
              </div>
            </div>
          </div>

          {/* Services Breakdown */}
          <div className="p-4 rounded-2xl bg-[#14141e] border border-white/10 space-y-3">
            <h4 className="font-black text-xs sm:text-sm text-amber-300 flex items-center gap-2">
              <Scissors className="w-4 h-4" />
              <span>تفصيل الخدمات المنفذة في الوردية ({activeContext.servicesBreakdown.length} نوع):</span>
            </h4>
            {activeContext.servicesBreakdown.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-4">
                لا توجد خدمات منفذة مسجلة لهذه الوردية بعد
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-right text-xs">
                  <thead className="bg-black/60 text-slate-400">
                    <tr>
                      <th className="p-2.5">الخدمة</th>
                      <th className="p-2.5 text-center">العدد المنفذ</th>
                      <th className="p-2.5 text-left">إجمالي الإيراد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {activeContext.servicesBreakdown.map((row: any, i: number) => (
                      <tr key={i} className="hover:bg-white/[0.03]">
                        <td className="p-2.5 font-bold text-white">{row.nameAr}</td>
                        <td className="p-2.5 text-center font-mono font-black text-amber-300">
                          {row.count}
                        </td>
                        <td className="p-2.5 text-left font-mono font-bold text-emerald-300">
                          {row.totalRevenue} ج.م
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Consumables vs Recipe Comparison */}
          <div className="p-4 rounded-2xl bg-[#14141e] border border-white/10 space-y-3">
            <h4 className="font-black text-xs sm:text-sm text-sky-300 flex items-center gap-2">
              <FlaskConical className="w-4 h-4" />
              <span>مقارنة استهلاك الخامات الفعلي بالمفترض حسب الخدمات:</span>
            </h4>
            {activeContext.recipeComparison.length === 0 ? (
              <div className="text-xs text-slate-500 text-center py-4">
                لم تُستهلك خامات أو لم يتم ربط ريسبي للخدمات المنفذة بعد (يمكن ضبط الريسبي من الإعدادات).
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-white/10">
                <table className="w-full text-right text-xs">
                  <thead className="bg-black/60 text-slate-400">
                    <tr>
                      <th className="p-2.5">الخامة والخدمات المرتبطة</th>
                      <th className="p-2.5 text-center">المفترض (ريسبي)</th>
                      <th className="p-2.5 text-center">المخصوم فعلياً</th>
                      <th className="p-2.5 text-left">المطابقة والرقابة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {activeContext.recipeComparison.map((row: any, i: number) => (
                      <tr key={i} className="hover:bg-white/[0.03]">
                        <td className="p-2.5">
                          <div className="font-bold text-white">{row.nameAr}</div>
                          <div className="text-[10px] text-slate-400">
                            {(row.sources || []).join(" • ")}
                          </div>
                        </td>
                        <td className="p-2.5 text-center font-mono text-slate-200">
                          {row.expectedQty} {row.unit}
                        </td>
                        <td className="p-2.5 text-center font-mono font-black text-white">
                          {row.actualQty} {row.unit}
                        </td>
                        <td className="p-2.5 text-left">
                          {row.variance === 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black">
                              <CheckCircle2 className="w-3 h-3" /> مطابق تماماً
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-black">
                              <AlertTriangle className="w-3 h-3" /> فرق {row.variance > 0 ? `+${row.variance}` : row.variance}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
