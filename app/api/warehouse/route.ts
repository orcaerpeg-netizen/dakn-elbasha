import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendPushNotifications } from "@/lib/push";

const BIG_FOUR_ROLES = new Set(["owner", "general_manager", "operations_manager"]);

async function verifyBigFourAccess(callerRole?: string | null, actorUserId?: string | null): Promise<boolean> {
  if (BIG_FOUR_ROLES.has(String(callerRole || "").toLowerCase().trim())) {
    return true;
  }
  if (actorUserId) {
    const actor = await prisma.user.findUnique({
      where: { id: actorUserId },
      select: { role: true },
    });
    if (actor && BIG_FOUR_ROLES.has(String(actor.role || "").toLowerCase().trim())) {
      return true;
    }
  }
  return false;
}

// Function to generate unique Barcode (format: DKN-XXXXXX)
async function generateUniqueBarcode(): Promise<string> {
  let unique = false;
  let code = "";
  let attempts = 0;
  while (!unique && attempts < 20) {
    attempts++;
    const randomDigits = Math.floor(100000 + Math.random() * 900000); // 6 digits
    code = `DKN-${randomDigits}`;
    const existing = await prisma.product.findFirst({ where: { barcode: code } });
    if (!existing) {
      unique = true;
    }
  }
  return code;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action") || "get_stock";
    const branchId = searchParams.get("branchId");
    const usageType = searchParams.get("usageType"); // RETAIL, CONSUMABLE, ALL
    const date = searchParams.get("date") || new Date().toISOString().split("T")[0];

    // 1. GET CENTRAL & BRANCH STOCK
    if (action === "get_stock") {
      const where: any = { isActive: true };
      if (usageType && usageType !== "ALL") {
        where.usageType = usageType;
      }
      if (branchId && branchId !== "ALL") {
        where.OR = [{ branchId }, { branchId: null }];
      }

      const products = await prisma.product.findMany({
        where,
        include: {
          branch: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ usageType: "asc" }, { createdAt: "desc" }],
      });

      return NextResponse.json({ success: true, products });
    }

    // 1.1 LOOKUP FIXED BARCODE ACROSS ALL WAREHOUSES (CENTRAL + ALL BRANCHES)
    if (action === "lookup_barcode") {
      const code = (searchParams.get("barcode") || "").trim();
      if (!code) {
        return NextResponse.json({ success: false, error: "الباركود مطلوب" }, { status: 400 });
      }
      const matches = await prisma.product.findMany({
        where: { barcode: code, isActive: true },
        include: { branch: { select: { id: true, name: true, code: true } } },
        orderBy: { createdAt: "asc" },
      });
      const master = matches.find((m) => !m.branchId) || matches[0] || null;
      return NextResponse.json({
        success: true,
        found: Boolean(master),
        master,
        copies: matches,
      });
    }

    // 2. GENERATE NEW UNIQUE BARCODE
    if (action === "generate_barcode") {
      const barcode = await generateUniqueBarcode();
      return NextResponse.json({ success: true, barcode });
    }

    // 2.1 GENERATE BARCODES FOR ALL PRODUCTS WITHOUT BARCODE
    if (action === "generate_missing_barcodes") {
      const missing = await prisma.product.findMany({
        where: {
          OR: [{ barcode: null }, { barcode: "" }],
        },
      });

      let updatedCount = 0;
      for (const p of missing) {
        const barcode = await generateUniqueBarcode();
        await prisma.product.update({
          where: { id: p.id },
          data: { barcode, barcodeType: "AUTO" },
        });
        updatedCount++;
      }

      const allProducts = await prisma.product.findMany({
        where: { isActive: true },
        include: { branch: true },
        orderBy: { createdAt: "desc" },
      });

      return NextResponse.json({
        success: true,
        updatedCount,
        message: `تم توليد باركود تلقائي فريد لـ (${updatedCount}) صنف بنجاح!`,
        products: allProducts,
      });
    }

    // 3. GET PURCHASES & OPENING INVENTORIES
    if (action === "get_purchases") {
      const purchases = await prisma.stockPurchase.findMany({
        include: {
          product: { select: { id: true, nameAr: true, barcode: true, unit: true, usageType: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
      });
      return NextResponse.json({ success: true, purchases });
    }

    // 4. GET TRANSFERS FROM CENTRAL WAREHOUSE TO BRANCHES (supports branchId & status filters)
    if (action === "get_transfers") {
      const statusParam = searchParams.get("status");
      const trfWhere: any = {};
      if (branchId && branchId !== "ALL") {
        trfWhere.toBranchId = branchId;
      }
      if (statusParam && statusParam !== "ALL") {
        trfWhere.status = statusParam.includes(",")
          ? { in: statusParam.split(",") }
          : statusParam;
      }

      const transfers = await prisma.stockTransfer.findMany({
        where: trfWhere,
        include: {
          product: {
            select: {
              id: true,
              nameAr: true,
              barcode: true,
              unit: true,
              usageType: true,
              price: true,
              image: true,
              category: true,
            },
          },
          toBranch: { select: { id: true, name: true, code: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      });
      return NextResponse.json({ success: true, transfers });
    }

    // 5. GET DAILY CONSUMPTION LOGS
    if (action === "get_consumptions") {
      const where: any = {};
      if (date && date !== "ALL") {
        where.date = date;
      }
      if (branchId && branchId !== "ALL") {
        where.branchId = branchId;
      }

      const logs = await prisma.materialConsumptionLog.findMany({
        where,
        include: {
          product: { select: { id: true, nameAr: true, barcode: true, unit: true, usageType: true } },
          branch: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 150,
      });
      return NextResponse.json({ success: true, logs });
    }

    // 6. DAILY SMART CONSUMPTION & RESTOCK REORDER REPORT
    if (action === "daily_report") {
      // Fetch all products
      const products = await prisma.product.findMany({
        where: { isActive: true },
        include: { branch: true },
      });

      // Fetch today's consumption logs
      const todayLogs = await prisma.materialConsumptionLog.findMany({
        where: { date },
        include: { product: true, branch: true },
      });

      // Group consumption by product & branch
      const consumptionSummary: Record<string, { product: any; totalConsumed: number; logsCount: number }> = {};
      for (const log of todayLogs) {
        const key = `${log.productId}_${log.branchId}`;
        if (!consumptionSummary[key]) {
          consumptionSummary[key] = {
            product: log.product,
            totalConsumed: 0,
            logsCount: 0,
          };
        }
        consumptionSummary[key].totalConsumed += log.quantityConsumed;
        consumptionSummary[key].logsCount += 1;
      }

      // Identify low stock products (under minStockAlert) in branches or central
      const lowStockAlerts = products
        .filter((p) => p.stockQty <= p.minStockAlert || p.centralStockQty <= p.minStockAlert)
        .map((p) => ({
          id: p.id,
          nameAr: p.nameAr,
          barcode: p.barcode,
          usageType: p.usageType,
          unit: p.unit,
          stockQty: p.stockQty,
          centralStockQty: p.centralStockQty,
          minStockAlert: p.minStockAlert,
          branchName: p.branch?.name || "المخزن العام",
          recommendedAction:
            p.centralStockQty > p.minStockAlert
              ? `صرف فوري من المخزن الرئيسي للفرع (متوفر ${p.centralStockQty})`
              : `طلب شراء واستيراد كمية جديدة من المورد (الرصيد الكلي حرج)`,
        }));

      return NextResponse.json({
        success: true,
        date,
        consumptionSummary: Object.values(consumptionSummary),
        lowStockAlerts,
        totalLogsToday: todayLogs.length,
      });
    }

    return NextResponse.json({ success: false, error: "إجراء غير معروف" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // 0. ASSIGN SINGLE BARCODE TO PRODUCT
    if (action === "assign_single_barcode") {
      const { productId } = body;
      if (!productId) {
        return NextResponse.json({ success: false, error: "معرف الصنف مطلوب" }, { status: 400 });
      }
      const barcode = await generateUniqueBarcode();
      const updated = await prisma.product.update({
        where: { id: productId },
        data: { barcode, barcodeType: "AUTO" },
        include: { branch: true },
      });
      return NextResponse.json({ success: true, product: updated, barcode });
    }

    // 1. CREATE OR UPDATE PRODUCT WITH AUTO/EXISTING BARCODE
    if (action === "save_product") {
      const {
        id,
        nameAr,
        category,
        price,
        costPrice,
        stockQty,
        centralStockQty,
        minStockAlert,
        image,
        barcode,
        barcodeType,
        usageType,
        unit,
        consumptionRule,
        estimatedUsesPerUnit,
        branchId,
        callerRole,
        actorUserId,
      } = body;

      if (id) {
        const isBigFour = await verifyBigFourAccess(callerRole, actorUserId);
        if (!isBigFour) {
          return NextResponse.json(
            {
              success: false,
              error: "غير مصرح: تعديل المخزون أو تسعير التكلفة في أي فرع متاح فقط للأربعة الكبار 🔒",
            },
            { status: 403 }
          );
        }
      }

      if (!nameAr || !nameAr.trim()) {
        return NextResponse.json({ success: false, error: "اسم الصنف أو الخامة مطلوب" }, { status: 400 });
      }

      let finalBarcode = barcode ? barcode.trim() : null;
      const effectiveBarcodeType = barcodeType === "EXISTING" ? "EXISTING" : "AUTO";

      // Handle auto vs existing factory barcode
      if (effectiveBarcodeType === "AUTO" && (!finalBarcode || finalBarcode === "")) {
        finalBarcode = await generateUniqueBarcode();
      } else if (effectiveBarcodeType === "EXISTING" && (!finalBarcode || finalBarcode === "")) {
        return NextResponse.json(
          { success: false, error: "يرجى مسح باركود المصنع بالإسكانر أو اختيار التوليد التلقائي" },
          { status: 400 }
        );
      }

      // Check if barcode conflicts within the same scope (central catalog vs branch inventory)
      if (finalBarcode) {
        const duplicate = await prisma.product.findFirst({
          where: {
            barcode: finalBarcode,
            branchId: branchId || null,
            ...(id ? { NOT: { id } } : {}),
          },
        });
        if (duplicate) {
          return NextResponse.json(
            {
              success: false,
              error: `الباركود [${finalBarcode}] مسجل بالفعل للصنف (${duplicate.nameAr})`,
              existingProduct: duplicate,
            },
            { status: 400 }
          );
        }
      }

      let product;
      if (id) {
        // Update existing
        product = await prisma.product.update({
          where: { id },
          data: {
            nameAr: nameAr.trim(),
            category: category || "STYLING",
            price: Number(price || 0),
            costPrice: Number(costPrice || 0),
            stockQty: Number(stockQty !== undefined ? stockQty : 0),
            centralStockQty: Number(centralStockQty !== undefined ? centralStockQty : 0),
            minStockAlert: Number(minStockAlert || 5),
            image: image?.trim() || null,
            barcode: finalBarcode,
            barcodeType: barcodeType || "AUTO",
            usageType: usageType || "RETAIL",
            unit: unit || "PIECE",
            consumptionRule: consumptionRule ? (typeof consumptionRule === "object" ? JSON.stringify(consumptionRule) : consumptionRule) : null,
            estimatedUsesPerUnit: Number(estimatedUsesPerUnit || 1),
            branchId: branchId || null,
          },
          include: { branch: true },
        });
      } else {
        // Create new
        product = await prisma.product.create({
          data: {
            nameAr: nameAr.trim(),
            category: category || "STYLING",
            price: Number(price || 0),
            costPrice: Number(costPrice || 0),
            stockQty: Number(stockQty !== undefined ? stockQty : 0),
            centralStockQty: Number(centralStockQty !== undefined ? centralStockQty : 0),
            minStockAlert: Number(minStockAlert || 5),
            image: image?.trim() || null,
            barcode: finalBarcode,
            barcodeType: barcodeType || "AUTO",
            usageType: usageType || "RETAIL",
            unit: unit || "PIECE",
            consumptionRule: consumptionRule ? (typeof consumptionRule === "object" ? JSON.stringify(consumptionRule) : consumptionRule) : null,
            estimatedUsesPerUnit: Number(estimatedUsesPerUnit || 1),
            branchId: branchId || null,
            isActive: true,
          },
          include: { branch: true },
        });
      }

      return NextResponse.json({ success: true, product });
    }

    // 2. STOCK-IN: PURCHASES & OPENING INVENTORY BALANCE (جرد أول المدة أو فاتورة شراء جديدة)
    if (action === "stock_in") {
      const {
        productId,
        type, // "OPENING_BALANCE" or "PURCHASE"
        invoiceNumber,
        supplierName,
        quantity,
        costPrice,
        destination, // "CENTRAL" or branchId
        notes,
        recordedBy,
      } = body;

      const qty = Number(quantity || 0);
      const cost = Number(costPrice || 0);

      if (!productId || qty <= 0) {
        return NextResponse.json({ success: false, error: "بيانات الصنف والكمية المضافة مطلوبة" }, { status: 400 });
      }

      const invNum = invoiceNumber || (type === "OPENING_BALANCE" ? `OPEN-BAL-${Date.now().toString().slice(-6)}` : `PUR-${Date.now().toString().slice(-6)}`);

      // 1. Create StockPurchase record
      const purchase = await prisma.stockPurchase.create({
        data: {
          invoiceNumber: invNum,
          type: type || "PURCHASE",
          supplierName: supplierName || (type === "OPENING_BALANCE" ? "جرد رصيد أول المدة" : "مورد معتمد"),
          productId,
          quantity: qty,
          costPrice: cost,
          totalCost: qty * cost,
          destination: destination || "CENTRAL",
          notes: notes || null,
          recordedBy: recordedBy || "مسئول المخزن العام",
        },
        include: { product: true },
      });

      // 2. Update Product Inventory SAFELY (Never overwrite Central product's branchId!)
      const srcProduct = await prisma.product.findUnique({ where: { id: productId } });
      if (!srcProduct) {
        return NextResponse.json({ success: false, error: "الصنف غير موجود" }, { status: 404 });
      }

      if (!destination || destination === "CENTRAL") {
        await prisma.product.update({
          where: { id: productId },
          data: {
            centralStockQty: { increment: qty },
            ...(cost > 0 ? { costPrice: cost } : {}),
          },
        });
      } else if (srcProduct.branchId === destination) {
        await prisma.product.update({
          where: { id: srcProduct.id },
          data: {
            stockQty: { increment: qty },
            ...(cost > 0 ? { costPrice: cost } : {}),
          },
        });
      } else {
        const matchConditions: any[] = [{ nameAr: srcProduct.nameAr }];
        if (srcProduct.barcode) matchConditions.unshift({ barcode: srcProduct.barcode });

        const existingBranchCopy = await prisma.product.findFirst({
          where: {
            branchId: destination,
            isActive: true,
            OR: matchConditions,
          },
        });

        if (existingBranchCopy) {
          await prisma.product.update({
            where: { id: existingBranchCopy.id },
            data: {
              stockQty: { increment: qty },
              barcode: srcProduct.barcode || existingBranchCopy.barcode,
              price: srcProduct.price,
              ...(cost > 0 ? { costPrice: cost } : { costPrice: srcProduct.costPrice }),
              usageType: srcProduct.usageType,
              unit: srcProduct.unit,
              category: srcProduct.category,
            },
          });
        } else {
          await prisma.product.create({
            data: {
              branchId: destination,
              nameAr: srcProduct.nameAr,
              category: srcProduct.category,
              price: srcProduct.price,
              costPrice: cost > 0 ? cost : srcProduct.costPrice,
              stockQty: qty,
              centralStockQty: 0,
              minStockAlert: srcProduct.minStockAlert,
              image: srcProduct.image,
              barcode: srcProduct.barcode,
              barcodeType: srcProduct.barcodeType,
              usageType: srcProduct.usageType,
              unit: srcProduct.unit,
              consumptionRule: srcProduct.consumptionRule,
              estimatedUsesPerUnit: srcProduct.estimatedUsesPerUnit,
              isActive: true,
            },
          });
        }
      }

      return NextResponse.json({ success: true, purchase });
    }

    // 2.1 BRANCH OPENING STOCK / DIRECT BARCODE ENTRY (Fixed SKU Barcode Across All Warehouses!)
    if (action === "branch_opening_stock") {
      const {
        branchId,
        barcode,
        barcodeType,
        nameAr,
        category,
        usageType,
        unit,
        price,
        costPrice,
        quantity,
        minStockAlert,
        recordedBy,
        notes,
        callerRole,
        actorUserId,
      } = body;

      const isBigFour = await verifyBigFourAccess(callerRole, actorUserId);

      const qty = Number(quantity || 0);
      if (!branchId || qty <= 0) {
        return NextResponse.json({ success: false, error: "يرجى تحديد الفرع وكمية الرصيد الافتتاحي" }, { status: 400 });
      }

      let resolvedBarcode = (barcode || "").trim();
      let masterProduct: any = null;

      if (resolvedBarcode) {
        const matches = await prisma.product.findMany({
          where: { barcode: resolvedBarcode, isActive: true },
          orderBy: { createdAt: "asc" },
        });
        masterProduct = matches.find((m) => !m.branchId) || matches[0] || null;
      }

      if (!masterProduct) {
        if (!nameAr || !String(nameAr).trim()) {
          return NextResponse.json({ success: false, error: "اسم الصنف مطلوب لترصيد منتج جديد بالباركود" }, { status: 400 });
        }
        if (!resolvedBarcode && barcodeType !== "EXISTING") {
          resolvedBarcode = await generateUniqueBarcode();
        }
        masterProduct = await prisma.product.create({
          data: {
            branchId: null,
            nameAr: String(nameAr).trim(),
            category: category || "STYLING",
            usageType: usageType || "RETAIL",
            unit: unit || "قطعة",
            price: Number(price || 0),
            costPrice: Number(costPrice || 0),
            centralStockQty: 0,
            stockQty: 0,
            minStockAlert: Number(minStockAlert || 5),
            barcode: resolvedBarcode || null,
            barcodeType: barcodeType === "EXISTING" ? "EXISTING" : "AUTO",
            isActive: true,
          },
        });
      }

      const branchMatchConds: any[] = [{ nameAr: masterProduct.nameAr }];
      if (masterProduct.barcode) branchMatchConds.unshift({ barcode: masterProduct.barcode });

      let branchCopy = await prisma.product.findFirst({
        where: { branchId, isActive: true, OR: branchMatchConds },
      });

      if (branchCopy) {
        if (!isBigFour) {
          return NextResponse.json(
            {
              success: false,
              error: `الصنف (${branchCopy.nameAr}) مسجل بالفعل برصيد (${branchCopy.stockQty}) — تعديل أرصدة أو أسعار الأصناف الموجودة متاح فقط للأربعة الكبار 🔒`,
            },
            { status: 403 }
          );
        }
        branchCopy = await prisma.product.update({
          where: { id: branchCopy.id },
          data: {
            stockQty: { increment: qty },
            barcode: masterProduct.barcode || branchCopy.barcode,
            ...(price !== undefined && price !== "" ? { price: Number(price) } : {}),
            ...(costPrice !== undefined && costPrice !== "" ? { costPrice: Number(costPrice) } : {}),
            ...(usageType ? { usageType } : {}),
          },
        });
      } else {
        branchCopy = await prisma.product.create({
          data: {
            branchId,
            nameAr: masterProduct.nameAr,
            category: masterProduct.category,
            usageType: masterProduct.usageType,
            unit: masterProduct.unit,
            price: price !== undefined && price !== "" ? Number(price) : masterProduct.price,
            costPrice: costPrice !== undefined && costPrice !== "" ? Number(costPrice) : masterProduct.costPrice,
            stockQty: qty,
            centralStockQty: 0,
            minStockAlert: masterProduct.minStockAlert,
            barcode: masterProduct.barcode,
            barcodeType: masterProduct.barcodeType,
            image: masterProduct.image,
            isActive: true,
          },
        });
      }

      const invNum = `OPEN-BR-${Date.now().toString().slice(-6)}`;
      await prisma.stockPurchase.create({
        data: {
          invoiceNumber: invNum,
          type: "OPENING_BALANCE",
          supplierName: "جرد رصيد أول المدة بالفرع",
          productId: masterProduct.id,
          quantity: qty,
          costPrice: branchCopy.costPrice,
          totalCost: qty * branchCopy.costPrice,
          destination: branchId,
          notes: notes || `جرد افتتاحي مباشر بالفرع (باركود ثابت: ${masterProduct.barcode || "-"})`,
          recordedBy: recordedBy || "كاشير / مدير الفرع",
        },
      });

      return NextResponse.json({
        success: true,
        product: branchCopy,
        master: masterProduct,
        barcode: masterProduct.barcode,
        message: `✅ تم ترصيد (+${qty} ${branchCopy.unit}) من "${branchCopy.nameAr}" برصيد الفرع والباركود الثابت [${branchCopy.barcode || "-"}]`,
      });
    }

    // 3. DISPATCH BATCH / SINGLE TRANSFER TO BRANCH (Creates PENDING_RECEIPT list for Branch Cashier!)
    if (action === "dispatch_batch" || action === "transfer") {
      const { toBranchId, dispatchedBy, notes, items, productId, quantity } = body;

      const normalizedItems: Array<{ productId: string; quantity: number }> =
        Array.isArray(items) && items.length > 0
          ? items.map((it: any) => ({
              productId: String(it.productId || ""),
              quantity: Number(it.quantity || 0),
            }))
          : productId
          ? [{ productId: String(productId), quantity: Number(quantity || 0) }]
          : [];

      if (!toBranchId || normalizedItems.length === 0 || normalizedItems.some((i) => !i.productId || i.quantity <= 0)) {
        return NextResponse.json(
          { success: false, error: "يرجى تحديد الفرع المستلم وإضافة صنف واحد على الأقل بكمية صحيحة" },
          { status: 400 }
        );
      }

      const branch = await prisma.branch.findUnique({ where: { id: toBranchId } });
      if (!branch) {
        return NextResponse.json({ success: false, error: "الفرع المستلم غير موجود" }, { status: 404 });
      }

      const transferNum = `DSP-${Date.now().toString().slice(-6)}`;

      const createdTransfers = await prisma.$transaction(async (tx) => {
        const list = [];
        for (const row of normalizedItems) {
          const product = await tx.product.findUnique({ where: { id: row.productId } });
          if (!product) {
            throw new Error("أحد الأصناف المحددة غير موجود بالمخزن");
          }
          if (product.centralStockQty < row.quantity) {
            throw new Error(
              `الرصيد المتاح من (${product.nameAr}) بالمخزن العام (${product.centralStockQty}) لا يكفي لصرف (${row.quantity})`
            );
          }

          await tx.product.update({
            where: { id: product.id },
            data: { centralStockQty: { decrement: row.quantity } },
          });

          const trf = await tx.stockTransfer.create({
            data: {
              transferNumber: transferNum,
              productId: product.id,
              toBranchId,
              quantity: row.quantity,
              status: "PENDING_RECEIPT",
              dispatchedBy: dispatchedBy || "مسئول المخزن العام",
              receivedBy: null,
              receivedAt: null,
              notes: notes?.trim() || null,
            },
            include: { product: true, toBranch: true },
          });
          list.push(trf);
        }
        return list;
      });

      try {
        await sendPushNotifications(
          { branchId: toBranchId },
          {
            title: `📦 شحنة واردة من المخزن (#${transferNum})`,
            body: `تم إرسال ${createdTransfers.length} صنف إلى ${branch.name} — يرجى مراجعتها وتأكيد الاستلام من شاشة الكاشير.`,
            url: "/pos",
            tag: `warehouse-dispatch-${transferNum}`,
          }
        );
      } catch {}

      return NextResponse.json({
        success: true,
        transferNumber: transferNum,
        transfers: createdTransfers,
        transfer: createdTransfers[0],
        message: `🚚 تم إرسال قائمة الاستلام (#${transferNum}) بعدد (${createdTransfers.length}) صنف لكاشير ${branch.name} للمراجعة والتأكيد!`,
      });
    }

    // 3.1 CASHIER CONFIRM RECEIPT OF DISPATCHED ITEMS AT BRANCH
    if (action === "confirm_branch_receipt") {
      const { transferIds, transferNumber, branchId, receivedBy } = body;

      const whereClause: any = { status: "PENDING_RECEIPT" };
      if (branchId && branchId !== "ALL") whereClause.toBranchId = branchId;
      if (Array.isArray(transferIds) && transferIds.length > 0) {
        whereClause.id = { in: transferIds };
      } else if (transferNumber) {
        whereClause.transferNumber = transferNumber;
      } else {
        return NextResponse.json({ success: false, error: "يرجى تحديد الأصناف أو رقم الإذن المراد استلامه" }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const pending = await tx.stockTransfer.findMany({
          where: whereClause,
          include: { product: true },
        });

        if (pending.length === 0) {
          throw new Error("لا توجد أصناف معلقة للاستلام أو تم استلامها مسبقاً");
        }

        const confirmer = receivedBy?.trim() || "كاشير الفرع";
        const now = new Date();

        for (const trf of pending) {
          await tx.stockTransfer.update({
            where: { id: trf.id },
            data: {
              status: "COMPLETED",
              receivedBy: confirmer,
              receivedAt: now,
            },
          });

          const src = trf.product;
          if (!src) continue;

          if (src.branchId === trf.toBranchId) {
            await tx.product.update({
              where: { id: src.id },
              data: { stockQty: { increment: trf.quantity } },
            });
          } else {
            const matchConditions: any[] = [{ nameAr: src.nameAr }];
            if (src.barcode) matchConditions.unshift({ barcode: src.barcode });

            const existingBranchCopy = await tx.product.findFirst({
              where: {
                branchId: trf.toBranchId,
                isActive: true,
                OR: matchConditions,
              },
            });

            if (existingBranchCopy) {
              await tx.product.update({
                where: { id: existingBranchCopy.id },
                data: {
                  stockQty: { increment: trf.quantity },
                  price: src.price,
                  costPrice: src.costPrice,
                  usageType: src.usageType,
                  unit: src.unit,
                  category: src.category,
                  image: src.image,
                },
              });
            } else {
              await tx.product.create({
                data: {
                  branchId: trf.toBranchId,
                  nameAr: src.nameAr,
                  category: src.category,
                  price: src.price,
                  costPrice: src.costPrice,
                  stockQty: trf.quantity,
                  centralStockQty: 0,
                  minStockAlert: src.minStockAlert,
                  image: src.image,
                  barcode: src.barcode,
                  barcodeType: src.barcodeType,
                  usageType: src.usageType,
                  unit: src.unit,
                  consumptionRule: src.consumptionRule,
                  estimatedUsesPerUnit: src.estimatedUsesPerUnit,
                  isActive: true,
                },
              });
            }
          }
        }

        return pending.length;
      });

      return NextResponse.json({
        success: true,
        receivedCount: result,
        message: `✅ تم فحص واستلام (${result}) صنف وإضافتها لرصيد الفرع بنجاح!`,
      });
    }

    // 3.2 CANCEL PENDING TRANSFER & RESTORE CENTRAL STOCK
    if (action === "cancel_transfer") {
      const { transferId } = body;
      if (!transferId) {
        return NextResponse.json({ success: false, error: "معرف التحويل مطلوب" }, { status: 400 });
      }

      await prisma.$transaction(async (tx) => {
        const trf = await tx.stockTransfer.findUnique({ where: { id: transferId } });
        if (!trf || trf.status !== "PENDING_RECEIPT") {
          throw new Error("لا يمكن إلغاء هذا التحويل لأنه تم استلامه أو إلغاؤه مسبقاً");
        }
        await tx.product.update({
          where: { id: trf.productId },
          data: { centralStockQty: { increment: trf.quantity } },
        });
        await tx.stockTransfer.update({
          where: { id: transferId },
          data: { status: "CANCELLED" },
        });
      });

      return NextResponse.json({ success: true, message: "↩️ تم إلغاء التحويل وإرجاع الكمية للمخزن المركزي" });
    }

    // 3.3 DELETE PRODUCT (and optionally matching branch copies if central product deleted)
    if (action === "delete_product") {
      const { productId, callerRole, actorUserId } = body;
      const isBigFour = await verifyBigFourAccess(callerRole, actorUserId);
      if (!isBigFour) {
        return NextResponse.json(
          { success: false, error: "غير مصرح: حذف الأصناف من المخزن متاح فقط للأربعة الكبار 🔒" },
          { status: 403 }
        );
      }
      if (!productId) {
        return NextResponse.json({ success: false, error: "معرف الصنف مطلوب" }, { status: 400 });
      }
      await prisma.product.delete({ where: { id: productId } });
      return NextResponse.json({ success: true, message: "🗑️ تم حذف الصنف من المخزن بنجاح" });
    }

    // 4. SMART MATERIAL CONSUMPTION (استهلاك خامات يدوي أو فتح عبوة على محطة العمل)
    if (action === "consume_material") {
      const {
        productId,
        branchId,
        quantity,
        type, // "OPEN_STATION_BOTTLE" or "MANUAL_DEPLETION"
        specialistId,
        serviceName,
        notes,
      } = body;

      const qty = Number(quantity || 1);
      const product = await prisma.product.findUnique({ where: { id: productId } });
      if (!product) {
        return NextResponse.json({ success: false, error: "الخامة غير موجودة" }, { status: 404 });
      }

      const today = new Date().toISOString().split("T")[0];

      if (type === "OPEN_STATION_BOTTLE") {
        // Handover sealed bottle to station: Decrement 1 from stockQty, increment 1 to currentOpenedUnits
        if (product.stockQty < qty) {
          return NextResponse.json({ success: false, error: "رصيد العبوات المقفولة بالفرع غير كافي" }, { status: 400 });
        }

        await prisma.product.update({
          where: { id: productId },
          data: {
            stockQty: { decrement: qty },
            currentOpenedUnits: { increment: qty },
          },
        });

        const log = await prisma.materialConsumptionLog.create({
          data: {
            productId,
            branchId: branchId || product.branchId || "cmw8ihkr90000mon7wb3kmpx3",
            specialistId: specialistId || null,
            serviceName: serviceName || "صرف عبوة عمل لمحطة الخدمة / الكرسي",
            quantityConsumed: qty,
            unit: product.unit || "عبوة",
            reason: "MANUAL_STATION_HANDOVER",
            date: today,
            notes: notes || `تم فتح وصرف ${qty} عبوة جديدة للعمل المباشر`,
          },
        });

        return NextResponse.json({ success: true, log, message: "تم صرف العبوة بنجاح وبدء استهلاكها" });
      } else {
        // Direct quantity depletion (e.g. blades, doses)
        const updated = await prisma.product.update({
          where: { id: productId },
          data: {
            stockQty: { decrement: qty },
          },
        });

        const log = await prisma.materialConsumptionLog.create({
          data: {
            productId,
            branchId: branchId || product.branchId || "cmw8ihkr90000mon7wb3kmpx3",
            specialistId: specialistId || null,
            serviceName: serviceName || "استهلاك خامات تشغيل",
            quantityConsumed: qty,
            unit: product.unit || "قطعة",
            reason: "MANUAL_DEPLETION",
            date: today,
            notes: notes || null,
          },
        });

        return NextResponse.json({ success: true, log, updatedStock: updated.stockQty });
      }
    }

    return NextResponse.json({ success: false, error: "إجراء غير معروف" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const callerRole = searchParams.get("callerRole");
    const actorUserId = searchParams.get("actorUserId");
    const isBigFour = await verifyBigFourAccess(callerRole, actorUserId);
    if (!isBigFour) {
      return NextResponse.json(
        { success: false, error: "غير مصرح: حذف الأصناف من المخزن متاح فقط للأربعة الكبار 🔒" },
        { status: 403 }
      );
    }
    if (!id) {
      return NextResponse.json({ success: false, error: "معرف الصنف مطلوب" }, { status: 400 });
    }
    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true, message: "🗑️ تم حذف الصنف من المخزن بنجاح" });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
