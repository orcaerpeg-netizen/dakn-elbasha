import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendPushNotifications } from "@/lib/push";
import { getSalonBusinessDayStart } from "@/lib/business-day";
import {
  adjustRetailInventoryDelta,
  performTicketEdit,
  performTicketRefund,
  replaceCommissionAndTipLedgers,
} from "@/lib/ticket-mutations";

const BIG_FOUR_ROLES = new Set(["owner", "general_manager", "operations_manager"]);

async function verifyBigFourActor(body: any) {
  const { actorUserId, authUsername, authPassword, authPin } = body;

  if (actorUserId) {
    const actor = await prisma.user.findUnique({ where: { id: actorUserId } });
    if (actor && actor.isActive && BIG_FOUR_ROLES.has(actor.role)) {
      return actor;
    }
  }

  if (authUsername?.trim() && authPassword?.trim()) {
    const clean = authUsername.trim().toLowerCase();
    const aliasMap: Record<string, string[]> = {
      bibo: ["ahmed-bibo", "bibo", "bebo"],
      bebo: ["ahmed-bibo", "bebo", "bibo"],
      "ahmed-bibo": ["ahmed-bibo"],
      shimaa: ["shimaa", "madam-shimaa"],
    };
    const candidates = aliasMap[clean] || [clean];
    const actor = await prisma.user.findFirst({
      where: { username: { in: candidates } },
    });
    if (
      actor &&
      actor.isActive &&
      BIG_FOUR_ROLES.has(actor.role) &&
      actor.passwordHash === authPassword.trim() &&
      (!actor.pin || actor.pin === authPin?.trim())
    ) {
      return actor;
    }
  }

  return null;
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const ticketNumber = searchParams.get("ticketNumber");
    if (ticketNumber) {
      const ticket = await prisma.ticket.findFirst({
        where: {
          OR: [{ ticketNumber: ticketNumber.trim() }, { id: ticketNumber.trim() }],
        },
        select: {
          id: true,
          ticketNumber: true,
          customerName: true,
          services: true,
          retailItems: true,
          servicesTotal: true,
          retailTotal: true,
          discount: true,
          tipAmount: true,
          finalAmount: true,
          paymentMethod: true,
          status: true,
          cashierName: true,
          chairNumber: true,
          notes: true,
          refundedBy: true,
          refundReason: true,
          createdAt: true,
          updatedAt: true,
          branch: { select: { name: true, address: true, phone: true } },
          specialist: { select: { name: true } },
          customer: { select: { name: true, phone: true } },
        },
      });
      return NextResponse.json({ success: Boolean(ticket), ticket: ticket || null });
    }
    const branchId = searchParams.get("branchId");
    const specialistId = searchParams.get("specialistId");
    const status = searchParams.get("status");
    const activeOnly = searchParams.get("activeOnly") === "true";
    const includeHistory = searchParams.get("includeHistory") === "true";
    const prepaidQueue = searchParams.get("prepaidQueue") === "true";
    const prepaidActive = searchParams.get("prepaidActive") === "true";
    const takeLimit = Math.min(200, Math.max(20, Number(searchParams.get("limit") || 80)));

    const where: any = {};
    if (branchId && branchId !== "ALL") where.branchId = branchId;

    if (prepaidQueue) {
      where.status = "COMPLETED";
      where.isPrepaid = true;
      where.prepaidEnteredAt = null;
      where.createdAt = { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) };
      if (specialistId) {
        where.OR = [{ specialistId }, { specialistId: null }];
      }
    } else if (prepaidActive) {
      where.status = "COMPLETED";
      where.isPrepaid = true;
      where.prepaidEnteredAt = { not: null };
      where.durationMinutes = null;
      if (specialistId) where.specialistId = specialistId;
    } else {
      if (specialistId) where.specialistId = specialistId;
      if (activeOnly) {
        where.status = { in: ["WAITING", "IN_CHAIR", "READY_FOR_CASHIER"] };
      } else if (includeHistory) {
        where.status = { in: ["COMPLETED", "REFUNDED"] };
      } else if (status) {
        where.status = status.includes(",") ? { in: status.split(",") } : status;
      }
    }

    const tickets = await prisma.ticket.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      include: {
        specialist: {
          select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
        },
        branch: { select: { id: true, name: true, code: true } },
        customer: { select: { id: true, name: true, phone: true, vipLevel: true } },
      },
      take: takeLimit,
    });

    return NextResponse.json({ success: true, tickets });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      specialistId,
      branchId,
      customerName,
      customerPhone,
      customerId,
      bookingId,
      parentTicketId,
      parentTicketNumber,
      isSupplementaryAddon,
      initialServices,
      initialRetailItems,
      buffetOrderItems,
      status: requestedStatus,
      waitingMode,
      isDirectRetail,
      isPrepaid,
      notes,
    } = body;

    const prepaidMode = Boolean(isPrepaid);
    const addonMode = Boolean(isSupplementaryAddon);
    const directSale =
      !addonMode &&
      (Boolean(isDirectRetail) ||
        (!prepaidMode && !specialistId && requestedStatus === "READY_FOR_CASHIER"));
    const resolvedCustomerName =
      typeof customerName === "string" && customerName.trim().length > 0
        ? customerName.trim()
        : directSale
        ? "عميل شراء مباشر"
        : "عميل صالون";

    if (!branchId || (!directSale && !prepaidMode && !addonMode && !specialistId)) {
      return NextResponse.json(
        { success: false, error: "بيانات الفرع والمتخصص مطلوبة" },
        { status: 400 }
      );
    }

    let specialist: any = null;
    if (!directSale && specialistId) {
      specialist = await prisma.specialist.findUnique({
        where: { id: specialistId },
      });
      if (!specialist) {
        return NextResponse.json({ success: false, error: "المتخصص غير موجود" }, { status: 404 });
      }
    }

    const ticketNumber = addonMode
      ? `ADD-${Math.floor(1000 + Math.random() * 9000)}`
      : prepaidMode
      ? `PRE-${Math.floor(1000 + Math.random() * 9000)}`
      : directSale
      ? `POS-${Math.floor(1000 + Math.random() * 9000)}`
      : `CHAIR-${Math.floor(1000 + Math.random() * 9000)}`;
    const isWaiting = !directSale && !prepaidMode && !addonMode && requestedStatus === "WAITING";
    const resolvedStatus =
      directSale || prepaidMode || addonMode ? "READY_FOR_CASHIER" : isWaiting ? "WAITING" : "IN_CHAIR";

    // Prepare initial services & retail/buffet add-ons
    const servicesList = directSale ? [] : initialServices || [];
    const retailList = Array.isArray(initialRetailItems) ? initialRetailItems : [];
    const servicesTotal = servicesList.reduce((sum: number, s: any) => sum + Number(s.price || 0), 0);
    const retailTotal = retailList.reduce((sum: number, r: any) => sum + Number(r.total || r.price || 0), 0);

    const ticketNotes =
      notes ||
      (addonMode
        ? `🔗 شيك إضافي للعميلة (${resolvedCustomerName})${parentTicketNumber ? ` — تابع لشيك #${parentTicketNumber}` : ""}`
        : prepaidMode
        ? "💳 دفع مسبق وإصدار شيك قبل دخول الخدمة (حمام الباشا)"
        : directSale
        ? "فاتورة بيع مباشر من الكاشير 🛍️"
        : isWaiting
        ? waitingMode === "FIRST_AVAILABLE"
          ? "🛋️ صالة الاستراحة: في انتظار أول كابتن يفضى"
          : `🛋️ صالة الاستراحة: طلب كابتن (${specialist?.name}) بالاسم`
        : null);

    const linkedBooking = bookingId
      ? await prisma.booking.findUnique({
          where: { id: bookingId },
          select: { packageGroupId: true, offerTitle: true },
        })
      : null;

    const ticket = await prisma.ticket.create({
      data: {
        ticketNumber,
        branchId,
        specialistId: directSale ? null : specialistId || null,
        chairNumber: directSale ? 0 : specialist?.chairNumber || 0,
        customerId: customerId || null,
        customerName: resolvedCustomerName,
        customerPhone: customerPhone?.trim() || null,
        status: resolvedStatus,
        isPrepaid: prepaidMode,
        bookingId: bookingId || null,
        parentTicketId: parentTicketId || null,
        parentTicketNumber: parentTicketNumber || null,
        packageGroupId: body.packageGroupId || linkedBooking?.packageGroupId || null,
        offerTitle: body.offerTitle || linkedBooking?.offerTitle || null,
        services: JSON.stringify(servicesList),
        retailItems: JSON.stringify(retailList),
        servicesTotal,
        retailTotal,
        finalAmount: servicesTotal + retailTotal,
        startTime: new Date(),
        ...(addonMode ? { endTime: new Date() } : {}),
        notes: ticketNotes,
      },
      include: {
        specialist: {
          select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
        },
        branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
        customer: { select: { id: true, name: true, phone: true } },
      },
    });

    // Update specialist status to WITH_CLIENT only if actually seated on chair
    if (!directSale && !isWaiting && !prepaidMode && !addonMode && specialistId) {
      await prisma.specialist.update({
        where: { id: specialistId },
        data: { status: "WITH_CLIENT" },
      });
    }

    // Record linked BuffetOrder logs when supplementary check includes Buffet / Hammam supply items
    if (Array.isArray(buffetOrderItems) && buffetOrderItems.length > 0) {
      for (const bi of buffetOrderItems) {
        try {
          const qty = Math.max(1, Number(bi.qty || 1));
          const uCost = Number(bi.costPrice || 0);
          const uPrice = Number(bi.price || 0);
          await prisma.buffetOrder.create({
            data: {
              branchId,
              itemId: bi.id || null,
              itemName: bi.nameAr,
              category: bi.category || "HOT_DRINK",
              quantity: qty,
              usageType: "CLIENT_CHARGED",
              unitCost: uCost,
              totalCost: uCost * qty,
              unitPrice: uPrice,
              totalPrice: uPrice * qty,
              recipientName: resolvedCustomerName,
              chairNumber: specialist?.chairNumber || null,
              specialistId: specialist?.id || null,
              specialistName: specialist?.name || null,
              ticketId: ticket.id,
              ticketNumber: ticket.ticketNumber,
              recordedByName: body.recordedByName || "الكاشير / المختص",
              notes: parentTicketNumber ? `تابع لشيك #${parentTicketNumber}` : null,
            },
          });
        } catch {}
      }
    }

    // If coming from a booking, update booking status (unless prepaid-pending at cashier or add-on)
    if (bookingId && !prepaidMode && !addonMode) {
      await prisma.booking.update({
        where: { id: bookingId },
        data: { status: isWaiting ? "WAITING_LOUNGE" : "IN_CHAIR" },
      });
    }

    return NextResponse.json({ success: true, ticket });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { ticketId, action } = body;

    if (!ticketId) {
      return NextResponse.json({ success: false, error: "معرف التذكرة مطلوب" }, { status: 400 });
    }

    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { specialist: true },
    });

    if (!ticket) {
      return NextResponse.json({ success: false, error: "التذكرة غير موجودة" }, { status: 404 });
    }

    let services: any[] = [];
    try {
      services = typeof ticket.services === "string" ? JSON.parse(ticket.services) : ticket.services || [];
    } catch {
      services = [];
    }

    let retailItems: any[] = [];
    try {
      retailItems = typeof ticket.retailItems === "string" ? JSON.parse(ticket.retailItems) : ticket.retailItems || [];
    } catch {
      retailItems = [];
    }

    // 0. SEAT WAITING CLIENT ON CHAIR (Walk-in or Waiting lounge customer admitted to chair)
    if (action === "SEAT_NOW" || action === "SEAT_WAITING_CLIENT") {
      const targetSpecialistId = body.specialistId || ticket.specialistId;
      const targetSpecialist = await prisma.specialist.findUnique({
        where: { id: targetSpecialistId },
      });

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          status: "IN_CHAIR",
          specialistId: targetSpecialistId,
          chairNumber: targetSpecialist?.chairNumber || ticket.chairNumber,
          startTime: new Date(),
          notes: body.notes !== undefined ? body.notes : ticket.notes,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      if (targetSpecialistId) {
        await prisma.specialist.update({
          where: { id: targetSpecialistId },
          data: { status: "WITH_CLIENT" },
        });
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 0.1 CANCEL WAITING TICKET OR DISMISS DUPLICATE/STALE OPEN TICKET
    if (action === "CANCEL_WAITING" || action === "CANCEL_TICKET" || action === "CLOSE_DUPLICATE_OR_STALE") {
      if (action === "CLOSE_DUPLICATE_OR_STALE") {
        const actorRole = String(body.actorRole || "");
        const startOfToday = getSalonBusinessDayStart();
        const isOldTicket = new Date(ticket.createdAt).getTime() < startOfToday.getTime();
        const isMgmt = BIG_FOUR_ROLES.has(actorRole);
        if (!isMgmt && !isOldTicket) {
          return NextResponse.json(
            { success: false, error: "إغلاق شيك اليوم بدون تحصيل متاح فقط للإدارة (أحمد بيبو / مدام شيماء / المدير العام / المالك)" },
            { status: 403 }
          );
        }
      }

      const actorStamp = body.actorName ? ` — [${body.reason || "إغلاق وإزالة من القائمة"}: ${body.actorName}]` : "";
      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          status: "CANCELLED",
          endTime: new Date(),
          ...(actorStamp ? { notes: `${ticket.notes || ""}${actorStamp}`.trim() } : {}),
        },
      });

      if (ticket.status === "IN_CHAIR" && ticket.specialistId) {
        await prisma.specialist.update({
          where: { id: ticket.specialistId },
          data: { status: "AVAILABLE" },
        });
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 1. ADD SERVICE (Called by Barber on chair pad)
    if (action === "ADD_SERVICE") {
      const { serviceId, nameAr, price } = body;
      if (!nameAr || price === undefined) {
        return NextResponse.json({ success: false, error: "بيانات الخدمة غير مكتملة" }, { status: 400 });
      }

      services.push({
        id: serviceId || `srv-${Date.now()}`,
        nameAr,
        price: Number(price),
        addedAt: new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" }),
      });

      const servicesTotal = services.reduce((sum, s) => sum + Number(s.price || 0), 0);
      const retailTotal = retailItems.reduce((sum, r) => sum + Number(r.total || 0), 0);
      const finalAmount = servicesTotal + retailTotal - Number(ticket.discount || 0);

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          services: JSON.stringify(services),
          servicesTotal,
          finalAmount,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 1.1 BULK UPDATE SERVICES (Called by Barber on chair pad or Cashier)
    if (action === "UPDATE_SERVICES") {
      const { services: newServicesList } = body;
      const sList = Array.isArray(newServicesList) ? newServicesList : [];
      const servicesTotal = sList.reduce((sum: number, s: any) => sum + Number(s.price || 0), 0);
      const retailTotal = retailItems.reduce((sum: number, r: any) => sum + Number(r.total || 0), 0);
      const finalAmount = Math.max(0, servicesTotal + retailTotal - Number(ticket.discount || 0) + Number(ticket.tipAmount || 0));

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          services: JSON.stringify(sList),
          servicesTotal,
          finalAmount,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 1.2 SUPERVISOR APPROVAL WORKFLOW FOR CANCELLATION
    if (action === "REQUEST_CANCELLATION") {
      const { reason, requestedBy } = body;
      const cancelNote = `⚠️ [طلب إلغاء معلق للمشرف: ${reason || "تعديل بالخطأ"}] - مقدم الطلب: ${requestedBy || "الكاشير"}`;
      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          notes: ticket.notes ? `${ticket.notes} | ${cancelNote}` : cancelNote,
        },
      });
      return NextResponse.json({
        success: true,
        ticket: updated,
        message: "تم إرسال طلب الإلغاء للمشرف العام والمدير بنجاح",
      });
    }

    if (action === "APPROVE_CANCELLATION") {
      const { approvedBy } = body;
      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          status: "CANCELLED",
          notes: `${ticket.notes || ""} | [تم اعتماد الإلغاء رسمياً بواسطة: ${approvedBy || "المشرف العام"}]`,
          endTime: new Date(),
        },
      });
      if (ticket.status === "IN_CHAIR" && ticket.specialistId) {
        await prisma.specialist.update({
          where: { id: ticket.specialistId },
          data: { status: "AVAILABLE" },
        });
      }
      return NextResponse.json({ success: true, ticket: updated, message: "تم اعتماد إلغاء التذكرة بنجاح" });
    }

    if (action === "REJECT_CANCELLATION") {
      const { rejectedBy, rejectionReason } = body;
      const cleanedNote = (ticket.notes || "").replace(/⚠️ \[طلب إلغاء معلق.*?\]/g, "").trim();
      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          notes: `${cleanedNote} | [تم رفض طلب الإلغاء: ${rejectionReason || "غير مصرح"} - بواسطة: ${rejectedBy || "المشرف"}]`,
        },
      });
      return NextResponse.json({ success: true, ticket: updated, message: "تم رفض طلب الإلغاء وبقاء الفاتورة سارية" });
    }

    // 2. REMOVE SERVICE
    if (action === "REMOVE_SERVICE") {
      const { index } = body;
      if (index === undefined || index < 0 || index >= services.length) {
        return NextResponse.json({ success: false, error: "فهرس الخدمة غير صحيح" }, { status: 400 });
      }

      services.splice(index, 1);
      const servicesTotal = services.reduce((sum, s) => sum + Number(s.price || 0), 0);
      const retailTotal = retailItems.reduce((sum, r) => sum + Number(r.total || 0), 0);
      const finalAmount = servicesTotal + retailTotal - Number(ticket.discount || 0);

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          services: JSON.stringify(services),
          servicesTotal,
          finalAmount,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 3. ADD RETAIL BEAUTY PRODUCT
    if (action === "ADD_RETAIL") {
      const { productId, nameAr, price, qty } = body;
      const quantity = Number(qty || 1);
      const unitPrice = Number(price || 0);
      const total = unitPrice * quantity;

      retailItems.push({
        id: productId || `prod-${Date.now()}`,
        nameAr,
        price: unitPrice,
        qty: quantity,
        total,
      });

      // Update product stock if productId exists
      if (productId) {
        try {
          await prisma.product.update({
            where: { id: productId },
            data: { stockQty: { decrement: quantity } },
          });
        } catch {}
      }

      const servicesTotal = services.reduce((sum, s) => sum + Number(s.price || 0), 0);
      const retailTotal = retailItems.reduce((sum, r) => sum + Number(r.total || 0), 0);
      const finalAmount = servicesTotal + retailTotal - Number(ticket.discount || 0);

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          retailItems: JSON.stringify(retailItems),
          retailTotal,
          finalAmount,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 4. FINISH CHAIR (Barber done with styling -> export to cashier)
    if (action === "FINISH_CHAIR") {
      const endTime = new Date();
      const startTime = ticket.startTime ? new Date(ticket.startTime) : endTime;
      const durationMinutes = Math.max(1, Math.round((endTime.getTime() - startTime.getTime()) / 60000));

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          status: "READY_FOR_CASHIER",
          endTime,
          durationMinutes,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      // Free chair
      if (ticket.specialistId) {
        await prisma.specialist.update({
          where: { id: ticket.specialistId },
          data: { status: "AVAILABLE" },
        });
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 5. SETTLE CASHIER (Cashier takes payment, prints thermal receipt)
    if (action === "SETTLE_CASHIER") {
      // Idempotency guard: if already settled, return current completed ticket without double-charging
      if (ticket.status === "COMPLETED") {
        const already = await prisma.ticket.findUnique({
          where: { id: ticketId },
          include: {
            specialist: {
              select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
            },
            branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
            customer: { select: { id: true, name: true, phone: true } },
          },
        });
        return NextResponse.json({ success: true, alreadyCompleted: true, ticket: already || ticket });
      }

      const { paymentMethod, discount, tipAmount, cashierName, notes, customerName, customerPhone, specialistId } = body;
      const discountNum = Number(discount || 0);
      const tipNum = Number(tipAmount || 0);
      const finalTotal = Math.max(0, ticket.servicesTotal + ticket.retailTotal - discountNum + tipNum);

      const endTime = ticket.endTime || new Date();
      const finalCustName = (customerName && customerName.trim()) || ticket.customerName;
      const finalCustPhone = (customerPhone && customerPhone.trim()) || ticket.customerPhone;
      const resolvedSpecId =
        specialistId !== undefined ? (specialistId || null) : ticket.specialistId;

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          status: "COMPLETED",
          paymentMethod: paymentMethod || "CASH",
          discount: discountNum,
          tipAmount: tipNum,
          finalAmount: finalTotal,
          cashierName: cashierName || "كاشير مجموعة الباشا VIP",
          notes: notes !== undefined ? notes : ticket.notes,
          endTime,
          customerName: finalCustName,
          customerPhone: finalCustPhone,
          specialistId: resolvedSpecId,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      // Update customer loyalty if registered (and auto-promote MARKETING_LEAD -> SERVICE_CLIENT)
      if (ticket.customerId) {
        try {
          await prisma.customer.update({
            where: { id: ticket.customerId },
            data: {
              customerType: "SERVICE_CLIENT",
              totalVisits: { increment: 1 },
              totalSpent: { increment: finalTotal },
              lastVisitAt: new Date(),
            },
          });
        } catch {}
      }

      // Mark linked booking as CONFIRMED/COMPLETED note if prepaid
      if (ticket.isPrepaid && ticket.bookingId) {
        try {
          await prisma.booking.update({
            where: { id: ticket.bookingId },
            data: {
              status: "CONFIRMED",
              notes: `💳 تم الدفع المسبق بشيك رقم #${ticket.ticketNumber} (${finalTotal} ج.م)`,
            },
          });
        } catch {}
      }

      // Record commission ONLY when a specialist actually performed salon services (never on direct retail sales)
      let settledSpec = ticket.specialist;
      if (resolvedSpecId && (!settledSpec || settledSpec.id !== resolvedSpecId)) {
        settledSpec = await prisma.specialist.findUnique({ where: { id: resolvedSpecId } });
      }
      await replaceCommissionAndTipLedgers({
        ticketNumber: ticket.ticketNumber,
        branchId: ticket.branchId,
        specialistId: settledSpec?.id || null,
        commissionRate: settledSpec?.commissionRate || 20,
        servicesTotal: ticket.servicesTotal,
        tipAmount: tipNum,
        customerName: finalCustName,
        recordedBy: cashierName || "الكاشير",
        shouldCreate: Boolean(settledSpec && resolvedSpecId && ticket.servicesTotal > 0),
      });

      // ----------------------------------------------------
      // AUTOMATIC RAW MATERIAL CONSUMPTION (خصم استهلاك الخامات حسب الريسبي أو قاعدة الذقن)
      // ----------------------------------------------------
      try {
        const ticketServices: any[] = typeof updated.services === "string" ? JSON.parse(updated.services) : updated.services || [];
        const today = new Date().toISOString().split("T")[0];

        const serviceIds = ticketServices.map((s) => s.id).filter(Boolean);
        const dbServices = serviceIds.length > 0
          ? await prisma.service.findMany({ where: { id: { in: serviceIds } } })
          : [];
        const dbById = new Map(dbServices.map((ds) => [ds.id, ds]));

        let anyRecipeExecuted = false;
        for (const item of ticketServices) {
          const dbSrv = item.id ? dbById.get(item.id) : null;
          let recipeList: any[] = [];
          if (dbSrv?.materialRecipe) {
            try {
              const parsed = JSON.parse(dbSrv.materialRecipe);
              if (Array.isArray(parsed)) recipeList = parsed;
            } catch {}
          }
          if (recipeList.length === 0) continue;
          anyRecipeExecuted = true;

          for (const ing of recipeList) {
            const qty = Math.max(0.01, Number(ing.qty || 1));
            const matchConds: any[] = [];
            if (ing.barcode) matchConds.push({ barcode: ing.barcode });
            if (ing.productId) matchConds.push({ id: ing.productId });
            if (ing.nameAr) matchConds.push({ nameAr: ing.nameAr });
            if (matchConds.length === 0) continue;

            const branchMat = await prisma.product.findFirst({
              where: {
                branchId: ticket.branchId,
                isActive: true,
                OR: matchConds,
              },
            });

            const fallbackCentral = !branchMat
              ? await prisma.product.findFirst({
                  where: { isActive: true, OR: matchConds },
                })
              : null;

            const targetProd = branchMat || fallbackCentral;
            if (targetProd) {
              if (branchMat && branchMat.stockQty > 0) {
                const dec = Math.min(branchMat.stockQty, Math.ceil(qty));
                await prisma.product.update({
                  where: { id: branchMat.id },
                  data: { stockQty: { decrement: dec } },
                });
              }
              await prisma.materialConsumptionLog.create({
                data: {
                  productId: targetProd.id,
                  branchId: ticket.branchId,
                  ticketId: ticket.id,
                  specialistId: ticket.specialistId,
                  serviceName: item.nameAr || dbSrv?.nameAr || "خدمة",
                  quantityConsumed: qty,
                  unit: ing.unit || targetProd.unit || "قطعة",
                  reason: "AUTO_SERVICE_RULE",
                  date: today,
                  notes: `خصم ريسبي آلي (${item.nameAr || dbSrv?.nameAr}): ${qty} ${ing.unit || targetProd.unit} لتذكرة #${ticket.ticketNumber}`,
                },
              });
            }
          }
        }

        // Legacy fallback when no recipe was configured for beard shave
        const hasBeardShave = !anyRecipeExecuted && ticketServices.some(
          (s) => (s.nameAr && (s.nameAr.includes("دقن") || s.nameAr.includes("ذقن") || s.nameAr.includes("موس"))) || s.category === "BEARD"
        );

        if (hasBeardShave) {
          const bladeProduct = await prisma.product.findFirst({
            where: {
              usageType: "CONSUMABLE",
              branchId: ticket.branchId,
              isActive: true,
              OR: [
                { nameAr: { contains: "شفرة" } },
                { nameAr: { contains: "شفرات" } },
                { nameAr: { contains: "موس" } },
              ],
            },
          });

          if (bladeProduct && bladeProduct.stockQty > 0) {
            await prisma.product.update({
              where: { id: bladeProduct.id },
              data: { stockQty: { decrement: 1 } },
            });

            await prisma.materialConsumptionLog.create({
              data: {
                productId: bladeProduct.id,
                branchId: ticket.branchId,
                ticketId: ticket.id,
                specialistId: ticket.specialistId,
                serviceName: "حلاقة وتحديد ذقن بالموس",
                quantityConsumed: 1,
                unit: bladeProduct.unit || "شفرة",
                reason: "AUTO_SERVICE_RULE",
                date: today,
                notes: `خصم آلي: 1 ${bladeProduct.unit || "شفرة"} لتذكرة #${ticket.ticketNumber} للعميل (${ticket.customerName})`,
              },
            });
          }
        }
      } catch (matErr) {
        console.error("Auto material consumption error:", matErr);
      }

      try {
        await sendPushNotifications(
          { roles: ["owner", "general_manager", "operations_manager", "manager"] },
          {
            title: `🧾 ريسيت جديد #${updated.ticketNumber} (${updated.branch?.name || "الفرع"})`,
            body: `المبلغ: ${updated.finalAmount} ج.م (${updated.paymentMethod || "CASH"}) • العميل: ${updated.customerName} • المختص: ${updated.specialist?.name || "كاشير"} • الكاشير: ${updated.cashierName || "كاشير"}`,
            url: `/receipt?ticket=${encodeURIComponent(updated.ticketNumber)}`,
            tag: `basha-receipt-${updated.id}`,
            requireInteraction: false,
          }
        );
      } catch {}

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 6. MARK PREPAID HAMMAM CLIENT AS ENTERED SERVICE STATION
    if (action === "ENTER_PREPAID_SERVICE") {
      const targetSpecId = body.specialistId || ticket.specialistId;
      const spec = targetSpecId
        ? await prisma.specialist.findUnique({ where: { id: targetSpecId } })
        : null;

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          prepaidEnteredAt: new Date(),
          specialistId: targetSpecId || null,
          chairNumber: spec?.chairNumber || ticket.chairNumber,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      if (targetSpecId) {
        await prisma.specialist.update({
          where: { id: targetSpecId },
          data: { status: "WITH_CLIENT" },
        });
        if (ticket.status === "COMPLETED" && ticket.servicesTotal > 0) {
          await replaceCommissionAndTipLedgers({
            ticketNumber: ticket.ticketNumber,
            branchId: ticket.branchId,
            specialistId: targetSpecId,
            commissionRate: spec?.commissionRate || 20,
            servicesTotal: ticket.servicesTotal,
            tipAmount: Number(ticket.tipAmount || 0),
            customerName: ticket.customerName,
            recordedBy: spec?.name || "حمام الباشا",
            shouldCreate: true,
          });
        }
      }

      if (ticket.bookingId) {
        try {
          await prisma.booking.update({
            where: { id: ticket.bookingId },
            data: { status: "IN_CHAIR" },
          });
        } catch {}
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 6.1 FINISH PREPAID SERVICE AT HAMMAM (Already paid beforehand -> release specialist station)
    if (action === "FINISH_PREPAID_SERVICE") {
      const startRef = ticket.prepaidEnteredAt || ticket.startTime || new Date();
      const dur = Math.max(1, Math.round((Date.now() - new Date(startRef).getTime()) / 60000));

      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: { durationMinutes: dur },
      });

      if (ticket.specialistId) {
        await prisma.specialist.update({
          where: { id: ticket.specialistId },
          data: { status: "AVAILABLE" },
        });
      }

      if (ticket.bookingId) {
        try {
          await prisma.booking.update({
            where: { id: ticket.bookingId },
            data: { status: "COMPLETED" },
          });
        } catch {}
      }

      return NextResponse.json({ success: true, ticket: updated });
    }

    // 7. BIG FOUR ONLY: REFUND AN ISSUED CHECK (استرجاع شيك بعد الدفع)
    if (action === "REFUND_TICKET") {
      const actor = await verifyBigFourActor(body);
      if (!actor) {
        return NextResponse.json(
          { success: false, error: "غير مصرح: استرجاع الشيكات متاح فقط للإدارة العليا (الأربعة الكبار)" },
          { status: 403 }
        );
      }

      const res = await performTicketRefund({
        ticketId,
        actorName: actor.name,
        reason: body.reason,
      });

      return NextResponse.json({ success: true, ...res });
    }

    // 8. BIG FOUR ONLY: EDIT AN ISSUED CHECK AFTER COMPLETION (تعديل شيك بعد إصداره)
    if (action === "EDIT_TICKET") {
      const actor = await verifyBigFourActor(body);
      if (!actor) {
        return NextResponse.json(
          { success: false, error: "غير مصرح: تعديل الشيكات بعد الإصدار متاح فقط للأربعة الكبار" },
          { status: 403 }
        );
      }

      const res = await performTicketEdit({
        ticketId,
        actorName: actor.name,
        customerName: body.customerName,
        customerPhone: body.customerPhone,
        specialistId: body.specialistId,
        paymentMethod: body.paymentMethod,
        services: body.services,
        retailItems: body.retailItems,
        discount: body.discount,
        tipAmount: body.tipAmount,
        reason: body.reason,
        notes: body.notes,
      });

      return NextResponse.json({ success: true, ...res });
    }

    // 9. BIG FOUR ONLY: RESTORE A REFUNDED CHECK BACK TO READY_FOR_CASHIER (إعادة تفعيل شيك مسترجع بالخطأ للتحصيل)
    if (action === "RESTORE_REFUNDED") {
      const actor = await verifyBigFourActor(body);
      if (!actor) {
        return NextResponse.json(
          { success: false, error: "غير مصرح: إعادة تفعيل الشيكات المسترجعة متاح فقط للإدارة العليا (الأربعة الكبار)" },
          { status: 403 }
        );
      }
      if (ticket.status !== "REFUNDED") {
        return NextResponse.json(
          { success: false, error: "هذا الشيك ليس في حالة مسترجع" },
          { status: 400 }
        );
      }

      const restoreNote = `♻️ [تم إعادة تفعيل الشيك للتحصيل بواسطة: ${actor.name}]`;
      const updated = await prisma.ticket.update({
        where: { id: ticketId },
        data: {
          status: "READY_FOR_CASHIER",
          refundedBy: null,
          refundedAt: null,
          refundReason: null,
          notes: ticket.notes ? `${ticket.notes} | ${restoreNote}` : restoreNote,
        },
        include: {
          specialist: {
            select: { id: true, name: true, photo: true, chairNumber: true, status: true, commissionRate: true },
          },
          branch: { select: { id: true, name: true, code: true, address: true, phone: true } },
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      return NextResponse.json({ success: true, ticket: updated });
    }

    return NextResponse.json({ success: false, error: "عملية غير صالحة" }, { status: 400 });
  } catch (error: any) {
    console.error("Ticket action error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
