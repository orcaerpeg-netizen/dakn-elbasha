import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSalonBusinessDayStart } from "@/lib/business-day";
import { computeShiftDetailedAnalytics } from "@/lib/shift-analytics";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const branchId = searchParams.get("branchId");

    const where: any = {};
    if (branchId && branchId !== "ALL") {
      where.branchId = branchId;
    }

    // 1. Fetch previous shifts
    const shifts = await prisma.cashShift.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        branch: { select: { id: true, name: true } },
      },
      take: 50,
    });

    // 2. Find currently open shift for this branch (or latest)
    const openShift = await prisma.cashShift.findFirst({
      where: {
        ...where,
        status: "OPEN",
      },
      orderBy: { createdAt: "desc" },
      include: {
        branch: { select: { id: true, name: true } },
      },
    });

    // 3. Compute live shift metrics since openedAt (or last closed shift today, or start of today)
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const lastClosedToday = !openShift
      ? shifts.find(
          (s) => s.status === "CLOSED" && s.closedAt && new Date(s.closedAt) >= startOfToday
        )
      : null;

    const shiftSince =
      openShift?.openedAt ||
      (lastClosedToday?.closedAt ? new Date(lastClosedToday.closedAt) : startOfToday);

    const ticketsWhere: any = {
      status: "COMPLETED",
      endTime: { gte: shiftSince },
    };
    if (branchId && branchId !== "ALL") {
      ticketsWhere.branchId = branchId;
    }

    const completedTickets = await prisma.ticket.findMany({
      where: ticketsWhere,
      include: { specialist: { select: { name: true } } },
    });

    let servicesTotal = 0;
    let retailTotal = 0;
    let cashCollected = 0;
    let visaCollected = 0;
    let instapayCollected = 0;
    let vodafoneCollected = 0;
    let tipsTotal = 0;
    let discountsTotal = 0;

    for (const t of completedTickets) {
      servicesTotal += Number(t.servicesTotal || 0);
      retailTotal += Number(t.retailTotal || 0);
      tipsTotal += Number(t.tipAmount || 0);
      discountsTotal += Number(t.discount || 0);

      const finalAmt = Number(t.finalAmount || 0);
      switch (t.paymentMethod) {
        case "CASH":
          cashCollected += finalAmt;
          break;
        case "CARD":
          visaCollected += finalAmt;
          break;
        case "INSTAPAY":
          instapayCollected += finalAmt;
          break;
        case "VODAFONE_CASH":
          vodafoneCollected += finalAmt;
          break;
        default:
          cashCollected += finalAmt;
      }
    }

    // Cash advances & payouts to specialists from drawer during this shift
    const ledgersWhere: any = {
      date: { gte: shiftSince },
      type: { in: ["ADVANCE_WITHDRAWAL", "SALARY_PAYOUT"] },
    };
    if (branchId && branchId !== "ALL") {
      ledgersWhere.branchId = branchId;
    }

    const advancesList = await prisma.specialistLedger.findMany({
      where: ledgersWhere,
    });
    const advancesPayouts = advancesList.reduce((sum, a) => sum + Number(a.amount || 0), 0);

    // Cash expenses from drawer
    const expensesWhere: any = {
      date: { gte: shiftSince },
      paymentMethod: "CASH",
    };
    if (branchId && branchId !== "ALL") {
      expensesWhere.branchId = branchId;
    }

    const expensesList = await prisma.treasuryExpense.findMany({
      where: expensesWhere,
    });
    const expensesTotal = expensesList.reduce((sum, e) => sum + Number(e.amount || 0), 0);

    const expectedCash = cashCollected - advancesPayouts - expensesTotal;

    const approvedDiscounts = completedTickets
      .filter((t) => Number(t.discount || 0) > 0)
      .map((t) => ({
        id: t.id,
        ticketNumber: t.ticketNumber,
        customerName: t.customerName,
        cashierName: t.cashierName || "كاشير",
        discount: t.discount,
        discountPercent: (t as any).discountPercent || 0,
        discountCodeUsed: (t as any).discountCodeUsed || "-",
        discountApprovedBy: (t as any).discountApprovedBy || "مباشر",
        finalAmount: t.finalAmount,
      }));

    // Refunded checks during this shift (already excluded from COMPLETED revenue/expectedCash, tracked here for audit transparency)
    const refundedWhere: any = {
      status: "REFUNDED",
      refundedAt: { gte: shiftSince },
    };
    if (branchId && branchId !== "ALL") {
      refundedWhere.branchId = branchId;
    }

    const refundedList = await prisma.ticket.findMany({
      where: refundedWhere,
      select: {
        id: true,
        ticketNumber: true,
        customerName: true,
        finalAmount: true,
        paymentMethod: true,
        refundedBy: true,
        refundReason: true,
        refundedAt: true,
      },
      orderBy: { refundedAt: "desc" },
    });
    const refundedTotal = refundedList.reduce((sum, r) => sum + Number(r.finalAmount || 0), 0);

    // Fetch service catalog + consumption logs during this shift for Detailed Audit & Recipe comparison
    const consumptionWhere: any = { createdAt: { gte: shiftSince } };
    if (branchId && branchId !== "ALL") {
      consumptionWhere.branchId = branchId;
    }
    const [servicesCatalog, consumptionLogs] = await Promise.all([
      prisma.service.findMany({ where: { isActive: true } }),
      prisma.materialConsumptionLog.findMany({
        where: consumptionWhere,
        include: { product: { select: { id: true, nameAr: true, barcode: true, unit: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    const { servicesBreakdown, consumablesUsed, recipeComparison } = computeShiftDetailedAnalytics(
      completedTickets,
      servicesCatalog,
      consumptionLogs
    );

    const liveStats = {
      ticketsCount: completedTickets.length,
      servicesTotal,
      retailTotal,
      tipsTotal,
      discountsTotal,
      approvedDiscounts,
      refundedCount: refundedList.length,
      refundedTotal,
      refundedTickets: refundedList,
      servicesBreakdown,
      consumablesUsed,
      recipeComparison,
      totalRevenue: servicesTotal + retailTotal - discountsTotal + tipsTotal,
      cashCollected,
      visaCollected,
      instapayCollected,
      vodafoneCollected,
      advancesPayouts,
      expensesTotal,
      expectedCash,
    };

    return NextResponse.json({
      success: true,
      shifts,
      openShift,
      liveStats,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action } = body;

    // 1. OPEN NEW SHIFT
    if (action === "OPEN") {
      const { branchId, cashierName, openingBalance, notes } = body;
      if (!branchId || !cashierName) {
        return NextResponse.json(
          { success: false, error: "الفرع واسم الكاشير مطلوبان لفتح الوردية" },
          { status: 400 }
        );
      }

      // Check if already an open shift
      const existingOpen = await prisma.cashShift.findFirst({
        where: { branchId, status: "OPEN" },
      });
      if (existingOpen) {
        return NextResponse.json(
          { success: false, error: `يوجد بالفعل وردية مفتوحة برقم #${existingOpen.shiftNumber}` },
          { status: 400 }
        );
      }

      const shiftNumber = `SHIFT-${Math.floor(1000 + Math.random() * 9000)}`;

      const shift = await prisma.cashShift.create({
        data: {
          shiftNumber,
          branchId,
          cashierName: cashierName.trim(),
          notes: notes?.trim() || null,
          status: "OPEN",
        },
        include: {
          branch: { select: { id: true, name: true } },
        },
      });

      return NextResponse.json({ success: true, shift });
    }

    // 2. CLOSE CURRENT SHIFT (auto-creates shift record if cashier didn't pre-open one)
    if (action === "CLOSE") {
      const {
        shiftId,
        branchId,
        cashierName,
        actualCash,
        handedTo,
        notes,
        expectedCash,
        ticketsCount,
        servicesTotal,
        retailTotal,
        cashCollected,
        visaCollected,
        instapayCollected,
        vodafoneCollected,
        advancesPayouts,
        expensesTotal,
        detailedSnapshot,
      } = body;

      if (actualCash === undefined || !handedTo) {
        return NextResponse.json(
          { success: false, error: "النقدية الفعلية واسم المستلم مطلوبان لإقفال الوردية" },
          { status: 400 }
        );
      }

      const actualCashNum = Number(actualCash);
      const expectedCashNum = Number(expectedCash || 0);
      const difference = actualCashNum - expectedCashNum;

      const shiftMetricsData = {
        status: "CLOSED",
        closedAt: new Date(),
        ticketsCount: Number(ticketsCount || 0),
        servicesTotal: Number(servicesTotal || 0),
        retailTotal: Number(retailTotal || 0),
        cashCollected: Number(cashCollected || 0),
        visaCollected: Number(visaCollected || 0),
        instapayCollected: Number(instapayCollected || 0),
        vodafoneCollected: Number(vodafoneCollected || 0),
        advancesPayouts: Number(advancesPayouts || 0),
        expensesTotal: Number(expensesTotal || 0),
        expectedCash: expectedCashNum,
        actualCash: actualCashNum,
        difference,
        handedTo: handedTo.trim(),
        notes: notes?.trim() || null,
        ...(detailedSnapshot !== undefined
          ? {
              detailedSnapshot:
                typeof detailedSnapshot === "string"
                  ? detailedSnapshot
                  : JSON.stringify(detailedSnapshot),
            }
          : {}),
      };

      let targetShiftId: string | null = shiftId || null;

      // Resolve branch if no shiftId was provided
      let resolvedBranchId: string | null =
        branchId && branchId !== "ALL" ? branchId : null;
      if (!targetShiftId && !resolvedBranchId) {
        const firstBranch = await prisma.branch.findFirst({ orderBy: { createdAt: "asc" } });
        resolvedBranchId = firstBranch?.id || null;
      }

      // Check if an OPEN shift already exists on this branch
      if (!targetShiftId && resolvedBranchId) {
        const existingOpen = await prisma.cashShift.findFirst({
          where: { branchId: resolvedBranchId, status: "OPEN" },
          orderBy: { createdAt: "desc" },
        });
        targetShiftId = existingOpen?.id || null;
      }

      let closed;
      if (targetShiftId) {
        closed = await prisma.cashShift.update({
          where: { id: targetShiftId },
          data: shiftMetricsData,
          include: {
            branch: { select: { id: true, name: true } },
          },
        });
      } else {
        if (!resolvedBranchId) {
          return NextResponse.json(
            { success: false, error: "تعذر تحديد الفرع لإقفال الوردية" },
            { status: 400 }
          );
        }

        const startOfToday = getSalonBusinessDayStart();
        const lastClosedToday = await prisma.cashShift.findFirst({
          where: {
            branchId: resolvedBranchId,
            status: "CLOSED",
            closedAt: { gte: startOfToday },
          },
          orderBy: { closedAt: "desc" },
        });

        const shiftNumber = `SHIFT-${Date.now().toString().slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
        closed = await prisma.cashShift.create({
          data: {
            shiftNumber,
            branchId: resolvedBranchId,
            cashierName: (cashierName || "كاشير الباشا").trim(),
            openedAt: lastClosedToday?.closedAt || startOfToday,
            ...shiftMetricsData,
          },
          include: {
            branch: { select: { id: true, name: true } },
          },
        });
      }

      // Release any specialist still marked WITH_CLIENT in this branch when no IN_CHAIR ticket exists
      if (resolvedBranchId) {
        try {
          const activeInChair = await prisma.ticket.findMany({
            where: { branchId: resolvedBranchId, status: "IN_CHAIR" },
            select: { specialistId: true },
          });
          const busyIds = new Set(activeInChair.map((t) => t.specialistId).filter(Boolean));
          const stuckSpecs = await prisma.specialist.findMany({
            where: { branchId: resolvedBranchId, status: "WITH_CLIENT" },
            select: { id: true },
          });
          const toFree = stuckSpecs.map((s) => s.id).filter((id) => !busyIds.has(id));
          if (toFree.length > 0) {
            await prisma.specialist.updateMany({
              where: { id: { in: toFree } },
              data: { status: "AVAILABLE" },
            });
          }
        } catch {}
      }

      return NextResponse.json({ success: true, shift: closed });
    }

    return NextResponse.json({ success: false, error: "عملية غير صالحة" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
