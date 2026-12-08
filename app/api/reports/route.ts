import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCairoNow } from "@/lib/booking-time";

export const dynamic = "force-dynamic";

const ROLE_LABELS: Record<string, string> = {
  owner: "المالك",
  general_manager: "المدير العام",
  operations_manager: "مدير عمليات (دقن + حمام)",
  manager: "مدير فرع",
  cashier: "كاشير",
  specialist: "متخصص / خبيرة",
  sales: "طقم السيلز",
  booking_dispatcher: "سيلز وحجوزات",
  coordinator: "منسق صالة",
  receptionist: "استقبال",
  buffet: "بوفيه وضيافة",
  worker: "خدمات وضيافة",
  warehouse_manager: "مسئول مخزن",
  marketing: "تسويق",
};

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const cairoToday = getCairoNow().dateStr;
    const startDate = searchParams.get("startDate") || searchParams.get("date") || cairoToday;
    const endDate = searchParams.get("endDate") || startDate;
    const branchId = searchParams.get("branchId");
    const personType = searchParams.get("personType") || "ALL"; // ALL, SPECIALIST, SALES, CASHIER, BUFFET, MANAGER
    const personId = searchParams.get("personId") || "ALL";

    // DateTime window covering Cairo local day(s) cleanly
    const rangeStart = new Date(`${startDate}T00:00:00+02:00`);
    const rangeEnd = new Date(`${endDate}T23:59:59.999+02:00`);
    const branchFilter = branchId && branchId !== "ALL" ? { branchId } : {};

    const [branches, specialists, users, bookings, tickets, ledgers, attendances, discountRequests] =
      await Promise.all([
        prisma.branch.findMany({ select: { id: true, name: true, code: true, discountCode: true } }),
        prisma.specialist.findMany({
          where: { ...branchFilter, isActive: true },
          include: { branch: { select: { id: true, name: true } } },
          orderBy: [{ branchId: "asc" }, { chairNumber: "asc" }],
        }),
        prisma.user.findMany({
          where: {
            isActive: true,
            ...(branchId && branchId !== "ALL"
              ? { OR: [{ branchId }, { branchId: null }] }
              : {}),
          },
          include: { branch: { select: { id: true, name: true } } },
          orderBy: { createdAt: "asc" },
        }),
        prisma.booking.findMany({
          where: {
            ...branchFilter,
            OR: [
              { bookingDate: { gte: startDate, lte: endDate } },
              { createdAt: { gte: rangeStart, lte: rangeEnd } },
            ],
          },
          include: {
            branch: { select: { id: true, name: true } },
            specialist: { select: { id: true, name: true } },
            customer: { select: { id: true, name: true, phone: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.ticket.findMany({
          where: {
            ...branchFilter,
            status: "COMPLETED",
            OR: [
              { endTime: { gte: rangeStart, lte: rangeEnd } },
              { createdAt: { gte: rangeStart, lte: rangeEnd } },
            ],
          },
          include: {
            branch: { select: { id: true, name: true } },
            specialist: { select: { id: true, name: true, chairNumber: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.specialistLedger.findMany({
          where: {
            ...branchFilter,
            date: { gte: rangeStart, lte: rangeEnd },
          },
          include: {
            branch: { select: { id: true, name: true } },
            specialist: { select: { id: true, name: true } },
          },
          orderBy: { date: "desc" },
        }),
        prisma.attendanceRecord.findMany({
          where: {
            ...branchFilter,
            date: { gte: startDate, lte: endDate },
          },
          include: {
            branch: { select: { id: true, name: true } },
            user: { select: { id: true, name: true, username: true, role: true } },
          },
          orderBy: { checkInTime: "desc" },
        }),
        prisma.discountRequest.findMany({
          where: {
            ...branchFilter,
            createdAt: { gte: rangeStart, lte: rangeEnd },
          },
          include: {
            branch: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
      ]);

    // 1. Sales Team & Big Four Managers Bookings Summary (Who booked what, which branch, and when)
    const salesUsers = users.filter((u) =>
      [
        "sales",
        "booking_dispatcher",
        "coordinator",
        "receptionist",
        "operations_manager",
        "general_manager",
        "owner",
      ].includes(u.role)
    );

    const salesReportMap = new Map<string, any>();
    for (const su of salesUsers) {
      salesReportMap.set(su.id, {
        userId: su.id,
        userName: su.name,
        username: su.username,
        role: ROLE_LABELS[su.role] || su.role,
        totalBookings: 0,
        confirmedCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        pendingCount: 0,
        totalAmount: 0,
        bookings: [],
      });
    }

    for (const bk of bookings) {
      const creatorId = bk.createdByUserId || (bk.createdByName ? `name:${bk.createdByName}` : null);
      if (!creatorId) continue;

      if (!salesReportMap.has(creatorId)) {
        salesReportMap.set(creatorId, {
          userId: creatorId,
          userName: bk.createdByName || "فريق المبيعات",
          username: "",
          role: ROLE_LABELS[bk.createdByRole || "sales"] || "سيلز",
          totalBookings: 0,
          confirmedCount: 0,
          completedCount: 0,
          cancelledCount: 0,
          pendingCount: 0,
          totalAmount: 0,
          bookings: [],
        });
      }

      const entry = salesReportMap.get(creatorId);
      entry.totalBookings += 1;
      if (bk.status === "CONFIRMED" || bk.status === "IN_CHAIR" || bk.status === "WAITING_LOUNGE") {
        entry.confirmedCount += 1;
      } else if (bk.status === "COMPLETED") {
        entry.completedCount += 1;
      } else if (bk.status === "CANCELLED" || bk.status === "NO_SHOW") {
        entry.cancelledCount += 1;
      } else {
        entry.pendingCount += 1;
      }
      entry.totalAmount += Number(bk.totalAmount || 0);
      entry.bookings.push({
        id: bk.id,
        bookingNumber: bk.bookingNumber,
        branchName: bk.branch?.name || "",
        customerName: bk.customer?.name || "عميل",
        customerPhone: bk.customer?.phone || "",
        specialistName: bk.specialist?.name || "أول كرسي متاح",
        bookingDate: bk.bookingDate,
        timeSlot: bk.timeSlot,
        status: bk.status,
        totalAmount: bk.totalAmount,
        createdAt: bk.createdAt,
      });
    }

    const salesReport = Array.from(salesReportMap.values()).sort(
      (a, b) => b.totalBookings - a.totalBookings
    );

    // 2. Unified Staff & Specialists Individual Daily Report
    const staffReports: any[] = [];

    // 2A. All Active Specialists
    for (const sp of specialists) {
      const spTickets = tickets.filter((t) => t.specialistId === sp.id);
      const spLedgers = ledgers.filter((l) => l.specialistId === sp.id);
      const spAtt = attendances.filter((a) => (sp.userId ? a.userId === sp.userId : false));
      const spBookings = bookings.filter((b) => b.specialistId === sp.id);

      const servicesRevenue = spTickets.reduce((s, t) => s + Number(t.servicesTotal || 0), 0);
      const retailRevenue = spTickets.reduce((s, t) => s + Number(t.retailTotal || 0), 0);
      const commissions = spLedgers
        .filter((l) => l.type === "COMMISSION_EARNED")
        .reduce((s, l) => s + Number(l.amount || 0), 0);
      const tips = spLedgers
        .filter((l) => l.type === "TIP_EARNED")
        .reduce((s, l) => s + Number(l.amount || 0), 0);
      const advances = spLedgers
        .filter((l) => l.type === "ADVANCE_WITHDRAWAL")
        .reduce((s, l) => s + Number(l.amount || 0), 0);
      const bonuses = spLedgers
        .filter((l) => l.type === "BONUS")
        .reduce((s, l) => s + Number(l.amount || 0), 0);
      const deductions = spLedgers
        .filter((l) => l.type === "DEDUCTION")
        .reduce((s, l) => s + Number(l.amount || 0), 0);
      const payouts = spLedgers
        .filter((l) => l.type === "SALARY_PAYOUT")
        .reduce((s, l) => s + Number(l.amount || 0), 0);

      staffReports.push({
        id: `spec:${sp.id}`,
        entityId: sp.id,
        userId: sp.userId,
        personType: "SPECIALIST",
        name: sp.name,
        roleLabel: sp.roleCategory === "MANICURIST" ? "مانيكيريست 💅" : "متخصص / خبيرة ✂️",
        branchId: sp.branchId,
        branchName: sp.branch?.name || "",
        chairNumber: sp.chairNumber,
        commissionRate: sp.commissionRate,
        ticketsCount: spTickets.length,
        servicesRevenue,
        retailRevenue,
        commissions,
        tips,
        advances,
        bonuses,
        deductions,
        payouts,
        netPeriodBalance: commissions + tips + bonuses - deductions - advances - payouts,
        bookingsCount: spBookings.length,
        attendance: spAtt,
        tickets: spTickets.map((t) => ({
          id: t.id,
          ticketNumber: t.ticketNumber,
          customerName: t.customerName,
          services: t.services,
          retailItems: t.retailItems,
          servicesTotal: t.servicesTotal,
          retailTotal: t.retailTotal,
          discount: t.discount,
          discountPercent: t.discountPercent,
          discountApprovedBy: t.discountApprovedBy,
          tipAmount: t.tipAmount,
          finalAmount: t.finalAmount,
          paymentMethod: t.paymentMethod,
          createdAt: t.createdAt,
        })),
        ledgers: spLedgers,
      });
    }

    // 2B. Non-Specialist Staff (Cashiers, Sales, Buffet, Managers)
    for (const u of users) {
      if (u.role === "specialist") continue;
      const pType =
        u.role === "cashier"
          ? "CASHIER"
          : u.role === "buffet" || u.role === "worker"
          ? "BUFFET"
          : ["sales", "booking_dispatcher", "coordinator", "receptionist"].includes(u.role)
          ? "SALES"
          : "MANAGER";

      const uAtt = attendances.filter((a) => a.userId === u.id);
      const uTickets =
        u.role === "cashier"
          ? tickets.filter(
              (t) =>
                t.cashierName === u.name ||
                (t.branchId === u.branchId &&
                  u.name.split(" ")[0] &&
                  t.cashierName?.includes(u.name.split(" ")[0]))
            )
          : [];
      const uBookings = salesReportMap.get(u.id)?.bookings || [];
      const cashierCollected = uTickets.reduce((s, t) => s + Number(t.finalAmount || 0), 0);
      const cashierDiscounts = uTickets.reduce((s, t) => s + Number(t.discount || 0), 0);

      staffReports.push({
        id: `user:${u.id}`,
        entityId: u.id,
        userId: u.id,
        personType: pType,
        name: u.name,
        roleLabel: ROLE_LABELS[u.role] || u.role,
        branchId: u.branchId,
        branchName: u.branch?.name || "إشراف عام (دقن + حمام)",
        chairNumber: null,
        ticketsCount: uTickets.length,
        servicesRevenue: cashierCollected,
        retailRevenue: uTickets.reduce((s, t) => s + Number(t.retailTotal || 0), 0),
        commissions: 0,
        tips: 0,
        advances: 0,
        bonuses: 0,
        deductions: 0,
        payouts: 0,
        netPeriodBalance: cashierCollected - cashierDiscounts,
        bookingsCount: uBookings.length,
        attendance: uAtt,
        tickets: uTickets,
        bookings: uBookings,
        ledgers: [],
      });
    }

    const filteredStaffReports = staffReports.filter((st) => {
      if (personType !== "ALL" && st.personType !== personType) return false;
      if (personId !== "ALL" && st.id !== personId && st.entityId !== personId) return false;
      return true;
    });

    // 3. End-of-Day Discounts Audit Summary
    const discountedTickets = tickets
      .filter((t) => Number(t.discount || 0) > 0)
      .map((t) => ({
        id: t.id,
        ticketNumber: t.ticketNumber,
        branchName: t.branch?.name || "",
        cashierName: t.cashierName || "كاشير",
        customerName: t.customerName,
        originalAmount: Number(t.servicesTotal || 0) + Number(t.retailTotal || 0),
        discountPercent: t.discountPercent || 0,
        discountAmount: t.discount,
        discountCodeUsed: t.discountCodeUsed || "-",
        discountApprovedBy: t.discountApprovedBy || "مباشر",
        finalAmount: t.finalAmount,
        createdAt: t.createdAt,
      }));

    return NextResponse.json({
      success: true,
      startDate,
      endDate,
      branches,
      salesReport,
      staffReports: filteredStaffReports,
      discountsReport: {
        requests: discountRequests,
        discountedTickets,
        totalDiscountValue: discountedTickets.reduce((s, d) => s + Number(d.discountAmount || 0), 0),
      },
      summary: {
        totalTickets: tickets.length,
        totalRevenue: tickets.reduce((s, t) => s + Number(t.finalAmount || 0), 0),
        totalDiscounts: tickets.reduce((s, t) => s + Number(t.discount || 0), 0),
        totalBookings: bookings.length,
        attendanceCount: attendances.length,
      },
    });
  } catch (error: any) {
    console.error("Reports API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
