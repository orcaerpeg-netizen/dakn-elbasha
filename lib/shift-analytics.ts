export interface RecipeIngredient {
  productId?: string;
  barcode?: string | null;
  nameAr: string;
  qty: number;
  unit?: string;
}

export interface ServiceBreakdownRow {
  serviceId?: string;
  nameAr: string;
  category?: string;
  count: number;
  unitPrice: number;
  totalRevenue: number;
}

export interface RecipeAuditRow {
  materialKey: string;
  nameAr: string;
  unit: string;
  expectedQty: number;
  actualQty: number;
  variance: number;
  sources: string[];
}

export function parseRecipeJson(raw?: string | null): RecipeIngredient[] {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r: any) => r && (r.nameAr || r.productId || r.barcode) && Number(r.qty || 0) > 0)
      .map((r: any) => ({
        productId: r.productId || undefined,
        barcode: r.barcode || null,
        nameAr: String(r.nameAr || "خامة تشغيل").trim(),
        qty: Number(r.qty || 1),
        unit: r.unit || "قطعة",
      }));
  } catch {
    return [];
  }
}

export function computeShiftDetailedAnalytics(
  completedTickets: any[],
  servicesCatalog: any[],
  consumptionLogs: any[]
) {
  const catalogById = new Map<string, any>();
  const catalogByName = new Map<string, any>();
  for (const s of servicesCatalog || []) {
    if (s.id) catalogById.set(s.id, s);
    if (s.nameAr) catalogByName.set(String(s.nameAr).trim(), s);
  }

  // 1. Services breakdown
  const svcMap = new Map<string, ServiceBreakdownRow>();
  const expectedMap = new Map<
    string,
    { nameAr: string; unit: string; expectedQty: number; sources: Set<string>; aliases: Set<string> }
  >();

  for (const t of completedTickets || []) {
    let list: any[] = [];
    try {
      list = typeof t.services === "string" ? JSON.parse(t.services) : t.services || [];
    } catch {
      list = [];
    }
    if (!Array.isArray(list)) continue;

    for (const item of list) {
      const nameAr = String(item.nameAr || item.name || "خدمة").trim();
      const price = Number(item.price || 0);
      const key = `${item.id || ""}_${nameAr}`;

      const existing = svcMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.totalRevenue += price;
      } else {
        svcMap.set(key, {
          serviceId: item.id || undefined,
          nameAr,
          category: item.category || "",
          count: 1,
          unitPrice: price,
          totalRevenue: price,
        });
      }

      // Match catalog service for material recipe expectation
      const catSvc =
        (item.id && catalogById.get(item.id)) ||
        catalogByName.get(nameAr) ||
        null;

      const recipe = parseRecipeJson(catSvc?.materialRecipe);
      if (recipe.length > 0) {
        for (const ing of recipe) {
          const matKey = ing.barcode || ing.nameAr;
          const cur = expectedMap.get(matKey) || {
            nameAr: ing.nameAr,
            unit: ing.unit || "قطعة",
            expectedQty: 0,
            sources: new Set<string>(),
            aliases: new Set<string>(),
          };
          cur.expectedQty += ing.qty;
          cur.sources.add(nameAr);
          if (ing.productId) cur.aliases.add(ing.productId);
          if (ing.barcode) cur.aliases.add(ing.barcode);
          cur.aliases.add(ing.nameAr);
          expectedMap.set(matKey, cur);
        }
      } else if (
        catSvc?.category === "BEARD" ||
        nameAr.includes("ذقن") ||
        nameAr.includes("دقن") ||
        nameAr.includes("موس")
      ) {
        const matKey = "شفرة حلاقة";
        const cur = expectedMap.get(matKey) || {
          nameAr: "شفرة حلاقة (قاعدة الذقن)",
          unit: "قطعة",
          expectedQty: 0,
          sources: new Set<string>(),
          aliases: new Set<string>(["شفرة", "شفرات", "موس"]),
        };
        cur.expectedQty += 1;
        cur.sources.add(nameAr);
        expectedMap.set(matKey, cur);
      }
    }
  }

  // 2. Actual Consumables Deducted / Logged
  const actualMap = new Map<
    string,
    { productId: string; barcode?: string | null; nameAr: string; unit: string; actualQty: number; reasons: Set<string> }
  >();
  for (const log of consumptionLogs || []) {
    const pName = String(log.product?.nameAr || log.serviceName || "خامة").trim();
    const pBarcode = log.product?.barcode || null;
    const matKey = pBarcode || pName;
    const cur = actualMap.get(matKey) || {
      productId: log.productId,
      barcode: pBarcode,
      nameAr: pName,
      unit: log.unit || log.product?.unit || "قطعة",
      actualQty: 0,
      reasons: new Set<string>(),
    };
    cur.actualQty += Number(log.quantityConsumed || 0);
    if (log.reason) cur.reasons.add(log.reason);
    actualMap.set(matKey, cur);
  }

  // 3. Merge Expected Recipes vs Actual Consumption
  const auditRows: RecipeAuditRow[] = [];
  const matchedActualKeys = new Set<string>();

  for (const [mKey, exp] of expectedMap.entries()) {
    let matchedActualKey: string | null = null;
    if (actualMap.has(mKey)) {
      matchedActualKey = mKey;
    } else {
      for (const [aKey, act] of actualMap.entries()) {
        if (
          exp.aliases.has(act.productId) ||
          (act.barcode && exp.aliases.has(act.barcode)) ||
          act.nameAr === exp.nameAr ||
          (mKey === "شفرة حلاقة" && (act.nameAr.includes("شفرة") || act.nameAr.includes("موس")))
        ) {
          matchedActualKey = aKey;
          break;
        }
      }
    }

    const actualQty = matchedActualKey ? actualMap.get(matchedActualKey)!.actualQty : 0;
    if (matchedActualKey) matchedActualKeys.add(matchedActualKey);

    auditRows.push({
      materialKey: mKey,
      nameAr: matchedActualKey ? actualMap.get(matchedActualKey)!.nameAr : exp.nameAr,
      unit: matchedActualKey ? actualMap.get(matchedActualKey)!.unit : exp.unit,
      expectedQty: Number(exp.expectedQty.toFixed(2)),
      actualQty: Number(actualQty.toFixed(2)),
      variance: Number((actualQty - exp.expectedQty).toFixed(2)),
      sources: Array.from(exp.sources),
    });
  }

  for (const [aKey, act] of actualMap.entries()) {
    if (matchedActualKeys.has(aKey)) continue;
    auditRows.push({
      materialKey: aKey,
      nameAr: act.nameAr,
      unit: act.unit,
      expectedQty: 0,
      actualQty: Number(act.actualQty.toFixed(2)),
      variance: Number(act.actualQty.toFixed(2)),
      sources: ["صرف / استهلاك مسجل بالفرع"],
    });
  }

  const servicesBreakdown = Array.from(svcMap.values()).sort(
    (a, b) => b.count - a.count || b.totalRevenue - a.totalRevenue
  );

  const consumablesUsed = Array.from(actualMap.values()).map((a) => ({
    productId: a.productId,
    barcode: a.barcode,
    nameAr: a.nameAr,
    unit: a.unit,
    actualQty: Number(a.actualQty.toFixed(2)),
    reasons: Array.from(a.reasons),
  }));

  return {
    servicesBreakdown,
    consumablesUsed,
    recipeComparison: auditRows,
  };
}
