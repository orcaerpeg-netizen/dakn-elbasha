"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { clearStaffSession, readStaffSession } from "@/lib/staff-session";
import {
  buildHammamDeptSlipHtml,
  extractHammamDeptOrder,
  getOrderedHammamDepartments,
  HammamDeptKey,
  HammamDeptOrder,
} from "@/lib/hammam-slips";
import {
  Scissors,
  Printer,
  CheckCircle2,
  Clock,
  User,
  ShoppingBag,
  DollarSign,
  Plus,
  Trash2,
  RefreshCw,
  LogOut,
  CreditCard,
  Banknote,
  Smartphone,
  Sparkles,
  ShieldCheck,
  Search,
  Tag,
  AlertCircle,
  Users,
  Lock,
  Receipt,
  Wallet,
  FileText,
  Barcode,
  Share2,
  ExternalLink,
  QrCode,
  Eye,
  Check,
  Coffee,
  Package,
  Truck,
  Star,
  Archive,
  Calendar,
} from "lucide-react";
import QRCode from "qrcode";
import { generateCode128Svg } from "@/lib/barcode-svg";
import { playAttendanceChime } from "@/lib/attendance-sound";
import PrinterDiagnosticsTool from "@/components/PrinterDiagnosticsTool";
import PwaInstallButton from "@/components/PwaInstallButton";
import BranchWarehouseModal from "@/components/BranchWarehouseModal";
import ShiftDetailedReportModal, { buildShiftDetailedHtmlReport } from "@/components/ShiftDetailedReportModal";
import TicketManagePanel from "@/components/TicketManagePanel";
import HammamPrepayModal from "@/components/HammamPrepayModal";
import HammamAddonModal from "@/components/HammamAddonModal";
import AdminNewBookingModal from "@/components/AdminNewBookingModal";

export default function CashierPosPage() {
  const router = useRouter();

  // Auth State
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>("");
  const [branches, setBranches] = useState<any[]>([]);

  // Tickets & Products & Specialists
  const [tickets, setTickets] = useState<any[]>([]);
  const [retailProducts, setRetailProducts] = useState<any[]>([]);
  const [specialists, setSpecialists] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [showShiftModal, setShowShiftModal] = useState<boolean>(false);
  const [showPrinterModal, setShowPrinterModal] = useState<boolean>(false);
  const [showPrepayModal, setShowPrepayModal] = useState<boolean>(false);
  const [showAddonModal, setShowAddonModal] = useState<boolean>(false);
  const [addonInitialParent, setAddonInitialParent] = useState<any>(null);
  const [showTicketHistoryModal, setShowTicketHistoryModal] = useState<boolean>(false);
  const [showPosBookingModal, setShowPosBookingModal] = useState<boolean>(false);
  const [bookingsList, setBookingsList] = useState<any[]>([]);
  const [prepaidReadyTickets, setPrepaidReadyTickets] = useState<any[]>([]);
  const [prepaidTodayTickets, setPrepaidTodayTickets] = useState<any[]>([]);
  const [showAdmitModal, setShowAdmitModal] = useState<boolean>(false);
  const [admitCustomerName, setAdmitCustomerName] = useState<string>("");
  const [admitCustomerPhone, setAdmitCustomerPhone] = useState<string>("");
  const [admitSpecialistId, setAdmitSpecialistId] = useState<string>("FIRST_AVAILABLE");
  const [admitMode, setAdmitMode] = useState<"CHAIR" | "WAITING">("CHAIR");
  const [showSeatPickerModal, setShowSeatPickerModal] = useState<any>(null); // ticket being seated
  const [admittingClient, setAdmittingClient] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);

  // Initial Services Selected by Cashier in Admit Modal
  const [admitSelectedServices, setAdmitSelectedServices] = useState<any[]>([]);
  const [servicesCatalog, setServicesCatalog] = useState<any[]>([]);
  const [admitServiceCategory, setAdmitServiceCategory] = useState<string>("ALL");
  const [admitServiceSearch, setAdmitServiceSearch] = useState<string>("");

  // Supervisor Cancellation Request Modal State
  const [showCancelRequestModal, setShowCancelRequestModal] = useState<any>(null); // ticket
  const [cancelReason, setCancelReason] = useState<string>("");
  const [submittingCancelRequest, setSubmittingCancelRequest] = useState<boolean>(false);

  // Active Ticket Selected for Checkout
  const [selectedTicket, setSelectedTicket] = useState<any>(null);

  // Settlement Inputs
  const [paymentMethod, setPaymentMethod] = useState<string>("CASH");
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [tipAmount, setTipAmount] = useState<number>(0);
  const [settlingTicket, setSettlingTicket] = useState<boolean>(false);

  // Completed / Printed Receipt Order
  const [lastPrintedTicket, setLastPrintedTicket] = useState<any>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);
  const [receiptPrintMode, setReceiptPrintMode] = useState<"THERMAL_80MM" | "A4_INVOICE">("THERMAL_80MM");
  const [receiptQrDataUrl, setReceiptQrDataUrl] = useState<string>("");

  // Generate Crisp QR Code for the receipt dynamically using active domain
  useEffect(() => {
    if (lastPrintedTicket) {
      const publicBase = (
        process.env.NEXT_PUBLIC_APP_URL ||
        (typeof window !== "undefined" ? window.location.origin : "")
      ).replace(/\/+$/, "");
      const qrData = `${publicBase}/receipt?ticket=${encodeURIComponent(
        lastPrintedTicket.ticketNumber || lastPrintedTicket.id
      )}&amount=${lastPrintedTicket.finalAmount}`;
      QRCode.toDataURL(qrData, {
        width: 180,
        margin: 1,
        color: { dark: "#000000", light: "#ffffff" },
      })
        .then(setReceiptQrDataUrl)
        .catch(console.error);
    }
  }, [lastPrintedTicket]);

  // Percentage Discount (10% / 20% / 30%) + Branch Code + Live Manager Approval State
  const [selectedDiscountPercent, setSelectedDiscountPercent] = useState<number>(0);
  const [branchDiscountCodeInput, setBranchDiscountCodeInput] = useState<string>("");
  const [activeDiscountRequest, setActiveDiscountRequest] = useState<any>(null);
  const [submittingDiscountReq, setSubmittingDiscountReq] = useState<boolean>(false);

  // Sound ref for new ticket alert
  const audioCtxRef = useRef<AudioContext | null>(null);

  // VIP Floating Toast State (No Native Windows Alerts!)
  const [posToast, setPosToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const showToast = (type: "success" | "error" | "info", message: string) => {
    setPosToast({ type, message });
    setTimeout(() => {
      setPosToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Single source of truth for Receipt Header, Branch Naming, Phones, Logo & Dynamic Settings Footer
  const getReceiptMeta = (ticket: any) => {
    const branchNameRaw = ticket?.branch?.name || "";
    const servicesStr = typeof ticket?.services === "string" ? ticket.services : JSON.stringify(ticket?.services || "");
    const isHammam = branchNameRaw.includes("حمام") || isWomenTheme;
    const isNewSkin =
      branchNameRaw.includes("Care") ||
      branchNameRaw.includes("كيف") ||
      branchNameRaw.includes("كير إن كيف") ||
      branchNameRaw.includes("Care in Cave") ||
      servicesStr.includes("ليزر") ||
      servicesStr.includes("بشرة") ||
      isNewSkinTheme;

    const brandName = isNewSkin ? "كير إن كيف" : isHammam ? "حمام الباشا" : "صالون دقن الباشا";
    const brandSub = isNewSkin ? "CARE IN CAVE" : isHammam ? "HAMMAM EL BASHA" : "DAKN EL BASHA";

    // Strictly honor exact branch name without invented words like "الملكي"
    const cleanBranchName = (branchNameRaw || "فرع حدائق القبة")
      .replace(/عيادات?\s*/g, "")
      .replace(/نيو سكين\s*\(?New Skin(?:\s*VIP)?\)?/gi, "كير إن كيف (Care in Cave VIP)")
      .replace(/\s*الملكي\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const isNewSkinThemeImg = isNewSkin;
    const defaultThermalLogoPath = isNewSkinThemeImg
      ? "/careincave-logo-thermal.png"
      : isHammam
      ? "/hammam-logo-thermal.png"
      : "/dakn-logo-thermal.png";

    const logoPath = isNewSkin
      ? "/careincave-logo.jpg"
      : isHammam
      ? "/hammam-logo.jpg"
      : settings?.logoUrl || "/dakn-logo.jpg";

    // For custom uploaded logos (when settings.logoUrl was customized), prefer cached monochrome canvas dataURL or fallback to logoPath
    const isBuiltInLogo =
      logoPath === "/dakn-logo.jpg" ||
      logoPath === "/hammam-logo.jpg" ||
      logoPath === "/careincave-logo.jpg" ||
      logoPath === "/newskin-logo.jpg";
    const thermalLogoPath = isBuiltInLogo
      ? defaultThermalLogoPath
      : thermalLogoCacheRef.current[logoPath] || logoPath;

    const originPrefix = typeof window !== "undefined" ? window.location.origin : "";
    const logoFullUrl = logoPath.startsWith("http") || logoPath.startsWith("data:")
      ? logoPath
      : `${originPrefix}${logoPath.startsWith("/") ? logoPath : `/${logoPath}`}`;
    const thermalLogoFullUrl =
      thermalLogoPath.startsWith("http") || thermalLogoPath.startsWith("data:")
        ? thermalLogoPath
        : `${originPrefix}${thermalLogoPath.startsWith("/") ? thermalLogoPath : `/${thermalLogoPath}`}`;

    const branchAddress =
      ticket?.branch?.address ||
      (isHammam ? "84 ترعة الجبل - كينج بارك مول" : "73 ترعة الجبل، أمام مستشفى سان بول");

    const primaryPhone = settings?.hotline || settings?.hadayekPhone || ticket?.branch?.phone || "01210103025";
    const secondaryPhone =
      settings?.nasrCityPhone && settings.nasrCityPhone !== primaryPhone ? settings.nasrCityPhone : null;
    const contactPhones = [primaryPhone, secondaryPhone].filter(Boolean).join(" - ");

    const rawFooter = (settings?.receiptFooterNotes || "").trim();
    const isLegacyDefault =
      rawFooter.includes("تجربة ملوكية استثنائية") || rawFooter.includes("تجربة ملكية استثنائية");
    const footerNote = !rawFooter || isLegacyDefault ? "سعدنا بخدمتكم في صالون دقن الباشا" : rawFooter;

    return {
      isHammam,
      isNewSkin,
      brandName,
      brandSub,
      cleanBranchName,
      logoPath,
      thermalLogoPath,
      logoFullUrl,
      thermalLogoFullUrl,
      branchAddress,
      contactPhones,
      footerNote,
    };
  };

  // Thermal logo auto-monochrome cache (ensures even future uploaded logos never print as solid black blocks)
  const thermalLogoCacheRef = useRef<Record<string, string>>({});
  const [creatingQuickRetail, setCreatingQuickRetail] = useState<boolean>(false);

  const ensureCustomThermalLogo = (srcUrl: string) => {
    if (
      typeof window === "undefined" ||
      !srcUrl ||
      srcUrl === "/dakn-logo.jpg" ||
      srcUrl === "/hammam-logo.jpg" ||
      srcUrl === "/newskin-logo.jpg" ||
      thermalLogoCacheRef.current[srcUrl]
    ) {
      return;
    }
    try {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const size = 220;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) return;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, 0, 0, size, size);
          const imageData = ctx.getImageData(0, 0, size, size);
          const d = imageData.data;

          // Detect dark-background logo by checking corner brightness
          const corners = [0, (size - 1) * 4, (size * (size - 1)) * 4, (size * size - 1) * 4];
          const avgCorner =
            corners.reduce((s, i) => s + (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114), 0) /
            corners.length;
          const invertBg = avgCorner < 110;

          for (let i = 0; i < d.length; i += 4) {
            let lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
            if (invertBg) lum = 255 - lum;
            const val = lum > 175 ? 255 : lum < 115 ? 0 : Math.round(((lum - 115) * 255) / 60);
            d[i] = val;
            d[i + 1] = val;
            d[i + 2] = val;
            d[i + 3] = 255;
          }
          ctx.putImageData(imageData, 0, 0);
          thermalLogoCacheRef.current[srcUrl] = canvas.toDataURL("image/png");
        } catch {}
      };
      img.src = srcUrl;
    } catch {}
  };

  useEffect(() => {
    if (settings?.logoUrl) ensureCustomThermalLogo(settings.logoUrl);
  }, [settings?.logoUrl]);

  // Shift Close Modal State
  const [showCloseShiftModal, setShowCloseShiftModal] = useState<boolean>(false);
  const [shiftStats, setShiftStats] = useState<any>(null);
  const [openShift, setOpenShift] = useState<any>(null);
  const [shiftForm, setShiftForm] = useState({
    actualCash: 0,
    handedTo: "أ/ حمزة عباس (المايسترو - المالك) 👑",
    notes: "",
  });
  const [closingShift, setClosingShift] = useState<boolean>(false);
  const [lastClosedShift, setLastClosedShift] = useState<any>(null);
  const [archivedShifts, setArchivedShifts] = useState<any[]>([]);
  const [showBranchWarehouseModal, setShowBranchWarehouseModal] = useState<boolean>(false);
  const [showShiftReportPreviewModal, setShowShiftReportPreviewModal] = useState<boolean>(false);
  const [hammamPrintOrderMap, setHammamPrintOrderMap] = useState<Record<string, HammamDeptOrder>>({});

  // Quick Advance Modal State
  const [showAdvanceModal, setShowAdvanceModal] = useState<boolean>(false);
  const [advanceSpecId, setAdvanceSpecId] = useState<string>("");
  const [advanceAmount, setAdvanceAmount] = useState<number>(200);
  const [advanceNotes, setAdvanceNotes] = useState<string>("سلفة نقدية من درج الكاشير");
  const [savingAdvance, setSavingAdvance] = useState<boolean>(false);

  // Live Big-Four Approval Requests State (Advance / Refund / Ticket Edit)
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);
  const [executingApprovalId, setExecutingApprovalId] = useState<string | null>(null);
  const [dismissedApprovalIds, setDismissedApprovalIds] = useState<string[]>([]);
  const prevApprovalDecidedRef = useRef<number>(-1);

  // Quick Treasury / Safe Modal State
  const [showTreasuryModal, setShowTreasuryModal] = useState<boolean>(false);
  const [treasurySummary, setTreasurySummary] = useState<any>(null);

  // Customer Edit State for Checkout
  const [checkoutCustomerName, setCheckoutCustomerName] = useState<string>("");
  const [checkoutCustomerPhone, setCheckoutCustomerPhone] = useState<string>("");

  // Barcode Gun & Name Search State for Cashier POS
  const [posBarcodeInput, setPosBarcodeInput] = useState<string>("");
  const posBarcodeInputRef = useRef<HTMLInputElement>(null);

  // Incoming Warehouse Dispatches & Cashier Verification Checklist State
  const [pendingTransfers, setPendingTransfers] = useState<any[]>([]);
  const [showIncomingStockModal, setShowIncomingStockModal] = useState<boolean>(false);
  const [checkedTransferIds, setCheckedTransferIds] = useState<Record<string, boolean>>({});
  const [confirmingBatchNum, setConfirmingBatchNum] = useState<string | null>(null);
  const prevPendingTransfersRef = useRef<number>(-1);

  // Attendance Punch State
  const [isCheckedIn, setIsCheckedIn] = useState<boolean>(false);
  const [punchingAttendance, setPunchingAttendance] = useState<boolean>(false);

  // Check Auth
  useEffect(() => {
    try {
      const user = readStaffSession();
      if (!user) {
        router.push("/login");
        return;
      }
      if (
        user.role !== "cashier" &&
        user.role !== "manager" &&
        user.role !== "operations_manager" &&
        user.role !== "general_manager" &&
        user.role !== "owner"
      ) {
        router.push("/login");
        return;
      }
      setCurrentUser(user);
      if (user.branchId) {
        setSelectedBranchId(user.branchId);
      } else if (typeof window !== "undefined") {
        const qp = new URLSearchParams(window.location.search).get("branchId");
        if (qp && qp !== "ALL") setSelectedBranchId(qp);
      }
      checkAttendanceStatus(user.id);
    } catch {
      router.push("/login");
    }
  }, [router]);

  const checkAttendanceStatus = async (uid: string) => {
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: uid, action: "STATUS" }),
      });
      const data = await res.json();
      if (data.success) {
        setIsCheckedIn(data.isCheckedIn);
      }
    } catch {}
  };

  const handlePunchAttendance = async (action: "CHECK_IN" | "CHECK_OUT") => {
    if (!currentUser) return;
    try {
      setPunchingAttendance(true);
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          branchId: currentUser.branchId || activeBranchId,
          action,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", data.message);
        checkAttendanceStatus(currentUser.id);
      } else {
        showToast("error", data.error || "فشل تسجيل البصمة");
      }
    } catch {
      showToast("error", "حدث خطأ أثناء تسجيل البصمة");
    } finally {
      setPunchingAttendance(false);
    }
  };

  // Privileges & Branch Locking
  const isOwnerOrGM =
    currentUser?.role === "owner" ||
    currentUser?.role === "general_manager" ||
    currentUser?.role === "operations_manager";
  const isBranchStaff = !isOwnerOrGM;

  // Identify Branches
  const hammamBranch = branches.find(
    (b) => b.code === "BR-HAMMAM-WOMEN" || b.name?.includes("حمام") || b.name?.includes("حريمي")
  );
  const daknBranch = branches.find(
    (b) => b.code === "BR-DAKN-MEN" || b.name?.includes("دقن") || b.name?.includes("رجالي")
  );
  const newSkinBranch = branches.find(
    (b) => b.code === "BR-NEWSKIN" || b.name?.includes("كير إن كيف") || b.name?.includes("Care in Cave")
  );

  // Effective Active Branch ID: Strictly locked to user branch if staff/manager
  const activeBranchId = isOwnerOrGM ? selectedBranchId : (currentUser?.branchId || branches[0]?.id || "ALL");
  const concreteBranchId =
    activeBranchId && activeBranchId !== "ALL"
      ? activeBranchId
      : (currentUser?.branchId || branches[0]?.id || "");

  // Visual Themes: Care in Cave vs Women's Spa (Hammam) vs Men's (Dakn)
  const isNewSkinTheme = Boolean(
    currentUser?.branch?.name?.includes("كير إن كيف") ||
    currentUser?.branch?.name?.includes("Care in Cave") ||
    currentUser?.branch?.code === "BR-NEWSKIN" ||
    currentUser?.username?.includes("skin") ||
    (newSkinBranch && activeBranchId === newSkinBranch.id) ||
    (branches.find((b) => b.id === activeBranchId)?.name?.includes("كير إن كيف")) ||
    (branches.find((b) => b.id === activeBranchId)?.name?.includes("Care in Cave")) ||
    (branches.find((b) => b.id === activeBranchId)?.code === "BR-NEWSKIN")
  );
  const isWomenTheme = Boolean(
    !isNewSkinTheme && (
      currentUser?.branch?.name?.includes("حمام") ||
      currentUser?.branch?.name?.includes("حريمي") ||
      currentUser?.branch?.code === "BR-HAMMAM-WOMEN" ||
      currentUser?.username?.includes("hammam") ||
      (hammamBranch && activeBranchId === hammamBranch.id) ||
      (branches.find((b) => b.id === activeBranchId)?.name?.includes("حمام")) ||
      (branches.find((b) => b.id === activeBranchId)?.name?.includes("حريمي")) ||
      (branches.find((b) => b.id === activeBranchId)?.code === "BR-HAMMAM-WOMEN")
    )
  );
  const isMenTheme = Boolean(
    !isWomenTheme && !isNewSkinTheme && (
      currentUser?.branch?.name?.includes("دقن") ||
      currentUser?.branch?.name?.includes("رجالي") ||
      currentUser?.branch?.code === "BR-DAKN-MEN" ||
      currentUser?.username?.includes("dakn") ||
      (daknBranch && activeBranchId === daknBranch.id) ||
      (branches.find((b) => b.id === activeBranchId)?.name?.includes("دقن")) ||
      (branches.find((b) => b.id === activeBranchId)?.name?.includes("رجالي")) ||
      (branches.find((b) => b.id === activeBranchId)?.code === "BR-DAKN-MEN")
    )
  );

  const isFetchingRef = useRef<boolean>(false);
  const settledTicketIdsRef = useRef<Set<string>>(new Set());
  const pollEpochRef = useRef<number>(0);

  // Dismiss / Clear duplicate or prior-day stale open ticket from the right queue
  const handleDismissStaleTicket = async (t: any, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!t?.id) return;
    const isOld = (() => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return new Date(t.createdAt).getTime() < d.getTime();
    })();
    if (!isOwnerOrGM && !isOld) {
      showToast("error", "حذف شيكات اليوم بدون تحصيل متاح للإدارة فقط أو عبر طلب إلغاء");
      return;
    }
    try {
      pollEpochRef.current += 1;
      settledTicketIdsRef.current.add(t.id);
      setTickets((prev) => prev.filter((x) => x.id !== t.id));
      if (selectedTicket?.id === t.id) setSelectedTicket(null);

      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: t.id,
          action: "CLOSE_DUPLICATE_OR_STALE",
          actorRole: currentUser?.role,
          actorName: currentUser?.name,
          reason: isOld ? "تصفية شيك من يوم سابق" : "إغلاق شيك مكرر/مطبوع من الإدارة",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", `✅ تم إزالة الشيك #${t.ticketNumber} من القائمة بنجاح`);
        fetchDynamicPosData(true);
      } else {
        settledTicketIdsRef.current.delete(t.id);
        showToast("error", data.error || "تعذر إغلاق الشيك");
        fetchDynamicPosData(true);
      }
    } catch {
      settledTicketIdsRef.current.delete(t.id);
      showToast("error", "تعذر الاتصال بالخادم");
      fetchDynamicPosData(true);
    }
  };

  // 1. Static Data (Branches, Products, Settings, Services Catalog)
  const fetchStaticData = async () => {
    try {
      const [resB, resP, resSet, resSrv] = await Promise.all([
        fetch("/api/branches", { cache: "no-store" }),
        fetch(`/api/products?branchId=${activeBranchId || "ALL"}`, { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/services", { cache: "no-store" }),
      ]);

      const [dataB, dataP, dataSet, dataSrv] = await Promise.all([
        resB.json(),
        resP.json(),
        resSet.json(),
        resSrv.json(),
      ]);

      if (dataSet.success && dataSet.settings) {
        setSettings(dataSet.settings);
      }
      if (dataB.success && dataB.branches) {
        setBranches(dataB.branches);
        if (!selectedBranchId && dataB.branches.length > 0) {
          setSelectedBranchId(dataB.branches[0].id);
        }
      }
      if (dataP.success && dataP.products) {
        setRetailProducts(dataP.products);
      }
      if (dataSrv.success && dataSrv.services) {
        setServicesCatalog(dataSrv.services);
      }
    } catch (e) {
      console.error("Static data fetch error:", e);
    }
  };

  // 2. High-Speed Dynamic Polling (Only Active Tickets & Specialist Statuses)
  const fetchDynamicPosData = async (force = false) => {
    if (!force && isFetchingRef.current) return;
    // Pause polling if tab is hidden or modal is open to eliminate any UI lag or database lock
    if (!force && typeof document !== "undefined" && document.hidden) return;
    if (!force && (showReceiptModal || showCloseShiftModal || showAdmitModal || showTreasuryModal || showAdvanceModal || showCancelRequestModal || showPrepayModal || showAddonModal || showTicketHistoryModal || showIncomingStockModal || showBranchWarehouseModal || showShiftReportPreviewModal)) return;

    const myEpoch = pollEpochRef.current;
    try {
      isFetchingRef.current = true;
      const bq = activeBranchId || "ALL";
      const [resT, resSpec, resPrepaid, resBk, resApp, resTrf] = await Promise.all([
        fetch(`/api/tickets?branchId=${bq}&activeOnly=true`, { cache: "no-store" }),
        fetch(`/api/specialists?branchId=${bq}`, { cache: "no-store" }),
        fetch(`/api/tickets?branchId=${bq}&status=COMPLETED&limit=40`, { cache: "no-store" }),
        fetch(`/api/bookings?branchId=${bq}`, { cache: "no-store" }),
        fetch(`/api/approvals?branchId=${bq}&status=PENDING,APPROVED,MODIFIED,REJECTED`, { cache: "no-store" }),
        fetch(`/api/warehouse?action=get_transfers&branchId=${bq}&status=PENDING_RECEIPT`, { cache: "no-store" }),
      ]);

      const [dataT, dataSpec, dataPrepaid, dataBk, dataApp, dataTrf] = await Promise.all([
        resT.json(),
        resSpec.json(),
        resPrepaid.json(),
        resBk.json(),
        resApp.json().catch(() => ({ success: false })),
        resTrf.json().catch(() => ({ success: false })),
      ]);

      // Ignore stale in-flight polls if a ticket was settled/cancelled after this request started
      if (myEpoch !== pollEpochRef.current) {
        return;
      }

      if (dataT.success && dataT.tickets) {
        const activeFiltered = (dataT.tickets as any[]).filter(
          (t: any) =>
            (t.status === "WAITING" || t.status === "IN_CHAIR" || t.status === "READY_FOR_CASHIER") &&
            !settledTicketIdsRef.current.has(t.id)
        );
        setTickets(activeFiltered);
        // If a ticket is currently selected, update only if still active
        if (selectedTicket) {
          const fresh = activeFiltered.find((t: any) => t.id === selectedTicket.id);
          if (!fresh) {
            setSelectedTicket(null);
          } else if (fresh.status !== selectedTicket.status || fresh.servicesTotal !== selectedTicket.servicesTotal) {
            setSelectedTicket(fresh);
          }
        }
      }

      if (dataSpec.success && dataSpec.specialists) {
        setSpecialists(dataSpec.specialists);
      }
      if (dataPrepaid.success && dataPrepaid.tickets) {
        setPrepaidReadyTickets(
          dataPrepaid.tickets.filter((t: any) => t.isPrepaid && !t.prepaidEnteredAt)
        );
        setPrepaidTodayTickets(
          dataPrepaid.tickets.filter((t: any) => t.isPrepaid)
        );
      }
      if (dataBk.success && dataBk.bookings) {
        setBookingsList(dataBk.bookings);
      }
      if (dataApp?.success && Array.isArray(dataApp.requests)) {
        setApprovalRequests(dataApp.requests);
        const decidedCount = dataApp.requests.filter(
          (r: any) => r.status === "APPROVED" || r.status === "MODIFIED" || r.status === "REJECTED"
        ).length;
        if (prevApprovalDecidedRef.current !== -1 && decidedCount > prevApprovalDecidedRef.current) {
          playAttendanceChime();
          showToast("info", "🔔 وصلك رد جديد من الأربعة الكبار على طلب معلق!");
        }
        prevApprovalDecidedRef.current = decidedCount;
      }
      if (dataTrf?.success && Array.isArray(dataTrf.transfers)) {
        setPendingTransfers(dataTrf.transfers);
        const cnt = dataTrf.transfers.length;
        if (prevPendingTransfersRef.current !== -1 && cnt > prevPendingTransfersRef.current) {
          playAttendanceChime();
          showToast("info", `📦 وصلتك لستة أصناف جديدة من المخزن المركزي (${cnt} صنف) للمراجعة والاستلام!`);
        }
        prevPendingTransfersRef.current = cnt;
      }
    } catch (e) {
      console.error("Dynamic POS fetch error:", e);
    } finally {
      isFetchingRef.current = false;
      setLoading(false);
    }
  };

  const fetchPosData = async () => {
    await Promise.all([fetchStaticData(), fetchDynamicPosData()]);
  };

  const handleQuickShiftStatus = async (specId: string, status: string, reason: string) => {
    try {
      const res = await fetch("/api/specialists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: specId,
          status,
          statusReason: reason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم تحديث حالة وردية المتخصص بنجاح 🟢");
        await fetchPosData();
      } else {
        showToast("error", data.error || "فشل تحديث الوردية");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleMarkPrepaidEntered = async (ticketId: string) => {
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId,
          action: "ENTER_PREPAID_SERVICE",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم تأكيد دخول العميلة للخدمة (الشيك مدفوع مسبقاً ✅)");
        await fetchPosData();
      } else {
        showToast("error", data.error || "تعذر تأكيد الدخول");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Admit customer to chair or waiting lounge
  const handleAdmitCustomerToChair = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName = admitCustomerName.trim() || (isWomenTheme ? "عميلة VIP" : "عميل صالون");

    const isFirstAvailable = admitSpecialistId === "FIRST_AVAILABLE" || !admitSpecialistId;
    const targetSpecId = isFirstAvailable
      ? (specialists.find((s) => s.status === "AVAILABLE")?.id || specialists[0]?.id)
      : admitSpecialistId;

    if (!targetSpecId) {
      showToast("error", "لا يوجد كباتن متاحين حالياً في هذا الفرع");
      return;
    }

    const chosenSpec = specialists.find((s) => s.id === targetSpecId);
    const isSpecAvailable = chosenSpec?.status === "AVAILABLE";
    const finalMode = admitMode === "CHAIR" && isSpecAvailable && !isFirstAvailable ? "IN_CHAIR" : "WAITING";

    try {
      setAdmittingClient(true);
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          specialistId: targetSpecId,
          branchId: chosenSpec?.branchId || concreteBranchId,
          customerName: resolvedName,
          customerPhone: admitCustomerPhone.trim() || null,
          status: finalMode,
          initialServices: admitSelectedServices,
          waitingMode: isFirstAvailable ? "FIRST_AVAILABLE" : "SPECIFIC_SPECIALIST",
          notes: isFirstAvailable
            ? "🛋️ صالة الاستراحة: في انتظار أول كابتن يفضى"
            : finalMode === "WAITING"
            ? `🛋️ صالة الاستراحة: طلب كابتن (${chosenSpec?.name}) بالاسم`
            : null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        if (finalMode === "WAITING") {
          showToast("info", `تم تسجيل (${resolvedName}) في "صالة الاستراحة وقائمة الانتظار" 🛋️`);
        } else {
          showToast("success", `تم إجلاس العميل (${resolvedName}) على كرسي كابتن (${chosenSpec?.name}) 💺`);
        }
        setShowAdmitModal(false);
        setAdmitCustomerName("");
        setAdmitCustomerPhone("");
        setAdmitSelectedServices([]);
        await fetchDynamicPosData();
      } else {
        showToast("error", data.error || "فشل تسجيل العميل");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setAdmittingClient(false);
    }
  };

  // Submit Cancellation Request to General Supervisor (Ahmed) or Branch Manager
  const handleSubmitCancelRequest = async () => {
    if (!showCancelRequestModal) return;
    try {
      setSubmittingCancelRequest(true);
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REQUEST_CANCELLATION",
          ticketId: showCancelRequestModal.id,
          reason: cancelReason.trim() || "طلب إلغاء من الكاشير",
          requestedBy: currentUser?.name || "كاشير الصالون",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("info", "تم إرسال طلب إلغاء الفاتورة للمشرف العام (أ/ أحمد) بنجاح ⏳");
        setShowCancelRequestModal(null);
        setCancelReason("");
        await fetchDynamicPosData();
      } else {
        showToast("error", data.error || "فشل إرسال طلب الإلغاء");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSubmittingCancelRequest(false);
    }
  };

  // Seat a waiting client from the lounge onto a chair
  const handleSeatWaitingTicket = async (ticket: any, targetSpecialistId?: string) => {
    try {
      const specId = targetSpecialistId || ticket.specialistId;
      const targetSpec = specialists.find((s) => s.id === specId);

      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "SEAT_NOW",
          ticketId: ticket.id,
          specialistId: specId,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast("success", `تم إجلاس العميل (${ticket.customerName}) على كرسي كابتن (${targetSpec?.name || ticket.specialist?.name}) الآن 💺✨`);
        setShowSeatPickerModal(null);
        await fetchPosData();
      } else {
        showToast("error", data.error || "فشل إجلاس العميل");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Cancel waiting ticket
  const handleCancelWaitingTicket = async (ticketId: string, customerName: string) => {
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CANCEL_WAITING",
          ticketId,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast("info", `تم إلغاء انتظار العميل (${customerName}) ✕`);
        await fetchPosData();
      } else {
        showToast("error", data.error || "فشل إلغاء التذكرة");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Open Shift Close Modal in POS
  const handleOpenCloseShiftModal = async () => {
    try {
      const res = await fetch(`/api/shifts?branchId=${activeBranchId || "ALL"}`);
      const data = await res.json();
      if (data.success) {
        setShiftStats(data.liveStats);
        setOpenShift(data.openShift);
        setArchivedShifts(data.shifts || []);
        setShiftForm({
          actualCash: data.liveStats?.expectedCash || 0,
          handedTo: isWomenTheme
            ? "مدام شيماء (مديرة دقن وحمام الباشا)"
            : isMenTheme
            ? "أحمد بيبو (مدير دقن وحمام الباشا)"
            : "أ/ حمزة عباس (المايسترو - المالك) 👑",
          notes: "",
        });
        setShowCloseShiftModal(true);
      } else {
        showToast("error", data.error || "فشل جلب بيانات الوردية");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Execute Shift Close & Handover
  const handleExecuteCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedBranchId =
      openShift?.branchId ||
      (activeBranchId && activeBranchId !== "ALL" ? activeBranchId : branches[0]?.id) ||
      null;

    try {
      setClosingShift(true);
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CLOSE",
          shiftId: openShift?.id || null,
          branchId: resolvedBranchId,
          cashierName: openShift?.cashierName || openShift?.openedBy || currentUser?.name || "كاشير الباشا",
          actualCash: Number(shiftForm.actualCash),
          handedTo: shiftForm.handedTo,
          notes: shiftForm.notes,
          expectedCash: shiftStats?.expectedCash || 0,
          ticketsCount: shiftStats?.ticketsCount || 0,
          servicesTotal: shiftStats?.servicesTotal || 0,
          retailTotal: shiftStats?.retailTotal || 0,
          cashCollected: shiftStats?.cashCollected || 0,
          visaCollected: shiftStats?.visaCollected || 0,
          instapayCollected: shiftStats?.instapayCollected || 0,
          vodafoneCollected: shiftStats?.vodafoneCollected || 0,
          advancesPayouts: shiftStats?.advancesPayouts || 0,
          expensesTotal: shiftStats?.expensesTotal || 0,
          detailedSnapshot: {
            servicesBreakdown: shiftStats?.servicesBreakdown || [],
            consumablesUsed: shiftStats?.consumablesUsed || [],
            recipeComparison: shiftStats?.recipeComparison || [],
            discountsTotal: shiftStats?.discountsTotal || 0,
            tipsTotal: shiftStats?.tipsTotal || 0,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", `تم إقفال الوردية بنجاح وتسليم النقدية إلى (${shiftForm.handedTo}) 🔒`);
        setLastClosedShift(data.shift);
        setShowCloseShiftModal(false);
        const closedStatsSnapshot = shiftStats;
        setTimeout(() => {
          executePrintShiftZReport(data.shift, closedStatsSnapshot);
        }, 250);
        await fetchPosData();
      } else {
        showToast("error", data.error || "فشل إقفال الوردية");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setClosingShift(false);
    }
  };

  // Cash Advance for Specialist on Duty
  const handleRecordAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advanceSpecId || advanceAmount <= 0) {
      showToast("error", "يرجى اختيار المتخصص وتحديد مبلغ السلفة");
      return;
    }
    try {
      setSavingAdvance(true);
      const chosen = specialists.find((s) => s.id === advanceSpecId);
      const targetBranchId = chosen?.branchId || (activeBranchId !== "ALL" ? activeBranchId : branches[0]?.id);

      // Big Four execute immediately without waiting for approval
      if (isOwnerOrGM) {
        const res = await fetch("/api/ledgers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            specialistId: advanceSpecId,
            branchId: targetBranchId,
            type: "ADVANCE_WITHDRAWAL",
            amount: Number(advanceAmount),
            notes: advanceNotes,
            recordedBy: currentUser?.name || "الكاشير",
          }),
        });
        const data = await res.json();
        if (data.success) {
          showToast("success", `تم صرف سلفة نقدية بمبلغ ${advanceAmount} ج.م لـ (${chosen?.name}) وخصمها من الدرج 💸`);
          setShowAdvanceModal(false);
          setAdvanceAmount(200);
          await fetchPosData();
        } else {
          showToast("error", data.error || "فشل تسجيل السلفة");
        }
        return;
      }

      // Cashiers submit an ApprovalRequest to the Big Four
      const res = await fetch("/api/approvals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: "ADVANCE_REQUEST",
          branchId: targetBranchId,
          cashierId: currentUser?.id,
          cashierName: currentUser?.name || "الكاشير",
          specialistId: advanceSpecId,
          specialistName: chosen?.name || "",
          requestedAmount: Number(advanceAmount),
          reason: advanceNotes || "سلفة نقدية من درج الكاشير",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("info", `🔔 تم إرسال طلب السلفة (${advanceAmount} ج.م لـ ${chosen?.name}) للأربعة الكبار — بانتظار الموافقة`);
        setShowAdvanceModal(false);
        setAdvanceAmount(200);
        await fetchPosData();
      } else {
        showToast("error", data.error || "فشل إرسال طلب السلفة");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSavingAdvance(false);
    }
  };

  // Execute a Big-Four-Approved Advance / Refund / Ticket Edit
  const handleExecuteApproval = async (reqId: string) => {
    try {
      setExecutingApprovalId(reqId);
      const res = await fetch("/api/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: reqId, action: "EXECUTE" }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", data.message || "✅ تم تنفيذ الطلب المعتمد وتحديث الدرج!");
        await fetchPosData();
      } else {
        showToast("error", data.error || "تعذر تنفيذ الطلب");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setExecutingApprovalId(null);
    }
  };

  // Open Treasury / Safe Modal
  const handleOpenTreasuryModal = async () => {
    try {
      const res = await fetch(`/api/treasury?period=TODAY&branchId=${activeBranchId || "ALL"}`);
      const data = await res.json();
      if (data.success && data.summary) {
        setTreasurySummary(data.summary);
        setShowTreasuryModal(true);
      }
    } catch {
      showToast("error", "تعذر جلب ملخص الخزينة");
    }
  };

  useEffect(() => {
    if (currentUser) {
      fetchStaticData();
      fetchDynamicPosData();
      const interval = setInterval(fetchDynamicPosData, 12000);
      const onVis = () => {
        if (typeof document !== "undefined" && !document.hidden) {
          fetchDynamicPosData();
        }
      };
      document.addEventListener("visibilitychange", onVis);
      return () => {
        clearInterval(interval);
        document.removeEventListener("visibilitychange", onVis);
      };
    }
  }, [currentUser, selectedBranchId, activeBranchId]);

  // Poll live status while selected ticket has a PENDING discount request
  useEffect(() => {
    if (!selectedTicket?.id || activeDiscountRequest?.status !== "PENDING") return;
    const pollId = setInterval(async () => {
      try {
        const res = await fetch(`/api/discounts?ticketId=${selectedTicket.id}`, { cache: "no-store" });
        const data = await res.json();
        const latest = data.requests?.[0];
        if (latest && latest.status !== "PENDING") {
          setActiveDiscountRequest(latest);
          if (latest.status === "REJECTED") {
            setDiscountAmount(0);
            showToast("error", `❌ تم رفض طلب الخصم بواسطة (${latest.reviewedByName || "الإدارة"})`);
          } else {
            setDiscountAmount(Number(latest.discountAmount || 0));
            showToast(
              "success",
              `✅ تم اعتماد خصم ${latest.approvedPercent}% (${latest.discountAmount} ج.م) بواسطة ${latest.reviewedByName || "الإدارة"}`
            );
          }
        }
      } catch {}
    }, 2500);
    return () => clearInterval(pollId);
  }, [selectedTicket?.id, activeDiscountRequest?.status]);

  // Request Percentage Discount (10% / 20% / 30%) using Branch Discount Code
  const handleRequestPercentageDiscount = async () => {
    if (!selectedTicket || !selectedDiscountPercent) {
      showToast("error", "اختر نسبة الخصم (10% أو 20% أو 30%) أولاً");
      return;
    }
    if (!branchDiscountCodeInput.trim()) {
      showToast("error", "يرجى إدخال كود الخصم الخاص بالفرع 🔐");
      return;
    }
    try {
      setSubmittingDiscountReq(true);
      const res = await fetch("/api/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          branchId: selectedTicket.branchId || activeBranchId,
          cashierId: currentUser?.id,
          cashierName: currentUser?.name || "كاشير الفرع",
          requestedPercent: selectedDiscountPercent,
          discountCode: branchDiscountCodeInput.trim(),
        }),
      });
      const data = await res.json();
      if (data.success && data.discountRequest) {
        setActiveDiscountRequest(data.discountRequest);
        showToast(
          "info",
          `⏳ تم إرسال طلب خصم ${selectedDiscountPercent}% لمديرين التشغيل (مدام شيماء / أ. أحمد بيبو) للمراجعة الفورية`
        );
      } else {
        showToast("error", data.error || "فشل إرسال طلب الخصم");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSubmittingDiscountReq(false);
    }
  };

  // Select Ticket for Checkout
  const handleSelectTicket = async (t: any) => {
    setSelectedTicket(t);
    setDiscountAmount(Number(t.discount || 0));
    setSelectedDiscountPercent(Number(t.discountPercent || 0));
    setBranchDiscountCodeInput("");
    setActiveDiscountRequest(null);
    setTipAmount(0);
    setPaymentMethod("CASH");
    setCheckoutCustomerName(t.customerName?.startsWith("عميل صالة") ? "" : (t.customerName || ""));
    setCheckoutCustomerPhone(t.customerPhone || "");
    try {
      const res = await fetch(`/api/discounts?ticketId=${t.id}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.requests?.length > 0) {
        const latest = data.requests[0];
        setActiveDiscountRequest(latest);
        if (latest.status === "APPROVED" || latest.status === "MODIFIED") {
          setDiscountAmount(Number(latest.discountAmount || 0));
        }
      }
    } catch {}
  };

  // Add Retail Product to Active Ticket (instant optimistic UI + lightweight update, no 6-API waterfall!)
  const handleAddRetailProduct = async (prod: any) => {
    if (!selectedTicket) return;
    try {
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: selectedTicket.id,
          action: "ADD_RETAIL",
          productId: prod.id,
          nameAr: prod.nameAr,
          price: prod.price,
          qty: 1,
        }),
      });

      const data = await res.json();
      if (data.success && data.ticket) {
        setSelectedTicket((prev: any) => (prev ? { ...prev, ...data.ticket } : data.ticket));
        setTickets((prev) =>
          prev.map((t) => (t.id === data.ticket.id ? { ...t, ...data.ticket } : t))
        );
        setRetailProducts((prev) =>
          prev.map((p) => (p.id === prod.id ? { ...p, stockQty: Math.max(0, (p.stockQty || 1) - 1) } : p))
        );
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Scan Barcode OR Search by Name and Add Product to Ticket
  const handleScanBarcodeInPos = async (code: string) => {
    const cleanCode = code.trim();
    if (!cleanCode) return;
    const lower = cleanCode.toLowerCase();

    // Exact barcode match first, then partial name match (for broken scanner fallback)
    const foundProduct =
      filteredProducts.find((p) => p.barcode && p.barcode.trim().toLowerCase() === lower) ||
      filteredProducts.find((p) => p.nameAr?.toLowerCase().includes(lower));

    if (!foundProduct) {
      showToast("error", `⚠️ لا يوجد منتج متاح مطابق لـ [${cleanCode}] في رصيد الفرع!`);
      setPosBarcodeInput("");
      return;
    }

    if (!selectedTicket) {
      showToast("error", `يرجى اختيار تذكرة عميل أولاً، أو فتح فاتورة بيع مباشر سريع لإضافة (${foundProduct.nameAr}) 🛒`);
      setPosBarcodeInput("");
      return;
    }

    if (foundProduct.stockQty <= 0) {
      showToast("error", `عفواً، رصيد المنتج (${foundProduct.nameAr}) نفذ بالكامل من المخزن (0)!`);
      setPosBarcodeInput("");
      return;
    }

    await handleAddRetailProduct(foundProduct);
    showToast("success", `✅ تم إضافة (${foundProduct.nameAr}) لسلة العميل بنجاح! 🛒`);
    setPosBarcodeInput("");
    setTimeout(() => {
      posBarcodeInputRef.current?.focus();
    }, 100);
  };

  // Cashier Confirms Receipt of Verified Warehouse Batch
  const handleConfirmWarehouseBatch = async (transferNumber: string, batchItems: any[]) => {
    const verifiedIds = batchItems.filter((it) => checkedTransferIds[it.id]).map((it) => it.id);
    if (verifiedIds.length === 0) {
      showToast("error", "يرجى التشييك (وضع علامة ✓) على الأصناف التي تم استلامها ومراجعتها أولاً");
      return;
    }
    try {
      setConfirmingBatchNum(transferNumber);
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_branch_receipt",
          transferIds: verifiedIds,
          branchId: activeBranchId,
          receivedBy: currentUser?.name || "كاشير الفرع",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", data.message || "✅ تم تأكيد استلام الأصناف وإضافتها لرصيد الفرع بنجاح!");
        await fetchPosData();
      } else {
        showToast("error", data.error || "تعذر تأكيد الاستلام");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setConfirmingBatchNum(null);
    }
  };

  // Open Quick Direct Retail Ticket (Walk-in Customer Buying Retail — Cashier Only, No Specialist Commission)
  const handleCreateQuickRetailTicket = async () => {
    if (!concreteBranchId || creatingQuickRetail) return;
    try {
      setCreatingQuickRetail(true);
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isDirectRetail: true,
          specialistId: null,
          branchId: concreteBranchId,
          customerName: "عميل شراء مباشر 🛍️",
          status: "READY_FOR_CASHIER",
          initialServices: [],
          notes: "فاتورة بيع مباشر من الكاشير 🛍️",
        }),
      });
      const data = await res.json();
      if (data.success && data.ticket) {
        setTickets((prev) => [data.ticket, ...prev]);
        setSelectedTicket(data.ticket);
        setDiscountAmount(0);
        setTipAmount(0);
        setPaymentMethod("CASH");
        setCheckoutCustomerName("");
        setCheckoutCustomerPhone("");
        showToast("success", "تم فتح فاتورة بيع مباشر جديدة! جاهز لمسح الباركود 🔫");
        setTimeout(() => {
          posBarcodeInputRef.current?.focus();
        }, 60);
      } else {
        showToast("error", data.error || "تعذر فتح فاتورة بيع مباشر");
      }
    } catch (e) {
      console.error(e);
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setCreatingQuickRetail(false);
    }
  };

  // Settle & Print Receipt
  const handleSettleAndPrint = async () => {
    if (!selectedTicket || settlingTicket) return;

    try {
      setSettlingTicket(true);
      const settledId = selectedTicket.id;
      pollEpochRef.current += 1;

      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticketId: settledId,
          action: "SETTLE_CASHIER",
          paymentMethod,
          discount: discountAmount,
          tipAmount,
          cashierName: currentUser?.name || "كاشير مجموعة الباشا VIP",
          customerName: checkoutCustomerName.trim() || selectedTicket.customerName,
          customerPhone: checkoutCustomerPhone.trim() || selectedTicket.customerPhone,
          specialistId: selectedTicket.specialistId || null,
        }),
      });

      const data = await res.json();
      if (data.success && data.ticket) {
        pollEpochRef.current += 1;
        settledTicketIdsRef.current.add(settledId);
        setLastPrintedTicket(data.ticket);
        setTickets((prev) => prev.filter((t) => t.id !== settledId));
        setSelectedTicket(null);
        setShowReceiptModal(true);
        showToast("success", `✅ تم تحصيل وإغلاق الشيك #${data.ticket.ticketNumber} وإزالته من القائمة بنجاح!`);
        fetchDynamicPosData(true);

        // Trigger thermal print via isolated hidden iframe (zero popup delay!)
        setTimeout(() => {
          executePrintThermal(data.ticket);
        }, 120);
      } else {
        showToast("error", data.error || "فشل تحصيل التذكرة");
      }
    } catch {
      showToast("error", "تعذر تسجيل التحصيل");
    } finally {
      setSettlingTicket(false);
    }
  };

  // Shared hidden-iframe print helper for instant 80mm thermal output (never destroys frame before print dialog completes!)
  const printHtmlViaHiddenFrame = (html: string, onAfterPrint?: () => void) => {
    try {
      const prevFrame = document.getElementById("basha-thermal-print-frame");
      if (prevFrame) prevFrame.remove();

      const iframe = document.createElement("iframe");
      iframe.id = "basha-thermal-print-frame";
      iframe.style.position = "fixed";
      iframe.style.left = "-9999px";
      iframe.style.top = "0";
      iframe.style.width = "300px";
      iframe.style.height = "600px";
      iframe.style.border = "0";
      iframe.style.opacity = "0.01";
      iframe.style.pointerEvents = "none";
      document.body.appendChild(iframe);

      const frameWin = iframe.contentWindow;
      const frameDoc = frameWin?.document;
      if (frameWin && frameDoc) {
        let printed = false;
        let finalized = false;
        const handleAfterPrint = () => {
          if (finalized) return;
          finalized = true;
          setTimeout(() => {
            try {
              iframe.remove();
            } catch {}
            try {
              onAfterPrint?.();
            } catch {}
          }, 350);
        };
        const triggerPrint = () => {
          if (printed) return;
          printed = true;
          try {
            // Remove frame & trigger auto-close ONLY after user finishes or cancels the browser print dialog
            frameWin.onafterprint = handleAfterPrint;
            frameWin.focus();
            frameWin.print();
          } catch {}
        };

        iframe.onload = () => {
          const imgs = Array.from(frameDoc.images || []);
          const pending = imgs.filter((img) => !img.complete);
          if (pending.length === 0) {
            setTimeout(triggerPrint, 80);
            return;
          }
          let left = pending.length;
          const onOneReady = () => {
            left -= 1;
            if (left <= 0) setTimeout(triggerPrint, 60);
          };
          pending.forEach((img) => {
            img.addEventListener("load", onOneReady, { once: true });
            img.addEventListener("error", onOneReady, { once: true });
          });
          setTimeout(triggerPrint, 900);
        };

        frameDoc.open();
        frameDoc.write(html);
        frameDoc.close();
        setTimeout(triggerPrint, 1100);
        return;
      }
    } catch {}

    if (onAfterPrint) {
      window.addEventListener("afterprint", () => onAfterPrint(), { once: true });
    }
    window.print();
  };

  // 1. Direct Thermal Print (80mm / 76mm printable roll for Xprinter & POS)
  const executePrintThermal = (
    ticket: any,
    autoCloseReceiptModal = true,
    options?: {
      deptOrderOverride?: HammamDeptOrder;
      onlyDept?: HammamDeptKey;
    }
  ) => {
    if (!ticket) return;

    let services: any[] = [];
    try {
      services = typeof ticket.services === "string" ? JSON.parse(ticket.services) : ticket.services || [];
    } catch {}

    let retailItems: any[] = [];
    try {
      retailItems = typeof ticket.retailItems === "string" ? JSON.parse(ticket.retailItems) : ticket.retailItems || [];
    } catch {}

    const barcodeSvg = generateCode128Svg(ticket.ticketNumber || "CHK-IN-0000", {
      height: 38,
      moduleWidth: 1.6,
      includeText: true,
      fontSize: 10,
    });

    const {
      brandName,
      brandSub,
      cleanBranchName,
      thermalLogoFullUrl,
      branchAddress,
      contactPhones,
      footerNote,
    } = getReceiptMeta(ticket);

    const isHammamReceiptFlow = Boolean(
      isWomenTheme || (ticket.branch?.name || cleanBranchName || "").includes("حمام")
    );
    const activeDeptOrder: HammamDeptOrder =
      options?.deptOrderOverride ||
      hammamPrintOrderMap[ticket.id] ||
      extractHammamDeptOrder(ticket.notes, services, servicesCatalog);
    const orderedHammamGroups = isHammamReceiptFlow
      ? getOrderedHammamDepartments(ticket, services, servicesCatalog, activeDeptOrder)
      : [];

    const hasSpecialist = Boolean(ticket.specialist?.name || ticket.specialistName);
    const displaySpecialistName = ticket.specialist?.name || ticket.specialistName || "";

    const itemsRows = [
      ...services.map((it: any) => `
        <tr>
          <td style="padding: 4px 2px; text-align: right; font-weight: bold;">${it.nameAr}</td>
          <td style="padding: 4px 2px; text-align: center;">1</td>
          <td style="padding: 4px 2px; text-align: center; font-family: monospace;">${it.price}</td>
          <td style="padding: 4px 2px; text-align: left; font-weight: bold; font-family: monospace;">${it.price} ج</td>
        </tr>
      `),
      ...retailItems.map((it: any) => `
        <tr>
          <td style="padding: 4px 2px; text-align: right; font-weight: bold;">${it.nameAr}</td>
          <td style="padding: 4px 2px; text-align: center; font-family: monospace;">${it.qty}</td>
          <td style="padding: 4px 2px; text-align: center; font-family: monospace;">${it.price}</td>
          <td style="padding: 4px 2px; text-align: left; font-weight: bold; font-family: monospace;">${it.total} ج</td>
        </tr>
      `),
    ].join("");

    const payMethodName =
      ticket.paymentMethod === "CASH"
        ? "نقداً (كاش) 💵"
        : ticket.paymentMethod === "CARD"
        ? "بطاقة بنكية (فيزا) 💳"
        : ticket.paymentMethod === "INSTAPAY"
        ? "انستاباي InstaPay ⚡"
        : "فودافون كاش 📱";

    const rawTotal = (ticket.servicesTotal || 0) + (ticket.retailTotal || 0);

    const deptSlipsToRender = options?.onlyDept
      ? orderedHammamGroups.filter((g) => g.dept === options.onlyDept)
      : orderedHammamGroups;

    const workOrderPagesHtml = deptSlipsToRender
      .map((group, idx) => {
        const prefixBreak = !options?.onlyDept || idx > 0 ? '<div class="page-break"></div>' : "";
        return (
          prefixBreak +
          buildHammamDeptSlipHtml({
            ticket,
            group,
            branchName: cleanBranchName || brandName,
          })
        );
      })
      .join("");

    const includeFinancialSlip = !options?.onlyDept || deptSlipsToRender.length === 0;

    const receiptHtml = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8" />
        <title>إيصال #${ticket.ticketNumber}</title>
        <style>
          @page {
            size: 72mm auto;
            margin: 0mm;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            overflow-wrap: anywhere;
            word-break: break-word;
          }
          html, body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif;
            width: 68mm;
            max-width: 68mm;
            margin: 0;
            padding: 2mm 4mm 6mm 5mm;
            color: #000;
            background: #fff;
            font-size: 10.5px;
            line-height: 1.35;
          }
          .text-center { text-align: center; }
          .text-right { text-align: right; }
          .text-left { text-align: left; }
          .bold { font-weight: bold; }
          .black { font-weight: 900; }
          .dashed-line {
            border-bottom: 1.5px dashed #000;
            margin: 6px 0;
          }
          .double-line {
            border-bottom: 2.5px double #000;
            margin: 6px 0;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10.5px;
          }
          th {
            border-bottom: 1.5px solid #000;
            padding: 4px 2px;
            font-size: 10px;
          }
          .total-box {
            border: 2px solid #000;
            padding: 6px 8px;
            margin: 6px 0;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 13px;
            font-weight: 900;
            background: #fbfbfb;
          }
          .barcode-wrap {
            margin: 6px 0 2px;
            display: flex;
            justify-content: center;
          }
          .barcode-wrap svg {
            max-width: 100%;
            height: auto;
          }
          .qr-wrap {
            display: flex;
            justify-content: center;
            margin: 6px 0 2px;
          }
          .qr-wrap img {
            width: 85px;
            height: 85px;
          }
          .cut-line {
            text-align: center;
            font-size: 8.5px;
            letter-spacing: 2px;
            margin-top: 8px;
            color: #444;
          }
          .page-break {
            page-break-after: always;
            break-after: page;
            height: 1px;
            margin: 6px 0;
          }
        </style>
      </head>
      <body>
        ${includeFinancialSlip ? `
        <div class="text-center" style="margin-bottom: 4px;">
          <img
            src="${thermalLogoFullUrl}"
            alt="${brandName}"
            onerror="this.style.display='none'"
            style="width: 118px; max-width: 100%; height: auto; max-height: 76px; object-fit: contain; background: #fff; display: block; margin: 0 auto 5px auto;"
          />
          <div class="black" style="font-size: 14px; margin-top: 2px;">${brandName}</div>
          <div style="font-size: 8.5px; font-weight: 700; letter-spacing: 0.5px; margin-top: 1px;">${brandSub}</div>
          <div style="font-size: 9.5px; font-weight: bold; margin-top: 2px;">${cleanBranchName}</div>
          <div style="font-size: 8.5px; color: #333;">${branchAddress}</div>
          <div style="font-size: 9px; font-weight: bold; margin-top: 2px;">للاتصال والشكاوى: ${contactPhones}</div>
        </div>

        <div class="dashed-line"></div>

        <div style="font-size: 10.5px;">
          <div style="display: flex; justify-content: space-between;">
            <span class="bold">إيصال رقم:</span>
            <span class="black" style="font-family: monospace; font-size: 12px;">#${ticket.ticketNumber}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>التاريخ:</span>
            <span style="font-family: monospace;">${new Date().toLocaleDateString("ar-EG")} • ${new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</span>
          </div>
          ${ticket.parentTicketNumber ? `
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>تابع لأوردر / شيك:</span>
            <span class="black" style="font-family: monospace;">#${ticket.parentTicketNumber}</span>
          </div>
          ` : ""}
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>العميل:</span>
            <span class="black">${ticket.customerName || "عميل الصالون VIP"}</span>
          </div>
          ${ticket.customerPhone ? `
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>الهاتف:</span>
            <span style="font-family: monospace;">${ticket.customerPhone}</span>
          </div>
          ` : ""}
          ${hasSpecialist ? `
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>المتخصص:</span>
            <span class="bold">${displaySpecialistName}${ticket.chairNumber ? ` (كرسي #${ticket.chairNumber})` : ""}</span>
          </div>
          ` : ""}
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>الكاشير:</span>
            <span>${ticket.cashierName || currentUser?.name || "كاشير الباشا"}</span>
          </div>
          <div style="display: flex; justify-content: space-between; margin-top: 2px;">
            <span>طريقة الدفع:</span>
            <span class="bold">${payMethodName}</span>
          </div>
        </div>

        <div class="dashed-line"></div>

        <table>
          <thead>
            <tr>
              <th style="text-align: right; width: 48%;">الخدمة / الصنف</th>
              <th style="text-align: center; width: 14%;">الكمية</th>
              <th style="text-align: center; width: 18%;">السعر</th>
              <th style="text-align: left; width: 20%;">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${itemsRows || '<tr><td colspan="4" style="text-align: center; padding: 6px;">لا توجد عناصر</td></tr>'}
          </tbody>
        </table>

        <div class="dashed-line"></div>

        <div style="font-size: 10.5px;">
          ${ticket.servicesTotal > 0 && ticket.retailTotal > 0 ? `
            <div style="display: flex; justify-content: space-between;">
              <span>إجمالي الخدمات:</span>
              <span class="bold" style="font-family: monospace;">${ticket.servicesTotal} ج</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-top: 2px;">
              <span>إجمالي المنتجات:</span>
              <span class="bold" style="font-family: monospace;">${ticket.retailTotal} ج</span>
            </div>
          ` : rawTotal !== ticket.finalAmount && rawTotal > 0 ? `
            <div style="display: flex; justify-content: space-between;">
              <span>إجمالي الحساب:</span>
              <span class="bold" style="font-family: monospace;">${rawTotal} ج</span>
            </div>
          ` : ""}
          ${ticket.discount > 0 ? `
            <div style="display: flex; justify-content: space-between; color: #b00; margin-top: 2px;">
              <span>الخصم الممنوح:</span>
              <span class="bold" style="font-family: monospace;">-${ticket.discount} ج</span>
            </div>
          ` : ""}
          ${ticket.tipAmount > 0 ? `
            <div style="display: flex; justify-content: space-between; margin-top: 2px;">
              <span>الإكرامية / الخدمة:</span>
              <span class="bold" style="font-family: monospace;">+${ticket.tipAmount} ج</span>
            </div>
          ` : ""}
        </div>

        <div class="total-box">
          <span>المبلغ الإجمالي المدفوع:</span>
          <span style="font-family: monospace; font-size: 15px;">${ticket.finalAmount} ج.م</span>
        </div>

        <div class="barcode-wrap">
          ${barcodeSvg}
        </div>

        ${receiptQrDataUrl ? `
        <div class="qr-wrap">
          <img src="${receiptQrDataUrl}" alt="QR" />
        </div>
        <div class="text-center" style="font-size: 8.5px; color: #444; margin-bottom: 4px;">
          امسح الكود لمعاينة الفاتورة وحجز موعدك القادم أونلاين 📱
        </div>
        ` : ""}

        <div class="dashed-line"></div>

        <div class="text-center" style="font-size: 9.5px; color: #111; margin-top: 4px;">
          <div class="bold">${footerNote}</div>
        </div>

        <div class="cut-line">- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>
        ` : ""}
        ${workOrderPagesHtml}
      </body>
      </html>
    `;

    // Print via hidden in-page iframe and automatically close the receipt preview modal after printing completes
    printHtmlViaHiddenFrame(receiptHtml, () => {
      if (autoCloseReceiptModal && !options?.onlyDept) {
        setShowReceiptModal(false);
        fetchDynamicPosData(true);
        showToast(
          "success",
          deptSlipsToRender.length > 0
            ? `✅ تمت طباعة إيصال الكاشير + (${deptSlipsToRender.length}) بون تشغيل للأقسام بدون أسعار`
            : "✅ تمت الطباعة وإغلاق نافذة المعاينة تلقائياً (يمكنك إعادة فتح الإيصال من الزر بالأعلى)"
        );
      }
    });
  };

  // 2. Direct A4 Royal Invoice Print (Full-Page Corporate Tax Invoice)
  const executePrintA4Invoice = (ticket: any, autoCloseReceiptModal = true) => {
    if (!ticket) return;
    if (typeof window !== "undefined") {
      (window as any).__onReceiptA4Done = () => {
        if (autoCloseReceiptModal) {
          setShowReceiptModal(false);
          showToast("success", "✅ تمت طباعة الفاتورة وإغلاق نافذة المعاينة تلقائياً");
        }
      };
    }

    let services: any[] = [];
    try {
      services = typeof ticket.services === "string" ? JSON.parse(ticket.services) : ticket.services || [];
    } catch {}

    let retailItems: any[] = [];
    try {
      retailItems = typeof ticket.retailItems === "string" ? JSON.parse(ticket.retailItems) : ticket.retailItems || [];
    } catch {}

    const {
      brandName,
      cleanBranchName,
      logoFullUrl,
      branchAddress,
      contactPhones,
      footerNote,
    } = getReceiptMeta(ticket);

    const barcodeSvg = generateCode128Svg(ticket.ticketNumber || "CHK-IN-0000", {
      height: 44,
      moduleWidth: 2,
      includeText: true,
      fontSize: 12,
    });

    const printWin = window.open("", "_blank", "width=850,height=950");
    if (!printWin) {
      window.print();
      return;
    }

    const allItems = [
      ...services.map((it: any, i: number) => ({
        index: i + 1,
        name: it.nameAr,
        type: "خدمة صالون / سبا",
        qty: 1,
        price: it.price,
        total: it.price,
      })),
      ...retailItems.map((it: any, i: number) => ({
        index: services.length + i + 1,
        name: it.nameAr,
        type: "منتج عناية وتجميل",
        qty: it.qty,
        price: it.price,
        total: it.total,
      })),
    ];

    printWin.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8" />
        <title>فاتورة ضريبية رسمية #${ticket.ticketNumber}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 12mm 15mm;
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif;
            color: #111;
            background: #fff;
            padding: 10px;
            font-size: 13px;
            line-height: 1.4;
          }
          .header-box {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 3px double #d4af37;
            padding-bottom: 15px;
            margin-bottom: 15px;
          }
          .brand-title {
            font-size: 22px;
            font-weight: 900;
            color: #0a0a0e;
          }
          .brand-sub {
            font-size: 15px;
            font-weight: bold;
            color: #aa771c;
          }
          .invoice-badge {
            background: #0a0a0e;
            color: #d4af37;
            padding: 8px 18px;
            border-radius: 12px;
            text-align: center;
          }
          .details-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 15px;
            margin-bottom: 20px;
          }
          .info-card {
            border: 1px solid #ddd;
            border-radius: 10px;
            padding: 12px;
            background: #fafafa;
          }
          .info-card h4 {
            font-size: 13px;
            font-weight: bold;
            color: #333;
            border-bottom: 1px solid #e0e0e0;
            padding-bottom: 5px;
            margin-bottom: 8px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 20px;
          }
          th {
            background: #12121a;
            color: #fff;
            padding: 10px 8px;
            font-size: 12px;
            text-align: right;
          }
          td {
            padding: 9px 8px;
            border-bottom: 1px solid #eee;
            font-size: 12.5px;
          }
          tr:nth-child(even) { background: #fbfbfb; }
          .totals-wrap {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 25px;
          }
          .totals-table {
            width: 320px;
            border: 1.5px solid #000;
            border-collapse: collapse;
          }
          .totals-table td {
            padding: 8px 12px;
            border-bottom: 1px solid #ddd;
          }
          .final-row {
            background: #12121a !important;
            color: #fff !important;
            font-weight: 900;
            font-size: 15px;
          }
          .stamps-row {
            display: flex;
            justify-content: space-between;
            margin-top: 30px;
            padding-top: 15px;
            border-top: 1px dashed #ccc;
          }
          .stamp-box {
            text-align: center;
            width: 200px;
          }
          .stamp-placeholder {
            height: 70px;
            border: 1px dashed #999;
            border-radius: 8px;
            margin-top: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 11px;
            color: #888;
          }
        </style>
      </head>
      <body>
        <div class="header-box">
          <div style="display: flex; align-items: center; gap: 14px;">
            <img
              src="${logoFullUrl}"
              alt="${brandName}"
              onerror="this.style.display='none'"
              style="width: 68px; height: 68px; border-radius: 50%; object-fit: cover; border: 2px solid #d4af37;"
            />
            <div>
              <h1 class="brand-title">${brandName}</h1>
              <h2 class="brand-sub">${cleanBranchName}</h2>
              <p style="font-size: 11px; color: #555; margin-top: 3px;">
                ${branchAddress} • للاتصال والشكاوى: ${contactPhones}
              </p>
            </div>
          </div>
          <div class="invoice-badge">
            <div style="font-size: 11px; font-weight: bold;">فاتورة مبيعات وخدمات رسمية</div>
            <div style="font-size: 18px; font-family: monospace; font-weight: 900; margin-top: 3px;">#${ticket.ticketNumber}</div>
            <div style="font-size: 10px; margin-top: 2px;">تاريخ: ${new Date().toLocaleDateString("ar-EG")}</div>
          </div>
        </div>

        <div class="details-grid">
          <div class="info-card">
            <h4>بيانات العميل والفاتورة:</h4>
            <div><strong>اسم العميل:</strong> ${ticket.customerName || "عميل الصالون VIP"}</div>
            ${ticket.parentTicketNumber ? `<div><strong>تابع لأوردر / شيك رقم:</strong> <span style="font-family: monospace; font-weight: bold;">#${ticket.parentTicketNumber}</span></div>` : ""}
            ${ticket.customerPhone ? `<div><strong>رقم الهاتف:</strong> <span style="font-family: monospace;">${ticket.customerPhone}</span></div>` : ""}
            <div><strong>الكاشير المسئول:</strong> ${ticket.cashierName || currentUser?.name || "كاشير الباشا"}</div>
            <div><strong>طريقة الدفع:</strong> ${ticket.paymentMethod === "CASH" ? "نقداً (كاش) 💵" : ticket.paymentMethod === "CARD" ? "بطاقة بنكية (فيزا) 💳" : ticket.paymentMethod === "INSTAPAY" ? "انستاباي InstaPay ⚡" : "فودافون كاش 📱"}</div>
          </div>

          <div class="info-card">
            <h4>بيانات مقدم الخدمة والفرع:</h4>
            <div><strong>المتخصص المسئول:</strong> ${ticket.specialist?.name || "كابتن الباشا"}</div>
            <div><strong>رقم الكرسي / الجناح:</strong> كرسي #${ticket.chairNumber || 1}</div>
            <div><strong>الفرع:</strong> ${cleanBranchName} (${branchAddress})</div>
            <div><strong>التوقيت:</strong> ${new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th style="width: 5%; text-align: center;">#</th>
              <th style="width: 45%;">الخدمة أو المنتج</th>
              <th style="width: 20%;">النوع / التصنيف</th>
              <th style="width: 10%; text-align: center;">الكمية</th>
              <th style="width: 10%; text-align: center;">سعر الوحدة</th>
              <th style="width: 10%; text-align: left;">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${allItems.map((it) => `
              <tr>
                <td style="text-align: center; font-weight: bold;">${it.index}</td>
                <td style="font-weight: bold;">${it.name}</td>
                <td style="color: #555;">${it.type}</td>
                <td style="text-align: center; font-family: monospace;">${it.qty}</td>
                <td style="text-align: center; font-family: monospace;">${it.price} ج</td>
                <td style="text-align: left; font-weight: bold; font-family: monospace;">${it.total} ج</td>
              </tr>
            `).join("")}
          </tbody>
        </table>

        <div class="totals-wrap">
          <table class="totals-table">
            <tr>
              <td>إجمالي الحساب:</td>
              <td style="text-align: left; font-weight: bold; font-family: monospace;">${(ticket.servicesTotal || 0) + (ticket.retailTotal || 0)} ج.م</td>
            </tr>
            ${ticket.discount > 0 ? `
            <tr style="color: #b00;">
              <td>الخصم الممنوح:</td>
              <td style="text-align: left; font-weight: bold; font-family: monospace;">-${ticket.discount} ج.م</td>
            </tr>
            ` : ""}
            ${ticket.tipAmount > 0 ? `
            <tr>
              <td>الإكرامية / الخدمة:</td>
              <td style="text-align: left; font-weight: bold; font-family: monospace;">+${ticket.tipAmount} ج.م</td>
            </tr>
            ` : ""}
            <tr class="final-row">
              <td>المبلغ الإجمالي المدفوع:</td>
              <td style="text-align: left; font-family: monospace; font-size: 16px;">${ticket.finalAmount} ج.م</td>
            </tr>
          </table>
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
          <div style="text-align: center;">
            ${barcodeSvg}
          </div>
          ${receiptQrDataUrl ? `
          <div style="text-align: center; display: flex; align-items: center; gap: 10px;">
            <img src="${receiptQrDataUrl}" style="width: 80px; height: 80px;" alt="QR" />
            <div style="font-size: 10px; color: #555; text-align: right;">
              كود التحقق والحجز الذكي<br/>
              امسح للتحقق من صحة الفاتورة
            </div>
          </div>
          ` : ""}
        </div>

        <div class="stamps-row">
          <div class="stamp-box">
            <div>توقيع الكاشير المسئول</div>
            <div class="stamp-placeholder">${ticket.cashierName || currentUser?.name || "كاشير الباشا"}</div>
          </div>
          <div class="stamp-box">
            <div>توقيع المستلم / العميل</div>
            <div class="stamp-placeholder">${ticket.customerName || "توقيع العميل"}</div>
          </div>
          <div class="stamp-box">
            <div>خاتم الإدارة والاعتماد</div>
            <div class="stamp-placeholder">${brandName}</div>
          </div>
        </div>
        <div style="text-align: center; font-size: 11px; font-weight: bold; color: #333; margin-top: 14px;">
          ${footerNote}
        </div>

        <script>
          window.onafterprint = function() {
            try {
              if (window.opener && typeof window.opener.__onReceiptA4Done === "function") {
                window.opener.__onReceiptA4Done();
                delete window.opener.__onReceiptA4Done;
              }
            } catch (e) {}
            setTimeout(function() { window.close(); }, 300);
          };
          window.onload = function() {
            window.focus();
            setTimeout(function() { window.print(); }, 180);
          };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  };

  // 3. Send Electronic Receipt via WhatsApp
  const handleSendReceiptWhatsApp = (ticket: any) => {
    if (!ticket) return;
    const phone = ticket.customerPhone || "";
    const cleanPhone = phone.replace(/^0/, "20");

    let services: any[] = [];
    try {
      services = typeof ticket.services === "string" ? JSON.parse(ticket.services) : ticket.services || [];
    } catch {}

    let retailItems: any[] = [];
    try {
      retailItems = typeof ticket.retailItems === "string" ? JSON.parse(ticket.retailItems) : ticket.retailItems || [];
    } catch {}

    const servicesText = services.map((s: any) => `• ${s.nameAr}: ${s.price} ج.م`).join("\n");
    const productsText = retailItems.map((r: any) => `• ${r.nameAr} (×${r.qty}): ${r.total} ج.م`).join("\n");

    const message = `👑 *مجموعة صالونات وسبا الباشا VIP* 👑
--------------------------------
🧾 *إيصال دفع إلكتروني رسمي*
*رقم الإيصال:* #${ticket.ticketNumber}
*اسم العميل:* ${ticket.customerName || "عميلنا المميز"}
*التاريخ:* ${new Date().toLocaleDateString("ar-EG")} - ${new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
*المتخصص:* ${ticket.specialist?.name || "كابتن الباشا"} (كرسي #${ticket.chairNumber || 1})
*الفرع:* ${ticket.branch?.name || "فرع حدائق القبة"}
--------------------------------
*تفاصيل الحساب:*
${servicesText ? `*الخدمات:* \n${servicesText}\n` : ""}${productsText ? `*المنتجات:* \n${productsText}\n` : ""}
💰 *المبلغ الإجمالي المدفوع:* ${ticket.finalAmount} ج.م
💳 *طريقة الدفع:* ${ticket.paymentMethod === "CASH" ? "نقداً (كاش)" : ticket.paymentMethod === "CARD" ? "بطاقة بنكية (فيزا)" : ticket.paymentMethod === "INSTAPAY" ? "انستاباي" : "محفظة إلكترونية"}
--------------------------------
سعدنا جداً بخدمتكم في صالون وسبا الباشا الملكي، دي هيبة الباشا تليق بكم! ✨
📞 خدمة العملاء والحجز: 01210103025 - 01556782015`;

    window.open(`https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`, "_blank");
  };

  // Shared normalizer for shift Z-Report & A4 audit reports (works even when no shift was pre-opened)
  const resolveShiftReportContext = (shiftData: any, stats: any) => {
    const fallbackBranchName = isWomenTheme
      ? "حمام الباشا"
      : isNewSkinTheme
      ? "Care in Cave"
      : "دقن الباشا";

    const s = shiftData || openShift || {
      shiftNumber: 1,
      cashierName: currentUser?.name,
      branch: {
        name: currentUser?.branchName || fallbackBranchName,
      },
    };
    const st = stats || shiftStats || {};

    const branchName = s.branch?.name || currentUser?.branchName || fallbackBranchName;
    const openTimeStr = s.openedAt ? new Date(s.openedAt).toLocaleString("ar-EG") : "بداية اليوم";
    const closeTimeStr = s.closedAt
      ? new Date(s.closedAt).toLocaleString("ar-EG")
      : new Date().toLocaleString("ar-EG");
    const cashierDisplay = s.cashierName || s.openedBy || currentUser?.name || "كاشير الباشا";

    const servicesRev = s.servicesTotal ?? st.servicesTotal ?? 0;
    const retailRev = s.retailTotal ?? st.retailTotal ?? 0;
    const discountsVal = st.discountsTotal ?? st.discountTotal ?? 0;
    const tipsVal = st.tipsTotal ?? st.tipTotal ?? 0;
    const netVal = st.totalRevenue ?? st.netTotal ?? (servicesRev + retailRev - discountsVal + tipsVal);
    const cashVal = s.cashCollected ?? st.cashCollected ?? st.cashRevenue ?? 0;
    const visaVal = s.visaCollected ?? st.visaCollected ?? st.cardRevenue ?? 0;
    const instapayVal = s.instapayCollected ?? st.instapayCollected ?? st.instapayRevenue ?? 0;
    const vodafoneVal = s.vodafoneCollected ?? st.vodafoneCollected ?? st.vodafoneRevenue ?? 0;
    const advancesVal = s.advancesPayouts ?? st.advancesPayouts ?? st.advancesTotal ?? 0;
    const expensesVal = s.expensesTotal ?? st.expensesTotal ?? 0;
    const expectedCashVal = s.expectedCash ?? st.expectedCash ?? 0;
    const actualCashVal = s.actualCash ?? shiftForm.actualCash ?? expectedCashVal;
    const handedToDisplay = s.handedTo || shiftForm.handedTo;

    return {
      s,
      st,
      branchName,
      openTimeStr,
      closeTimeStr,
      cashierDisplay,
      servicesRev,
      retailRev,
      discountsVal,
      tipsVal,
      netVal,
      cashVal,
      visaVal,
      instapayVal,
      vodafoneVal,
      advancesVal,
      expensesVal,
      expectedCashVal,
      actualCashVal,
      handedToDisplay,
    };
  };

  // 4. Shift Handover Z-Report Thermal 80mm Print Engine (Xprinter)
  const executePrintShiftZReport = (shiftData: any, stats: any) => {
    const {
      s,
      branchName,
      openTimeStr,
      closeTimeStr,
      cashierDisplay,
      servicesRev,
      retailRev,
      discountsVal,
      tipsVal,
      netVal,
      cashVal,
      visaVal,
      instapayVal,
      vodafoneVal,
      advancesVal,
      expensesVal,
      actualCashVal,
      handedToDisplay,
    } = resolveShiftReportContext(shiftData, stats);

    const zReportHtml = `
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8" />
        <title>تقرير إقفال الوردية Z-Report #${s.shiftNumber || 1}</title>
        <style>
          @page { size: 72mm auto; margin: 0mm; }
          * { box-sizing: border-box; margin: 0; padding: 0; overflow-wrap: anywhere; word-break: break-word; }
          html, body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Tahoma, Arial, sans-serif;
            width: 68mm;
            max-width: 68mm;
            margin: 0;
            padding: 2mm 4mm 6mm 5mm;
            color: #000;
            background: #fff;
            font-size: 10.5px;
            line-height: 1.35;
          }
          .text-center { text-align: center; }
          .bold { font-weight: bold; }
          .black { font-weight: 900; }
          .dashed { border-bottom: 1.5px dashed #000; margin: 6px 0; }
          .row { display: flex; justify-content: space-between; gap: 4px; margin: 2px 0; }
          .box { border: 2px solid #000; padding: 6px; margin: 6px 0; background: #fafafa; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="text-center">
          <div style="font-size: 20px;">👑</div>
          <div class="black" style="font-size: 13px;">مجموعة صالونات وسبا الباشا VIP</div>
          <div class="bold" style="font-size: 11.5px; margin-top: 1px;">تقرير تقفيل الوردية اليومي (Z-REPORT)</div>
          <div style="font-size: 10px; margin-top: 2px;">${branchName}</div>
        </div>

        <div class="dashed"></div>

        <div style="font-size: 10px;">
          <div class="row"><span>رقم الوردية:</span><span class="bold">#${s.shiftNumber || 1}</span></div>
          <div class="row"><span>الكاشير المسئول:</span><span class="bold">${cashierDisplay}</span></div>
          <div class="row"><span>المستلم المعتمد:</span><span>${handedToDisplay}</span></div>
          <div class="row"><span>بدء الوردية:</span><span style="font-family: monospace;">${openTimeStr}</span></div>
          <div class="row"><span>إقفال الوردية:</span><span style="font-family: monospace;">${closeTimeStr}</span></div>
        </div>

        <div class="dashed"></div>

        <div style="font-size: 10.5px;">
          <div class="bold" style="margin-bottom: 3px;">📊 تفصيل الإيرادات:</div>
          <div class="row"><span>إيراد الخدمات والحلاقة:</span><span style="font-family: monospace;" class="bold">${servicesRev} ج.م</span></div>
          <div class="row"><span>إيراد مبيعات المنتجات:</span><span style="font-family: monospace;" class="bold">${retailRev} ج.م</span></div>
          <div class="row"><span>إجمالي الخصومات:</span><span style="font-family: monospace;">-${discountsVal} ج.م</span></div>
          <div class="row"><span>إجمالي الإكرامية والخدمة:</span><span style="font-family: monospace;">+${tipsVal} ج.م</span></div>
        </div>

        <div class="box">
          <div class="row" style="font-size: 12px;">
            <span>إجمالي الدخل الصافي:</span>
            <span style="font-family: monospace; font-size: 13px;">${netVal} ج.م</span>
          </div>
        </div>

        <div class="dashed"></div>

        <div style="font-size: 10px;">
          <div class="bold" style="margin-bottom: 3px;">💳 تفقيط وسائل الدفع:</div>
          <div class="row"><span>نقداً (كاش الدرج):</span><span class="bold" style="font-family: monospace;">${cashVal} ج.م</span></div>
          <div class="row"><span>بطاقة بنكية (فيزا):</span><span style="font-family: monospace;">${visaVal} ج.م</span></div>
          <div class="row"><span>انستاباي (InstaPay):</span><span style="font-family: monospace;">${instapayVal} ج.م</span></div>
          <div class="row"><span>فودافون كاش / محافظ:</span><span style="font-family: monospace;">${vodafoneVal} ج.م</span></div>
        </div>

        <div class="dashed"></div>

        <div style="font-size: 10px;">
          <div class="bold" style="margin-bottom: 3px;">💸 الخصومات النقدية من الدرج:</div>
          <div class="row"><span>سلف المختصين المصروفة:</span><span style="font-family: monospace;">-${advancesVal} ج.م</span></div>
          <div class="row"><span>مصروفات نثرية:</span><span style="font-family: monospace;">-${expensesVal} ج.م</span></div>
        </div>

        <div class="box">
          <div class="row" style="font-size: 12px;">
            <span>صافي النقدية المسلمة:</span>
            <span style="font-family: monospace; font-size: 14px;">${actualCashVal} ج.م</span>
          </div>
        </div>

        <div class="dashed"></div>

        <div style="margin-top: 8px; font-size: 9.5px;">
          <div class="row" style="margin-top: 6px;">
            <div style="width: 48%; text-align: center; border-top: 1px solid #000; padding-top: 4px;">
              توقيع الكاشير المسلّم<br/>(${cashierDisplay})
            </div>
            <div style="width: 48%; text-align: center; border-top: 1px solid #000; padding-top: 4px;">
              توقيع المستلم والاعتماد<br/>(${handedToDisplay})
            </div>
          </div>
        </div>

        <div class="text-center" style="font-size: 9px; color: #222; margin-top: 10px;">
          تم إقفال الوردية بنجاح • مجموعة الباشا VIP
        </div>
      </body>
      </html>
    `;

    printHtmlViaHiddenFrame(zReportHtml);
  };

  // 5. Shift Handover A4 Full Corporate Audit Report (with Services Breakdown & Materials Audit)
  const executePrintShiftA4Report = (shiftData: any, stats: any) => {
    const ctx = resolveShiftReportContext(shiftData, stats);
    const html = buildShiftDetailedHtmlReport({
      shiftNumber: ctx.s.shiftNumber || 1,
      branchName: ctx.branchName,
      cashierDisplay: ctx.cashierDisplay,
      handedToDisplay: shiftForm.handedTo || ctx.handedToDisplay,
      openTimeStr: ctx.openTimeStr,
      closeTimeStr: ctx.closeTimeStr,
      servicesRev: ctx.servicesRev,
      retailRev: ctx.retailRev,
      discountsVal: ctx.discountsVal,
      tipsVal: ctx.tipsVal,
      netVal: ctx.netVal,
      cashVal: ctx.cashVal,
      visaVal: ctx.visaVal,
      instapayVal: ctx.instapayVal,
      vodafoneVal: ctx.vodafoneVal,
      advancesVal: ctx.advancesVal,
      expensesVal: ctx.expensesVal,
      expectedCashVal: ctx.expectedCashVal,
      actualCashVal: ctx.actualCashVal,
      notes: shiftForm.notes || "",
      servicesBreakdown: stats?.servicesBreakdown || [],
      recipeComparison: stats?.recipeComparison || [],
      autoPrint: true,
    });
    const printWin = window.open("", "_blank", "width=850,height=950");
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.write(html);
    printWin.document.close();
  };

  const handleLogout = () => {
    clearStaffSession();
    router.push("/login");
  };

  // Parse active ticket services and retail items
  let parsedServices: any[] = [];
  try {
    parsedServices =
      typeof selectedTicket?.services === "string"
        ? JSON.parse(selectedTicket.services)
      : selectedTicket?.services || [];
  } catch {
    parsedServices = [];
  }

  let parsedRetail: any[] = [];
  try {
    parsedRetail =
      typeof selectedTicket?.retailItems === "string"
        ? JSON.parse(selectedTicket.retailItems)
        : selectedTicket?.retailItems || [];
  } catch {
    parsedRetail = [];
  }

  // Filtered Specialists by Branch / Gender
  const filteredSpecialists = isWomenTheme
    ? specialists.filter((s) => s.branchId === activeBranchId || (hammamBranch && s.branchId === hammamBranch.id))
    : isMenTheme
    ? specialists.filter((s) => s.branchId === activeBranchId || (daknBranch && s.branchId === daknBranch.id))
    : specialists;

  // Filtered Retail Products by Branch (only RETAIL items; Consumables stay in supplies)
  const branchRetailProducts = retailProducts.filter((p) => p.usageType !== "CONSUMABLE");
  const filteredProducts = isWomenTheme
    ? branchRetailProducts.filter((p) => p.branchId === activeBranchId || (hammamBranch && p.branchId === hammamBranch.id))
    : isMenTheme
    ? branchRetailProducts.filter((p) => p.branchId === activeBranchId || (daknBranch && p.branchId === daknBranch.id) || (!p.branchId && p.stockQty > 0))
    : branchRetailProducts;

  const posSearchMatches = posBarcodeInput.trim()
    ? filteredProducts
        .filter((p) => {
          const q = posBarcodeInput.trim().toLowerCase();
          return p.nameAr?.toLowerCase().includes(q) || p.barcode?.toLowerCase().includes(q);
        })
        .slice(0, 6)
    : [];

  // Calculate live checkout total
  const rawTotal = (selectedTicket?.servicesTotal || 0) + (selectedTicket?.retailTotal || 0);
  const calculatedFinal = Math.max(0, rawTotal - Number(discountAmount || 0) + Number(tipAmount || 0));

  return (
    <div
      className={`min-h-screen flex flex-col font-sans transition-colors duration-300 ${
        isWomenTheme
          ? "bg-[#0c040a] selection:bg-rose-500 selection:text-white"
          : "bg-[#0a0a0e] selection:bg-amber-500 selection:text-black"
      }`}
      dir="rtl"
    >
      {/* Lightweight Ambient Background Tint (Zero GPU blur lag on tablets/POS) */}
      <div
        className={`fixed inset-0 pointer-events-none opacity-40 ${
          isWomenTheme
            ? "bg-[radial-gradient(circle_at_top_right,rgba(225,29,72,0.12),transparent_55%)]"
            : "bg-[radial-gradient(circle_at_top_right,rgba(245,158,11,0.10),transparent_55%)]"
        }`}
      />

      {/* ─────────────────────────────────────────────────────────────
          1. POS HEADER (CLEAN 2-TIER RESPONSIVE COMMAND BAR)
         ───────────────────────────────────────────────────────────── */}
      <header
        className={`sticky top-0 z-40 backdrop-blur-md px-4 sm:px-6 py-3 shadow-lg no-print transition-colors duration-300 ${
          isWomenTheme
            ? "bg-[#150612]/95 border-b border-rose-500/35 shadow-rose-950/20"
            : "bg-[#0f0f15]/95 border-b border-amber-500/25 shadow-black/40"
        }`}
      >
        <div className="max-w-7xl mx-auto space-y-2.5">
          {/* Tier 1: Brand Identity, Branch Switcher & System Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 shrink-0">
              <div
                className={`w-11 h-11 rounded-2xl overflow-hidden border-2 bg-black shrink-0 shadow-md ${
                  isWomenTheme ? "border-rose-400 shadow-rose-500/20" : "border-amber-400 shadow-amber-500/20"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={isWomenTheme ? "/hammam-logo.jpg" : "/dakn-logo.jpg"}
                  alt="Logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className={`text-sm sm:text-base font-black whitespace-nowrap ${isWomenTheme ? "text-rose-300" : "text-amber-400"}`}>
                    {isWomenTheme
                      ? "كاشير حمام الباشا VIP (نقطة البيع) 🧖‍♀️✨"
                      : isMenTheme
                      ? "كاشير صالون دقن الباشا VIP (نقطة البيع POS) 💈👑"
                      : "كاشير مجموعة الباشا VIP (نقطة البيع POS)"}
                  </h2>
                  <span
                    className={`py-0.5 px-2 rounded-lg text-[10px] font-black border shrink-0 whitespace-nowrap ${
                      isWomenTheme
                        ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                        : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                    }`}
                  >
                    نشط 🟢
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-bold truncate">
                  الكاشير: {currentUser?.name}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isOwnerOrGM ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={activeBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                    className={`py-1.5 px-3 rounded-xl bg-[#181822] border text-xs font-bold focus:outline-none transition whitespace-nowrap ${
                      isWomenTheme
                        ? "border-rose-500/40 text-rose-300 focus:border-rose-400"
                        : "border-amber-500/30 text-amber-300 focus:border-amber-400"
                    }`}
                  >
                    <option value="ALL">جميع الفروع (المركزية)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <div className="hidden xl:flex items-center gap-1 bg-black/50 p-1 rounded-xl border border-white/10">
                    {branches.map((b) => {
                      const active = activeBranchId === b.id;
                      const shortName = b.code === "BR-HAMMAM-WOMEN" ? "حمام الباشا" : b.code === "BR-NEWSKIN" ? "كير إن كيف" : "دقن الباشا";
                      return (
                        <button
                          key={`pos-br-pill-${b.id}`}
                          type="button"
                          onClick={() => setSelectedBranchId(b.id)}
                          className={`py-1 px-2.5 rounded-lg text-[11px] font-black transition cursor-pointer ${
                            active
                              ? "bg-amber-500 text-slate-950 shadow"
                              : "text-slate-300 hover:bg-white/10"
                          }`}
                        >
                          {shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div
                  className={`py-1.5 px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 shadow-md whitespace-nowrap ${
                    isWomenTheme
                      ? "bg-rose-500/15 border-rose-500/40 text-rose-300 shadow-rose-950/30"
                      : "bg-amber-500/15 border-amber-500/40 text-amber-300 shadow-amber-950/30"
                  }`}
                  title="فرعك المصرح به حصرياً - غير متاح تبديل الفرع"
                >
                  <Lock className={`w-3.5 h-3.5 ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`} />
                  <span>{branches.find((b) => b.id === activeBranchId)?.name || currentUser?.branch?.name || "فرعك المعتمد"}</span>
                  <span className="text-[10px] opacity-75">(فرعك 🔒)</span>
                </div>
              )}

              <PwaInstallButton variant="compact" />

              <button
                onClick={fetchPosData}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition cursor-pointer shrink-0"
                title="تحديث"
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <Link
                href="/admin"
                className="py-1.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 text-xs font-bold transition whitespace-nowrap shrink-0"
              >
                لوحة الإدارة ⚙️
              </Link>

              <button
                onClick={handleLogout}
                className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition text-xs font-bold cursor-pointer shrink-0"
                title="خروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tier 2: Quick Cashier Operations Toolbar */}
          <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-white/10">
            <button
              onClick={() => {
                setAdmitCustomerName("");
                setAdmitCustomerPhone("");
                setAdmitSpecialistId(filteredSpecialists[0]?.id || "FIRST_AVAILABLE");
                setShowAdmitModal(true);
              }}
              className={`py-1.5 px-3.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0 cursor-pointer ${
                isWomenTheme
                  ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/20"
                  : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20"
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isWomenTheme ? "إجلاس عميلة 🧖‍♀️" : "إجلاس زبون 💺"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPosBookingModal(true)}
              className="py-1.5 px-3.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-black transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              title="حجز موعد قادم لعميل من شاشة الكاشير"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>حجز موعد لعميل 📅</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPrepayModal(true)}
              className={`py-1.5 px-3.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0 cursor-pointer ${
                isWomenTheme
                  ? "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/25"
                  : "bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300"
              }`}
              title="تحصيل المبلغ وإصدار الشيك أولاً قبل دخول الخدمة (نظام حمام الباشا)"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>تحصيل مسبق (قبل الخدمة) 💳</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAddonInitialParent(prepaidTodayTickets[0] || null);
                setShowAddonModal(true);
              }}
              className={`py-1.5 px-3.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0 cursor-pointer ${
                isWomenTheme
                  ? "bg-purple-500 hover:bg-purple-400 text-white shadow-purple-500/25"
                  : "bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/40 text-purple-200"
              }`}
              title="إصدار شيك إضافي للعميلة لمشروبات أو بشكير أو خدمات أثناء الخدمة"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>شيك إضافي لعميلة 🔗</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTicketHistoryModal(true)}
              className="py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-rose-500/35 text-rose-300 text-xs font-black transition flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="مراجعة الشيكات الصادرة واسترجاع أو تعديل شيك (بصلاحية الأربعة الكبار)"
            >
              <Receipt className="w-3.5 h-3.5 text-rose-400" />
              <span>الشيكات (استرجاع / تعديل) ↩️</span>
            </button>

            {lastPrintedTicket && (
              <button
                onClick={() => setShowReceiptModal(true)}
                className="py-1.5 px-3 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-purple-300 text-xs font-black transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
                title="معاينة وطباعة آخر إيصال أو إرساله واتساب"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>آخر إيصال #{lastPrintedTicket.ticketNumber} 🧾</span>
              </button>
            )}

            <button
              onClick={() => {
                setAdvanceSpecId(specialists[0]?.id || "");
                setShowAdvanceModal(true);
              }}
              className="py-1.5 px-3 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              title="صرف سلفة نقدية فورية لمختص على الكرسي"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>سلفة كاش 💸</span>
            </button>

            <button
              type="button"
              onClick={() => setShowBranchWarehouseModal(true)}
              className="py-1.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-black transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              title="استعراض أرصدة مخزن الفرع، جرد أول المدة بالباركود الثابت، واستلام الشحنات"
            >
              <Package className="w-3.5 h-3.5 text-emerald-400" />
              <span>مخزن الفرع والأرصدة 🏪</span>
            </button>

            <button
              type="button"
              onClick={() => setShowIncomingStockModal(true)}
              className={`py-1.5 px-3 rounded-xl text-xs font-black transition flex items-center gap-1.5 border shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
                pendingTransfers.length > 0
                  ? "bg-emerald-500/20 hover:bg-emerald-500/30 border-emerald-400 text-emerald-200 animate-pulse"
                  : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300"
              }`}
              title="استلام ومراجعة المنتجات وخامات التشغيل الواردة من المخزن المركزي"
            >
              <Package className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                استلام مخزن 📦{pendingTransfers.length > 0 ? ` (${pendingTransfers.length})` : ""}
              </span>
            </button>

            <button
              onClick={handleOpenTreasuryModal}
              className="py-1.5 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              title="عرض إيراد اليوم والخزنة والدرج"
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>الخزنة واليومية 💰</span>
            </button>

            <button
              onClick={() => handlePunchAttendance(isCheckedIn ? "CHECK_OUT" : "CHECK_IN")}
              disabled={punchingAttendance}
              className={`py-1.5 px-3 rounded-xl text-xs font-black transition flex items-center gap-1.5 border shadow-sm whitespace-nowrap shrink-0 cursor-pointer ${
                isCheckedIn
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/40 hover:bg-rose-500/25 animate-pulse"
              }`}
              title={isCheckedIn ? "أنت مسجل حضور - انقر لتسجيل الانصراف" : "انقر لتسجيل بصمة حضورك للوردية"}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>
                {punchingAttendance
                  ? "جاري..."
                  : isCheckedIn
                  ? "حاضر 🟢 (انصراف 🚪)"
                  : "بصمة حضور ⏰"}
              </span>
            </button>

            <button
              onClick={() => setShowShiftModal(true)}
              className="py-1.5 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-amber-400" />
              <span>حضور المختصين 💈</span>
            </button>

            <button
              onClick={() => setShowPrinterModal(true)}
              className="py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-500/35 text-amber-300 text-xs font-bold transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              title="مركز الفحص الذكي وإدارة طابعات الفواتير وإصلاح الأعطال"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>فاحص الطابعة 🖨️</span>
            </button>

            <Link
              href="/buffet"
              className="py-1.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-bold transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0"
              title="بوفيه الفرع وإضافة مشروبات / بشكير الحمام على الشيك"
            >
              <Coffee className="w-3.5 h-3.5 text-amber-400" />
              <span>البوفيه والحمام ☕</span>
            </Link>

            <button
              onClick={handleOpenCloseShiftModal}
              className="py-1.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-black transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer mr-auto"
              title="إقفال وردية الكاشير وتسليم النقدية للمالك"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>إقفال وتسليم الوردية 🔒</span>
            </button>
          </div>
        </div>
      </header>

      {/* LIVE BIG-FOUR APPROVAL STRIP FOR CASHIER (Advance / Refund / Ticket Edit) */}
      {approvalRequests.filter((r) => !dismissedApprovalIds.includes(r.id)).length > 0 && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 no-print">
          <div className="p-3 rounded-2xl bg-[#12121a] border border-amber-500/35 shadow-xl space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-amber-300 flex items-center gap-1.5">
                🔔 متابعة طلبات الموافقة مع الأربعة الكبار (سُلف • استرجاع • تعديل شيك)
              </span>
              <span className="text-[10px] text-slate-400">يتم التحديث تلقائياً</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {approvalRequests
                .filter((r) => !dismissedApprovalIds.includes(r.id))
                .map((req) => {
                  const isApproved = req.status === "APPROVED" || req.status === "MODIFIED";
                  const isRejected = req.status === "REJECTED";
                  const typeLabel =
                    req.requestType === "ADVANCE_REQUEST"
                      ? `💸 سلفة (${req.specialistName || "متخصص"})`
                      : req.requestType === "TICKET_REFUND"
                      ? `↩️ استرجاع شيك #${req.ticketNumber || ""}`
                      : `✏️ تعديل شيك #${req.ticketNumber || ""}`;

                  const amountText =
                    req.requestType === "ADVANCE_REQUEST"
                      ? req.status === "MODIFIED" && req.approvedAmount != null
                        ? `${req.requestedAmount} ← معدل إلى ${req.approvedAmount} ج`
                        : `${req.approvedAmount ?? req.requestedAmount ?? 0} ج`
                      : req.requestType === "TICKET_REFUND"
                      ? `-${req.originalAmount ?? 0} ج`
                      : `${req.originalAmount ?? 0} ← ${req.proposedAmount ?? 0} ج`;

                  return (
                    <div
                      key={`pos-app-${req.id}`}
                      className={`p-2.5 rounded-xl border flex flex-col justify-between gap-2 ${
                        isApproved
                          ? "bg-emerald-500/10 border-emerald-500/45"
                          : isRejected
                          ? "bg-rose-500/10 border-rose-500/40"
                          : "bg-amber-500/10 border-amber-500/30"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-black text-white">{typeLabel}</div>
                          <div className="text-[11px] font-mono text-amber-300 font-bold">{amountText}</div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[230px]">
                            {req.reason}
                          </div>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                            isApproved
                              ? "bg-emerald-500/20 text-emerald-300"
                              : isRejected
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-amber-500/20 text-amber-300 animate-pulse"
                          }`}
                        >
                          {req.status === "MODIFIED"
                            ? "موافقة بتعديل ✏️"
                            : isApproved
                            ? "موافق عليه ✓"
                            : isRejected
                            ? "مرفوض ❌"
                            : "بانتظار الرد ⏳"}
                        </span>
                      </div>

                      {isApproved && (
                        <button
                          type="button"
                          disabled={executingApprovalId === req.id}
                          onClick={() => handleExecuteApproval(req.id)}
                          className="w-full py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] transition cursor-pointer disabled:opacity-50"
                        >
                          {executingApprovalId === req.id
                            ? "جاري التنفيذ..."
                            : `🚀 تنفيذ وتحديث الدرج (${req.reviewedByName || "الإدارة"} ✓)`}
                        </button>
                      )}

                      {isRejected && (
                        <div className="flex items-center justify-between gap-2 text-[10px] text-rose-300">
                          <span>
                            رفض بواسطة: {req.reviewedByName || "الإدارة"}
                            {req.managerNotes ? ` (${req.managerNotes})` : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => setDismissedApprovalIds((prev) => [...prev, req.id])}
                            className="px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer"
                          >
                            إخفاء
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* INCOMING WAREHOUSE STOCK RECEIPT ALERT STRIP */}
      {pendingTransfers.length > 0 && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-3 no-print">
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/90 via-[#0d1f18] to-amber-950/80 border-2 border-emerald-500/50 shadow-xl flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shrink-0">
                <Truck className="w-5 h-5 animate-bounce" />
              </div>
              <div>
                <div className="font-black text-emerald-300">
                  📦 لستة أصناف واردة من المخزن المركزي بانتظار استلامك ({pendingTransfers.length} صنف)
                </div>
                <div className="text-[11px] text-slate-300">
                  راجع المنتجات وخامات التشغيل وشيك عليها واضغط تمام لتنزيلها في عهدة ورصيد الفرع.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowBranchWarehouseModal(true)}
              className="py-1.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 text-xs font-black transition flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 cursor-pointer"
              title="استعراض أرصدة مخزن الفرع، جرد أول المدة بالباركود الثابت، واستلام الشحنات"
            >
              <Package className="w-3.5 h-3.5 text-emerald-400" />
              <span>مخزن الفرع والأرصدة 🏪</span>
            </button>

            <button
              type="button"
              onClick={() => setShowIncomingStockModal(true)}
              className="py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-lg cursor-pointer"
            >
              📋 فتح لستة الاستلام والمراجعة ✓
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          2. POS MAIN WORKSPACE (SPLIT: CHAIRS BOARD / CHECKOUT PANEL)
         ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
        {/* LEFT / MAIN COLUMN: ACTIVE CHAIRS & TICKETS (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {(() => {
            const startOfTodayMs = (() => {
              const d = new Date();
              d.setHours(0, 0, 0, 0);
              return d.getTime();
            })();
            const waitingTickets = tickets.filter((t) => t.status === "WAITING" && !settledTicketIdsRef.current.has(t.id));
            const activeChairPool = tickets
              .filter(
                (t) =>
                  (t.status === "IN_CHAIR" || t.status === "READY_FOR_CASHIER") &&
                  !settledTicketIdsRef.current.has(t.id)
              )
              .sort((a, b) => {
                if (a.status !== b.status) return a.status === "READY_FOR_CASHIER" ? -1 : 1;
                return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
              });
            const chairTickets = activeChairPool.filter(
              (t) => new Date(t.createdAt).getTime() >= startOfTodayMs
            );
            const stalePriorDayTickets = activeChairPool.filter(
              (t) => new Date(t.createdAt).getTime() < startOfTodayMs
            );

            return (
              <>
                {/* 0. PREPAID CHECKS READY TO ENTER SERVICE (Hammam El Basha Pay-First Flow) */}
                {prepaidReadyTickets.length > 0 && (
                  <div className="p-4 rounded-3xl bg-rose-500/10 border-2 border-rose-500/40 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-rose-300 flex items-center gap-2">
                        <span>💳 شيكات مدفوعة مسبقاً — جاهزة لدخول الخدمة ({prepaidReadyTickets.length})</span>
                      </span>
                      <span className="text-[10px] text-rose-200">مدفوعة ومختومة</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {prepaidReadyTickets.map((pt) => (
                        <div
                          key={pt.id}
                          className="p-3 rounded-2xl bg-black/50 border border-rose-500/30 flex items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <div className="font-mono font-black text-amber-300">#{pt.ticketNumber} • {pt.finalAmount} ج</div>
                            <div className="font-bold text-white">{pt.customerName}</div>
                            <div className="text-[10px] text-slate-400">
                              {pt.specialist?.name || "أول خبيرة متاحة"}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setAddonInitialParent(pt);
                                setShowAddonModal(true);
                              }}
                              className="py-1.5 px-2.5 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/50 text-purple-200 font-black text-[10px] cursor-pointer"
                              title="إصدار شيك إضافي مرتبط بهذا الشيك"
                            >
                              + إضافي 🔗
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkPrepaidEntered(pt.id)}
                              className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer shrink-0"
                            >
                              دخول للخدمة 🧖‍♀️
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* ─────────────────────────────────────────────────────────────
                    1. WAITING LOUNGE & QUEUE (صالة الاستراحة وقائمة الانتظار بالصالون)
                   ───────────────────────────────────────────────────────────── */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-400 flex items-center justify-center text-sm">
                        🛋️
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-white flex items-center gap-2">
                          <span>صالة الاستراحة وقائمة الانتظار بالصالون</span>
                          <span className="py-0.5 px-2 rounded-full bg-sky-500/20 text-sky-300 font-mono text-[11px] font-black border border-sky-500/30">
                            {waitingTickets.length} زبائن
                          </span>
                        </h3>
                        <p className="text-[11px] text-slate-400">زبائن مباشرين وصلوا وينتظرون كابتن بالاسم أو أول كابتن يفضى</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAdmitCustomerName("");
                        setAdmitCustomerPhone("");
                        setAdmitSpecialistId("FIRST_AVAILABLE");
                        setAdmitMode("WAITING");
                        setShowAdmitModal(true);
                      }}
                      className="py-1 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة زبون للاستراحة 🛋️</span>
                    </button>
                  </div>

                  {waitingTickets.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-[#121218] border border-white/5 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                      <span>🛋️</span>
                      <span>لا يوجد زبائن حالياً في صالة الاستراحة • جميع الكباتن المتاحين جاهزون لاستقبال الزبائن على الكراسي 💈</span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {waitingTickets.map((wt) => {
                        const targetSpec = specialists.find((s) => s.id === wt.specialistId);
                        const isSpecific = !wt.notes?.includes("أول كابتن");
                        const isSpecReady = targetSpec?.status === "AVAILABLE";
                        const anySpecAvailable = specialists.some((s) => s.status === "AVAILABLE");
                        const waitMinutes = Math.max(1, Math.round((Date.now() - new Date(wt.createdAt).getTime()) / 60000));

                        return (
                          <div
                            key={wt.id}
                            className={`p-3.5 rounded-2xl border transition space-y-2.5 flex flex-col justify-between ${
                              isSpecReady || (!isSpecific && anySpecAvailable)
                                ? "bg-emerald-500/10 border-emerald-500/40 ring-1 ring-emerald-500/30 shadow-lg shadow-emerald-500/5"
                                : "bg-[#14141c] border-white/10"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs text-amber-400 font-black">
                                #{wt.ticketNumber}
                              </span>
                              <span className="py-0.5 px-2 rounded-lg bg-white/5 text-slate-300 font-mono text-[10px] font-bold">
                                ⏱️ ينتظر منذ {waitMinutes} د
                              </span>
                            </div>

                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <h4 className="font-black text-sm text-white">{wt.customerName}</h4>
                                {wt.customerPhone && (
                                  <span className="text-[11px] text-slate-400 font-mono">{wt.customerPhone}</span>
                                )}
                              </div>

                              {/* Specialist Preference & Live Status */}
                              <div className="text-[11px] p-2 rounded-xl bg-black/40 border border-white/5 space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-400 font-bold">المطلوب:</span>
                                  <span className="font-bold text-amber-300">
                                    {isSpecific ? `طلب كابتن (${targetSpec?.name || wt.specialist?.name}) بالاسم 👑` : "في انتظار أول كابتن يفضى ⏳"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between pt-0.5">
                                  <span className="text-slate-400">حالة الكابتن:</span>
                                  <span>
                                    {isSpecific ? (
                                      isSpecReady ? (
                                        <strong className="text-emerald-400 font-bold animate-pulse">🟢 الكرسي متاح الآن!</strong>
                                      ) : (
                                        <span className="text-amber-400 font-bold">🔴 مشغول على الكرسي #{targetSpec?.chairNumber}</span>
                                      )
                                    ) : anySpecAvailable ? (
                                      <strong className="text-emerald-400 font-bold animate-pulse">🟢 يوجد كابتن متاح الآن!</strong>
                                    ) : (
                                      <span className="text-rose-400 font-bold">🔴 جميع الكباتن مشغولون حالياً</span>
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 pt-1 border-t border-white/5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (!isSpecific) {
                                    setShowSeatPickerModal(wt);
                                  } else {
                                    handleSeatWaitingTicket(wt, targetSpec?.id);
                                  }
                                }}
                                className={`flex-1 py-2 px-3 rounded-xl font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md ${
                                  isSpecReady || (!isSpecific && anySpecAvailable)
                                    ? "bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20"
                                    : "bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300"
                                }`}
                              >
                                <Scissors className="w-3.5 h-3.5" />
                                <span>إجلاس على الكرسي الآن 💺</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCancelWaitingTicket(wt.id, wt.customerName)}
                                className="py-2 px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-300 hover:text-white transition text-xs font-bold cursor-pointer"
                                title="إلغاء الانتظار / مغادرة الصالون"
                              >
                                ✕
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Active Chairs & Finished Tickets */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-white flex items-center gap-2">
                      <Scissors className="w-4 h-4 text-amber-400" />
                      <span>كراسي الحلاقة والتذاكر اللحظية ({chairTickets.length})</span>
                    </h3>
                    <span className="text-[11px] text-amber-300 font-bold">
                      تحديث تلقائي كل 4 ثوانٍ ⚡
                    </span>
                  </div>

                  {chairTickets.length === 0 ? (
                    <div className="p-8 rounded-3xl bg-[#14141c] border border-white/10 text-center space-y-2">
                      <div className="text-2xl">💈</div>
                      <p className="text-xs text-slate-400 font-bold">
                        لا توجد كراسي مشغولة أو تذاكر بانتظار الحساب حالياً
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {chairTickets.map((t) => {
                        const isSelected = selectedTicket?.id === t.id;
                        const isReadyForCashier = t.status === "READY_FOR_CASHIER";
                        const isDirectRetail = !t.specialistId || (!t.specialist && t.ticketNumber?.startsWith("POS-"));

                        let servCount = 0;
                        try {
                          const s = typeof t.services === "string" ? JSON.parse(t.services) : t.services;
                          servCount = s.length;
                        } catch {}

                        return (
                          <div
                            key={t.id}
                            onClick={() => handleSelectTicket(t)}
                            className={`cursor-pointer p-4 rounded-2xl border transition space-y-3 flex flex-col justify-between ${
                              isSelected
                                ? "bg-amber-500/20 border-amber-400 ring-2 ring-amber-400 shadow-lg shadow-amber-500/10"
                                : isDirectRetail
                                ? "bg-gradient-to-b from-[#131a24] to-[#11151d] border-sky-500/45 hover:border-sky-400"
                                : isReadyForCashier
                                ? "bg-gradient-to-b from-[#181822] to-[#121218] border-emerald-500/50 hover:border-emerald-400 ring-1 ring-emerald-500/30"
                                : "bg-[#14141c] hover:bg-[#181824] border-white/10"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-xs text-amber-400 font-black">
                                #{t.ticketNumber}
                              </span>
                              <span
                                className={`py-0.5 px-2 rounded-full text-[10px] font-black ${
                                  isDirectRetail
                                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                                    : isReadyForCashier
                                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                }`}
                              >
                                {isDirectRetail
                                  ? "بيع مباشر 🛍️"
                                  : isReadyForCashier
                                  ? "جاهز للحساب 💰"
                                  : "على الكرسي ✂️"}
                              </span>
                            </div>

                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="font-black text-sm text-white">{t.customerName}</h4>
                                {t.parentTicketNumber && (
                                  <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-500/40 text-[10px] font-black font-mono shrink-0">
                                    🔗 تابع #{t.parentTicketNumber}
                                  </span>
                                )}
                              </div>
                              {isDirectRetail ? (
                                <p className="text-xs text-slate-400">
                                  البائع: <strong className="text-sky-300">{t.cashierName || currentUser?.name || "الكاشير"}</strong> (بدون متخصص)
                                </p>
                              ) : (
                                <p className="text-xs text-slate-400">
                                  المتخصص: <strong className="text-amber-300">{t.specialist?.name}</strong>{" "}
                                  (ك #{t.chairNumber})
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between border-t border-white/5 pt-2 text-xs gap-2">
                              <span className="text-slate-400">
                                {isDirectRetail ? "مبيعات مباشرة" : `${servCount} خدمات مسجلة`}
                                {" • "}
                                <span className="font-mono text-[10px] text-slate-400">
                                  {new Date(t.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                                </span>
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                {isOwnerOrGM && (
                                  <button
                                    type="button"
                                    onClick={(e) => handleDismissStaleTicket(t, e)}
                                    className="py-1 px-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/35 text-rose-300 text-[10px] font-black cursor-pointer"
                                    title="إغلاق وإزالة شيك مكرر أو منتهي بواسطة الإدارة"
                                  >
                                    إزالة 🗑️
                                  </button>
                                )}
                                <span className="font-mono text-base font-black text-amber-400">
                                  {t.finalAmount} ج.م
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {stalePriorDayTickets.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/35 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-black text-amber-300">
                          📅 شيكات مفتوحة متبقية من أيام سابقة ({stalePriorDayTickets.length})
                        </span>
                        <span className="text-[10px] text-slate-300">
                          يمكنك تحصيلها بالضغط عليها أو إزالتها إذا كانت محصلة مسبقاً
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {stalePriorDayTickets.map((st) => (
                          <div
                            key={`stale-${st.id}`}
                            onClick={() => handleSelectTicket(st)}
                            className={`p-2.5 rounded-xl border cursor-pointer flex items-center justify-between gap-2 text-xs transition ${
                              selectedTicket?.id === st.id
                                ? "bg-amber-500/20 border-amber-400"
                                : "bg-black/45 border-white/10 hover:border-amber-500/40"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-black text-amber-300">
                                #{st.ticketNumber} • {st.finalAmount} ج
                              </div>
                              <div className="text-[11px] text-slate-300 truncate">
                                {st.customerName} • {st.specialist?.name || "كاشير"}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                {new Date(st.createdAt).toLocaleDateString("ar-EG")}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => handleDismissStaleTicket(st, e)}
                              className="py-1 px-2.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 font-black text-[10px] shrink-0 cursor-pointer"
                            >
                              إغلاق وإزالة ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            );
          })()}

          {/* Barcode Gun Laser Scanner for Cashier POS */}
          <div className="p-4 rounded-3xl bg-gradient-to-r from-amber-500/20 via-black/80 to-slate-900 border-2 border-amber-500/50 shadow-xl space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Barcode className="w-5 h-5 text-amber-400 animate-pulse" />
                <h4 className="text-xs font-black text-amber-300">
                  مسح باركود المنتجات (مسدس الباركود 🔫):
                </h4>
              </div>
              <button
                type="button"
                disabled={creatingQuickRetail}
                onClick={handleCreateQuickRetailTicket}
                className="py-1 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60"
                title="فتح فاتورة بيع جديدة للعميل فوراً بدون حلاقة"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{creatingQuickRetail ? "جاري الفتح..." : "فاتورة بيع مباشر سريع 🛍️"}</span>
              </button>
            </div>

            <div className="relative">
              <input
                ref={posBarcodeInputRef}
                type="text"
                value={posBarcodeInput}
                onChange={(e) => setPosBarcodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleScanBarcodeInPos(posBarcodeInput);
                  }
                }}
                placeholder={
                  selectedTicket
                    ? `امسح الباركود أو ابحث باسم المنتج لتذكرة (${selectedTicket.customerName})...`
                    : "اختر تذكرة أولاً، ثم امسح الباركود أو اكتب اسم المنتج..."
                }
                className="w-full py-2.5 pr-10 pl-24 rounded-2xl bg-black/90 border border-amber-500/60 text-amber-300 font-bold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/30 placeholder-slate-500"
              />
              <Barcode className="w-4 h-4 text-amber-400 absolute right-3 top-1/2 -translate-y-1/2" />
              <button
                type="button"
                onClick={() => handleScanBarcodeInPos(posBarcodeInput)}
                className="absolute left-1.5 top-1/2 -translate-y-1/2 py-1 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] transition cursor-pointer"
              >
                إضافة 🛒
              </button>

              {posSearchMatches.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-[#12121a] border border-amber-500/45 shadow-2xl overflow-hidden divide-y divide-white/5">
                  {posSearchMatches.map((prod) => (
                    <button
                      key={`pos-match-${prod.id}`}
                      type="button"
                      disabled={!selectedTicket || prod.stockQty <= 0}
                      onClick={async () => {
                        if (!selectedTicket) {
                          showToast("error", `يرجى اختيار تذكرة أولاً لإضافة (${prod.nameAr})`);
                          return;
                        }
                        if (prod.stockQty <= 0) {
                          showToast("error", `نفذ رصيد (${prod.nameAr}) من الفرع`);
                          return;
                        }
                        await handleAddRetailProduct(prod);
                        showToast("success", `✅ تم إضافة (${prod.nameAr}) للفاتورة 🛒`);
                        setPosBarcodeInput("");
                      }}
                      className="w-full px-3 py-2 text-right hover:bg-amber-500/15 flex items-center justify-between gap-2 text-xs cursor-pointer disabled:opacity-40"
                    >
                      <div>
                        <div className="font-bold text-white">{prod.nameAr}</div>
                        <div className="text-[10px] font-mono text-slate-400">
                          {prod.barcode || "بدون باركود"} • متبقي: {prod.stockQty}
                        </div>
                      </div>
                      <span className="font-mono font-black text-amber-400">{prod.price} ج.م</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Retail Beauty Products Catalog (Add to Cart) */}
          <div className="space-y-3">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-amber-400" />
              <span>بضاعة التجميل والعناية (إضافة للفاتورة بضغطة زر):</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filteredProducts.map((prod) => (
                <button
                  key={prod.id}
                  onClick={() => handleAddRetailProduct(prod)}
                  disabled={!selectedTicket || prod.stockQty <= 0}
                  className="p-3 rounded-2xl bg-[#14141c] hover:bg-amber-500/15 border border-white/10 hover:border-amber-400 transition text-right space-y-1 group disabled:opacity-40"
                  title={!selectedTicket ? "اختر تذكرة عميل أولاً لإضافة المنتج" : ""}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-slate-400">
                      متبقي: {prod.stockQty}
                    </span>
                    <span className="w-5 h-5 rounded-md bg-amber-500/10 text-amber-400 flex items-center justify-center text-xs font-bold group-hover:bg-amber-500 group-hover:text-black transition">
                      +
                    </span>
                  </div>
                  <h5 className="font-black text-xs text-white truncate">{prod.nameAr}</h5>
                  <span className="font-mono text-xs text-amber-400 font-black block">
                    {prod.price} ج.م
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: ACTIVE CHECKOUT PANEL (5 cols) */}
        <div className="lg:col-span-5">
          <div className="p-4 sm:p-5 rounded-3xl bg-[#14141e] border-2 border-amber-500/40 shadow-2xl flex flex-col lg:sticky lg:top-28 lg:max-h-[calc(100vh-8rem)]">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3 shrink-0">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Banknote className="w-4 h-4 text-amber-400" />
                <span>لوحة الحساب والفاتورة</span>
              </h3>
              {selectedTicket && (
                <span className="font-mono text-xs text-amber-400 font-black">
                  #{selectedTicket.ticketNumber}
                </span>
              )}
            </div>

            {!selectedTicket ? (
              <div className="py-16 text-center space-y-2 text-slate-500">
                <div className="text-3xl">👈</div>
                <p className="text-xs font-bold">
                  اضغط على أي كرسي أو تذكرة من اليسار لإتمام الحساب وطباعة الإيصال
                </p>
              </div>
            ) : (
              <div className="flex flex-col flex-1 min-h-0">
                <div className="flex-1 min-h-0 overflow-y-auto space-y-3 text-xs pl-1">
                {/* Client & Specialist Summary */}
                <div className="p-3 rounded-2xl bg-black/50 border border-white/5 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">العميل الحالي:</span>
                    <strong className="text-white font-bold">{selectedTicket.customerName}</strong>
                  </div>
                  {selectedTicket.parentTicketNumber && (
                    <div className="flex justify-between">
                      <span className="text-purple-300">شيك إضافي تابع للأوردر:</span>
                      <strong className="text-purple-200 font-mono font-black">
                        #{selectedTicket.parentTicketNumber} 🔗
                      </strong>
                    </div>
                  )}
                  {selectedTicket.specialist?.name ? (
                    <div className="flex justify-between">
                      <span className="text-slate-400">المتخصص:</span>
                      <span className="text-amber-300 font-bold">
                        {selectedTicket.specialist.name} (كرسي #{selectedTicket.chairNumber})
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between">
                        <span className="text-slate-400">نوع الفاتورة:</span>
                        <span className="text-sky-300 font-bold">بيع مباشر — كاشير 🛍️</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] text-slate-400 shrink-0">المختص / الصنايعي (إن وجد):</span>
                        <select
                          value={selectedTicket.specialistId || ""}
                          onChange={(e) => {
                            const sid = e.target.value || null;
                            const sp = specialists.find((s) => s.id === sid) || null;
                            setSelectedTicket({
                              ...selectedTicket,
                              specialistId: sid,
                              specialist: sp,
                              chairNumber: sp?.chairNumber || 0,
                            });
                          }}
                          className="py-1 px-2 rounded-lg bg-black/70 border border-white/15 text-amber-300 text-[10px] font-bold max-w-[160px]"
                        >
                          <option value="">بدون (مبيعات كاشير فقط)</option>
                          {specialists
                            .filter((s) => !selectedTicket.branchId || s.branchId === selectedTicket.branchId)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name} (كرسي #{s.chairNumber})
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* Cashier Customer Registration Card (Strict: Cashier records name/phone) */}
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-black text-amber-300">
                    <span>📝 بيانات العميل (تسجيل الكاشير):</span>
                    {selectedTicket.status === "READY_FOR_CASHIER" && (
                      <span className="py-0.5 px-2 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] animate-pulse">
                        جاهز من المتخصص ✂️
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5 font-bold">اسم العميل:</label>
                      <input
                        type="text"
                        value={checkoutCustomerName}
                        onChange={(e) => setCheckoutCustomerName(e.target.value)}
                        placeholder={selectedTicket.customerName || "الاسم"}
                        className="w-full py-1.5 px-2.5 rounded-xl bg-black/60 border border-white/10 text-white text-xs font-bold focus:border-amber-400 outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5 font-bold">رقم الهاتف:</label>
                      <input
                        type="tel"
                        value={checkoutCustomerPhone}
                        onChange={(e) => setCheckoutCustomerPhone(e.target.value)}
                        placeholder="رقم الموبايل"
                        className="w-full py-1.5 px-2.5 rounded-xl bg-black/60 border border-white/10 text-white text-xs font-bold font-mono focus:border-amber-400 outline-none text-left"
                      />
                    </div>
                  </div>
                </div>

                {/* Items Breakdown */}
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  <span className="text-[11px] font-bold text-slate-400 block">
                    محتويات الفاتورة:
                  </span>

                  {parsedServices.map((srv, idx) => (
                    <div key={idx} className="flex justify-between text-slate-300 border-b border-white/5 pb-1">
                      <span>✂️ {srv.nameAr}</span>
                      <span className="font-mono font-bold text-amber-400">{srv.price} ج</span>
                    </div>
                  ))}

                  {parsedRetail.map((ret, idx) => (
                    <div key={`ret-${idx}`} className="flex justify-between text-slate-300 border-b border-white/5 pb-1">
                      <span>🛍️ {ret.nameAr} × {ret.qty}</span>
                      <span className="font-mono font-bold text-amber-400">{ret.total} ج</span>
                    </div>
                  ))}
                </div>

                {/* Percentage Discount (10% / 20% / 30%) + Branch Code Approval & Tip */}
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="p-3 rounded-2xl bg-black/50 border border-amber-500/25 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-black text-amber-300 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5" />
                        <span>طلب خصم بنسبة مئوية (يتطلب كود الفرع + موافقة الإدارة):</span>
                      </label>
                      {discountAmount > 0 && (
                        <span className="font-mono font-black text-emerald-400 text-[11px]">
                          -{discountAmount} ج.م
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {[0, 10, 20, 30].map((pct) => (
                        <button
                          key={`pct-${pct}`}
                          type="button"
                          onClick={() => {
                            setSelectedDiscountPercent(pct);
                            if (pct === 0 && !activeDiscountRequest) {
                              setDiscountAmount(0);
                            }
                          }}
                          className={`py-1.5 px-2 rounded-xl text-xs font-black transition cursor-pointer ${
                            selectedDiscountPercent === pct
                              ? pct === 0
                                ? "bg-slate-600 text-white"
                                : "bg-amber-500 text-slate-950 shadow-md"
                              : "bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
                          }`}
                        >
                          {pct === 0 ? "بدون" : `${pct}%`}
                        </button>
                      ))}
                    </div>

                    {selectedDiscountPercent > 0 && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={branchDiscountCodeInput}
                          onChange={(e) => setBranchDiscountCodeInput(e.target.value.toUpperCase())}
                          placeholder="أدخل كود خصم الفرع..."
                          className="flex-1 py-1.5 px-2.5 rounded-xl bg-black/70 border border-amber-500/35 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          disabled={submittingDiscountReq || activeDiscountRequest?.status === "PENDING"}
                          onClick={handleRequestPercentageDiscount}
                          className="py-1.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] transition disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          {submittingDiscountReq
                            ? "جاري الإرسال..."
                            : activeDiscountRequest?.status === "PENDING"
                            ? "بانتظار الإدارة ⏳"
                            : "إرسال للإدارة 🔐"}
                        </button>
                      </div>
                    )}

                    {activeDiscountRequest && (
                      <div
                        className={`p-2 rounded-xl text-[11px] font-bold border ${
                          activeDiscountRequest.status === "PENDING"
                            ? "bg-amber-500/15 border-amber-500/40 text-amber-200 animate-pulse"
                            : activeDiscountRequest.status === "REJECTED"
                            ? "bg-rose-500/15 border-rose-500/40 text-rose-200"
                            : "bg-emerald-500/15 border-emerald-500/40 text-emerald-200"
                        }`}
                      >
                        {activeDiscountRequest.status === "PENDING" && (
                          <span>
                            ⏳ تم إرسال طلب خصم {activeDiscountRequest.requestedPercent}% بكود ({activeDiscountRequest.discountCodeUsed}) — بانتظار قرار مدام شيماء / أ. أحمد بيبو...
                          </span>
                        )}
                        {(activeDiscountRequest.status === "APPROVED" ||
                          activeDiscountRequest.status === "MODIFIED") && (
                          <span>
                            ✅ تمت الموافقة على خصم {activeDiscountRequest.approvedPercent}% ({activeDiscountRequest.discountAmount} ج.م) بواسطة: {activeDiscountRequest.reviewedByName}
                          </span>
                        )}
                        {activeDiscountRequest.status === "REJECTED" && (
                          <span>
                            ❌ تم رفض طلب الخصم ({activeDiscountRequest.requestedPercent}%) بواسطة: {activeDiscountRequest.reviewedByName || "الإدارة"}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400">إكرامية / Tip (ج.م):</label>
                    <input
                      type="number"
                      min={0}
                      value={tipAmount}
                      onChange={(e) => setTipAmount(Number(e.target.value) || 0)}
                      className="w-full py-1.5 px-2.5 rounded-xl bg-black/60 border border-white/10 text-xs font-mono font-bold text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400">طريقة الدفع:</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "CASH", label: "كاش 💵" },
                      { id: "CARD", label: "فيزا / ماستر 💳" },
                      { id: "INSTAPAY", label: "انستاباي 📱" },
                      { id: "VODAFONE_CASH", label: "فودافون كاش 🔴" },
                    ].map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id)}
                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition ${
                          paymentMethod === pm.id
                            ? "bg-amber-500 text-slate-950 font-black"
                            : "bg-black/40 text-slate-400 hover:text-white border border-white/5"
                        }`}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                </div>

                </div>

                {/* Pinned Bottom Pay & Print Action Bar (Never Clipped!) */}
                <div className="shrink-0 pt-3 mt-3 border-t border-white/15 space-y-2.5 bg-[#14141e]">
                  {/* Final Total Display */}
                  <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                    <span className="text-sm font-black text-white">المبلغ الصافي المطلوب:</span>
                    <strong className="text-xl sm:text-2xl font-mono font-black text-amber-400">
                      {calculatedFinal} ج.م
                    </strong>
                  </div>

                  {/* Big Print & Settle Button */}
                  <button
                    onClick={handleSettleAndPrint}
                    disabled={settlingTicket}
                    className="w-full py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm transition flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    <Printer className="w-5 h-5" />
                    <span>
                      {settlingTicket ? "جارٍ التحصيل..." : `تحصيل ${calculatedFinal} ج.م وطباعة الإيصال 🖨️`}
                    </span>
                  </button>

                  {/* Supervisor Cancellation Request Option */}
                  <div className="pt-1 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowCancelRequestModal(selectedTicket)}
                      className="py-1.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>⚠️</span>
                      <span>طلب إلغاء / تعديل الفاتورة من المشرف العام</span>
                    </button>
                    {selectedTicket.notes?.includes("طلب إلغاء معلق") && (
                      <span className="text-[10px] text-amber-400 font-bold animate-pulse">
                        ⏳ قيد مراجعة المشرف
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ─────────────────────────────────────────────────────────────
          CASHIER SPECIALISTS SHIFT ATTENDANCE DRAWER / MODAL
         ───────────────────────────────────────────────────────────── */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans no-print" dir="rtl">
          <div className="relative w-full max-w-2xl bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">إدارة ورديات وحضور المختصين اليوم</h3>
                  <p className="text-xs text-slate-400">تفعيل حضور المختص لبدء استقبال الحجوزات أو تعطيله عند المغادرة/الإجازة 💈</p>
                </div>
              </div>
              <button
                onClick={() => setShowShiftModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 max-h-[65vh] overflow-y-auto pr-1">
              {filteredSpecialists.map((spec) => (
                <div key={spec.id} className="p-4 rounded-2xl bg-[#181824] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-amber-500/40 transition">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden border border-amber-400 bg-black shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={spec.photo || "/dakn-logo.jpg"} alt={spec.name} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-black text-sm text-white">{spec.name}</h4>
                        <span className="text-[10px] text-amber-300 font-bold bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                          كرسي #{spec.chairNumber}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400">{spec.title}</p>
                      {spec.statusReason && (
                        <p className="text-[10px] text-amber-300/80 pt-0.5">
                          📌 {spec.statusReason}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Shift Status Selector Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleQuickShiftStatus(spec.id, "AVAILABLE", "حاضر وبدأ الوردية")}
                      className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition border ${
                        spec.status === "AVAILABLE"
                          ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow-md font-black"
                          : "bg-white/5 hover:bg-emerald-500/20 text-emerald-300 border-white/5"
                      }`}
                    >
                      بدأ الوردية 🟢
                    </button>
                    <button
                      onClick={() => handleQuickShiftStatus(spec.id, "WITH_CLIENT", "على الكرسي مع عميل")}
                      className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition border ${
                        spec.status === "WITH_CLIENT"
                          ? "bg-amber-500 text-slate-950 border-amber-400 shadow-md font-black"
                          : "bg-white/5 hover:bg-amber-500/20 text-amber-300 border-white/5"
                      }`}
                    >
                      على الكرسي 💺
                    </button>
                    <button
                      onClick={() => handleQuickShiftStatus(spec.id, "BREAK", "استراحة قصيرة")}
                      className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition border ${
                        spec.status === "BREAK"
                          ? "bg-sky-500 text-slate-950 border-sky-400 shadow-md font-black"
                          : "bg-white/5 hover:bg-sky-500/20 text-sky-300 border-white/5"
                      }`}
                    >
                      استراحة ☕
                    </button>
                    <button
                      onClick={() => handleQuickShiftStatus(spec.id, "OFF_DUTY", "انتهت الوردية ومشي")}
                      className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition border ${
                        spec.status === "OFF_DUTY"
                          ? "bg-slate-700 text-white border-slate-600 shadow-md font-black"
                          : "bg-white/5 hover:bg-slate-700 text-slate-300 border-white/5"
                      }`}
                    >
                      مشي / انتهى اليوم 🏠
                    </button>
                    <button
                      onClick={() => handleQuickShiftStatus(spec.id, "DAY_OFF", "إجازة رسمية")}
                      className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition border ${
                        spec.status === "DAY_OFF"
                          ? "bg-purple-600 text-white border-purple-500 shadow-md font-black"
                          : "bg-white/5 hover:bg-purple-600/30 text-purple-300 border-white/5"
                      }`}
                    >
                      إجازة 🏖️
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 flex justify-end">
              <button
                onClick={() => setShowShiftModal(false)}
                className="py-2 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition"
              >
                إغلاق النافذة ✓
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          CASHIER ADMIT WALK-IN CUSTOMER TO CHAIR OR WAITING LOUNGE MODAL (SPACIOUS 2-COLUMNS WITH ARABIC CATEGORIES)
         ───────────────────────────────────────────────────────────── */}
      {showAdmitModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-4 sm:py-6 px-3 sm:px-6 font-sans no-print"
          dir="rtl"
        >
          <div className="relative w-full max-w-7xl my-auto bg-[#101018] border border-amber-500/40 rounded-3xl p-5 sm:p-7 shadow-2xl space-y-4 max-h-[94vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-400 flex items-center justify-center">
                  <Scissors className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">استقبال وإجلاس زبون وتحديد الخدمات 💺✨</h3>
                  <p className="text-xs text-slate-400">إجلاس فوري على الكرسي أو إضافة لصالة الاستراحة مع اختيار الخدمات المبدئية</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdmitModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAdmitCustomerToChair} noValidate className="overflow-y-auto pr-1 flex-1 text-xs">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* ──────────────────────────────────────────
                    RIGHT COLUMN: CUSTOMER & CHAIR DETAILS (4 COLS)
                   ────────────────────────────────────────── */}
                <div className="lg:col-span-4 space-y-3.5 bg-black/40 p-4 rounded-2xl border border-white/5">
                  <h4 className="font-bold text-amber-400 text-xs flex items-center gap-1.5 pb-1 border-b border-white/5">
                    <span>👤</span>
                    <span>بيانات العميل والكرسي</span>
                  </h4>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">اسم العميل (اختياري):</label>
                    <input
                      type="text"
                      value={admitCustomerName}
                      onChange={(e) => setAdmitCustomerName(e.target.value)}
                      placeholder="مثال: محمد مصطفى"
                      className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400 font-bold text-xs"
                    />
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">رقم الهاتف (اختياري للـ CRM وسجل الزيارات):</label>
                    <input
                      type="tel"
                      value={admitCustomerPhone}
                      onChange={(e) => setAdmitCustomerPhone(e.target.value)}
                      placeholder="010XXXXXXXX"
                      className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:outline-none focus:border-amber-400 text-xs text-left"
                    />
                  </div>

                  <div>
                    <label className="text-slate-300 font-bold block mb-1">تفضيل الكابتن والكرسي:</label>
                    <select
                      value={admitSpecialistId}
                      onChange={(e) => {
                        setAdmitSpecialistId(e.target.value);
                        if (e.target.value === "FIRST_AVAILABLE") {
                          setAdmitMode("WAITING");
                        } else {
                          const spec = specialists.find((s) => s.id === e.target.value);
                          if (spec && spec.status !== "AVAILABLE") {
                            setAdmitMode("WAITING");
                          }
                        }
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold text-xs"
                    >
                      <option value="FIRST_AVAILABLE">
                        {isWomenTheme ? "⏳ في انتظار أول خبيرة سبا تفضى (بدون تفضيل)" : "⏳ في انتظار أول كابتن يفضى (بدون تفضيل)"}
                      </option>
                      {filteredSpecialists.map((spec) => (
                        <option key={spec.id} value={spec.id}>
                          {spec.name} • كرسي #{spec.chairNumber} ({spec.status === "AVAILABLE" ? "متاح فوراً 🟢" : "مشغول على الكرسي 🔴"})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Seating Mode Selection */}
                  {(() => {
                    const isFirst = admitSpecialistId === "FIRST_AVAILABLE" || !admitSpecialistId;
                    const chosenSpec = specialists.find((s) => s.id === admitSpecialistId);
                    const isSpecBusy = chosenSpec && chosenSpec.status !== "AVAILABLE";

                    if (isFirst) {
                      return (
                        <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-300 text-[11px] space-y-1">
                          <div className="font-bold flex items-center gap-1">
                            <span>🛋️</span>
                            <span>صالة الاستراحة وقائمة الانتظار VIP</span>
                          </div>
                          <p className="text-slate-300 text-[10px] leading-relaxed">
                            سيتم تسجيل الزبون في قائمة الانتظار، وبمجرد فراغ أي كابتن ستتمكن من إجلاسه فوراً بنقرة زر واحدة.
                          </p>
                        </div>
                      );
                    }

                    if (isSpecBusy) {
                      return (
                        <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] space-y-1">
                          <div className="font-black flex items-center gap-1">
                            <span>⚠️</span>
                            <span>الكابتن ({chosenSpec?.name}) مشغول حالياً على الكرسي #{chosenSpec?.chairNumber}</span>
                          </div>
                          <p className="text-slate-300 text-[10px] leading-relaxed">
                            الزبون اختار هذا الكابتن بالاسم ومستعد للانتظار بصالة الاستراحة 👑
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-1.5 pt-1">
                        <label className="text-slate-300 font-bold block">طريقة التوجيه المطلوبة:</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setAdmitMode("CHAIR")}
                            className={`p-2.5 rounded-xl border text-center font-bold text-xs transition cursor-pointer ${
                              admitMode === "CHAIR"
                                ? "bg-emerald-500 text-slate-950 border-emerald-400 font-black shadow-md shadow-emerald-500/20"
                                : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300"
                            }`}
                          >
                            💺 إجلاس فوري
                          </button>
                          <button
                            type="button"
                            onClick={() => setAdmitMode("WAITING")}
                            className={`p-2.5 rounded-xl border text-center font-bold text-xs transition cursor-pointer ${
                              admitMode === "WAITING"
                                ? "bg-sky-500 text-slate-950 border-sky-400 font-black shadow-md shadow-sky-500/20"
                                : "bg-white/5 hover:bg-white/10 border-white/10 text-slate-300"
                            }`}
                          >
                            🛋️ استراحة (ينتظر)
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <button
                    type="submit"
                    disabled={admittingClient}
                    className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer pt-2 mt-2"
                  >
                    {admittingClient
                      ? "جاري التسجيل..."
                      : admitMode === "CHAIR" && admitSpecialistId !== "FIRST_AVAILABLE"
                      ? "توجيه الزبون للكرسي وبدء الخدمة 🚀"
                      : "تسجيل الزبون بصالة الاستراحة وقائمة الانتظار 🛋️"}
                  </button>
                </div>

                {/* ──────────────────────────────────────────
                    LEFT COLUMN: SERVICES CATALOG & ARABIC CATEGORIES (8 COLS)
                   ────────────────────────────────────────── */}
                <div className="lg:col-span-8 space-y-3 bg-black/40 p-4 rounded-2xl border border-white/5 flex flex-col">
                  {/* Category dictionary & branch-aware filter */}
                  {(() => {
                    // 1. Precise Category Lists per Branch / Entity
                    const MEN_CATEGORIES = [
                      "HAIR",
                      "BEARD",
                      "COLOR_KERATIN",
                      "SKIN_CARE",
                      "BODY_CARE",
                      "TREATMENT_HAIR",
                      "WAXING",
                      "MEN_SPA",
                      "VIP_PACKAGES",
                      "KIDS",
                    ];

                    const WOMEN_CATEGORIES = [
                      "LADIES_SPA",
                      "BODY_MASKS",
                      "LADIES_HAIR",
                      "LADIES_COLOR",
                      "LADIES_SKIN",
                      "BROWS_LASHES",
                      "NAILS",
                      "EXTENSIONS",
                      "WAX_SWEET",
                      "MAKEUP",
                      "MASSAGE",
                    ];

                    const NEWSKIN_CATEGORIES = [
                      "NEWSKIN_LASER",
                      "NEWSKIN_DERMA",
                      "NEWSKIN_MICRO",
                      "NEWSKIN_PEDICURE",
                    ];

                    const ARABIC_CATS: Record<string, string> = {
                      ALL: "كل الأقسام 👑",
                      HAIR: "قصات الشعر 💈",
                      BEARD: "حلاقة ولحية 🪒",
                      COLOR_KERATIN: "صبغات وفرد رجالي ✨",
                      SKIN_CARE: "تنظيف بشرة وهيدرافيشال 🧖‍♂️",
                      BODY_CARE: "باديكير وعناية رجالي 🧼",
                      TREATMENT_HAIR: "معالجات شعر وكافيار 💆‍♂️",
                      WAXING: "واكس رجالي 🍯",
                      MEN_SPA: "حمامات رجالية ملكية 🛁",
                      VIP_PACKAGES: "عروض وبكجات VIP 👑",
                      KIDS: "أطفال 👦",
                      LADIES_SPA: "حمامات سبا حريمي 🧖‍♀️",
                      LADIES_HAIR: "تصفيف وتسريحات حريمي 💇‍♀️",
                      EXTENSIONS: "إكستنشن وتركيبات 🎀",
                      LADIES_COLOR: "صبغات وهايلايت حريمي 🎨",
                      BROWS_LASHES: "حواجب ورموش 👁️",
                      LADIES_SKIN: "بشرة وتنظيف وجه حريمي 🌸",
                      BODY_MASKS: "ماسكات ودلكة الجسم 🌺",
                      MAKEUP: "ميكاب وسواريه 💄",
                      WAX_SWEET: "سويت وواكس حريمي 🍯",
                      NAILS: "أظافر وباديكير 💅",
                      MASSAGE: "مساج واستجمام 💆‍♀️",
                      NEWSKIN_LASER: "ليزر كير إن كيف ⚡",
                      NEWSKIN_MICRO: "مايكروبليدينج 🌟",
                      NEWSKIN_DERMA: "ديرما وميزوثيرابي 🩺",
                      NEWSKIN_PEDICURE: "باديكير سبا إيطالي 🇮🇹",
                    };

                    // 2. Distinct Color Themes & Icons per Category for High-End Interactive Tiles
                    const CATEGORY_STYLES: Record<string, { bg: string; border: string; activeBorder: string; activeBg: string; text: string; badgeBg: string; icon: string }> = {
                      HAIR: {
                        bg: "from-amber-950/40 via-[#18120d] to-black",
                        border: "border-amber-500/25 hover:border-amber-400",
                        activeBorder: "border-amber-400 ring-2 ring-amber-400/50 shadow-lg shadow-amber-500/25",
                        activeBg: "bg-gradient-to-br from-amber-500/30 via-amber-950/50 to-black",
                        text: "text-amber-300",
                        badgeBg: "bg-amber-500/20 text-amber-300 border-amber-500/30",
                        icon: "💈",
                      },
                      BEARD: {
                        bg: "from-cyan-950/40 via-[#0d1618] to-black",
                        border: "border-cyan-500/25 hover:border-cyan-400",
                        activeBorder: "border-cyan-400 ring-2 ring-cyan-400/50 shadow-lg shadow-cyan-500/25",
                        activeBg: "bg-gradient-to-br from-cyan-500/30 via-cyan-950/50 to-black",
                        text: "text-cyan-300",
                        badgeBg: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
                        icon: "🪒",
                      },
                      SKIN_CARE: {
                        bg: "from-emerald-950/40 via-[#0d1814] to-black",
                        border: "border-emerald-500/25 hover:border-emerald-400",
                        activeBorder: "border-emerald-400 ring-2 ring-emerald-400/50 shadow-lg shadow-emerald-500/25",
                        activeBg: "bg-gradient-to-br from-emerald-500/30 via-emerald-950/50 to-black",
                        text: "text-emerald-300",
                        badgeBg: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
                        icon: "🧖‍♂️",
                      },
                      BODY_CARE: {
                        bg: "from-blue-950/40 via-[#0d1318] to-black",
                        border: "border-blue-500/25 hover:border-blue-400",
                        activeBorder: "border-blue-400 ring-2 ring-blue-400/50 shadow-lg shadow-blue-500/25",
                        activeBg: "bg-gradient-to-br from-blue-500/30 via-blue-950/50 to-black",
                        text: "text-blue-300",
                        badgeBg: "bg-blue-500/20 text-blue-300 border-blue-500/30",
                        icon: "🧼",
                      },
                      TREATMENT_HAIR: {
                        bg: "from-orange-950/40 via-[#18130d] to-black",
                        border: "border-orange-500/25 hover:border-orange-400",
                        activeBorder: "border-orange-400 ring-2 ring-orange-400/50 shadow-lg shadow-orange-500/25",
                        activeBg: "bg-gradient-to-br from-orange-500/30 via-orange-950/50 to-black",
                        text: "text-orange-300",
                        badgeBg: "bg-orange-500/20 text-orange-300 border-orange-500/30",
                        icon: "💆‍♂️",
                      },
                      COLOR_KERATIN: {
                        bg: "from-purple-950/40 via-[#160d18] to-black",
                        border: "border-purple-500/25 hover:border-purple-400",
                        activeBorder: "border-purple-400 ring-2 ring-purple-400/50 shadow-lg shadow-purple-500/25",
                        activeBg: "bg-gradient-to-br from-purple-500/30 via-purple-950/50 to-black",
                        text: "text-purple-300",
                        badgeBg: "bg-purple-500/20 text-purple-300 border-purple-500/30",
                        icon: "✨",
                      },
                      WAXING: {
                        bg: "from-yellow-950/40 via-[#18170d] to-black",
                        border: "border-yellow-500/25 hover:border-yellow-400",
                        activeBorder: "border-yellow-400 ring-2 ring-yellow-400/50 shadow-lg shadow-yellow-500/25",
                        activeBg: "bg-gradient-to-br from-yellow-500/30 via-yellow-950/50 to-black",
                        text: "text-yellow-300",
                        badgeBg: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30",
                        icon: "🍯",
                      },
                      MEN_SPA: {
                        bg: "from-amber-900/40 via-[#20150b] to-black",
                        border: "border-amber-400/30 hover:border-amber-300",
                        activeBorder: "border-amber-300 ring-2 ring-amber-300/50 shadow-lg shadow-amber-500/30",
                        activeBg: "bg-gradient-to-br from-amber-400/35 via-amber-950/60 to-black",
                        text: "text-amber-200",
                        badgeBg: "bg-amber-400/20 text-amber-200 border-amber-400/40",
                        icon: "🛁",
                      },
                      VIP_PACKAGES: {
                        bg: "from-yellow-900/45 via-[#231a08] to-black",
                        border: "border-yellow-400/40 hover:border-yellow-300",
                        activeBorder: "border-yellow-300 ring-2 ring-yellow-300/60 shadow-lg shadow-yellow-500/35",
                        activeBg: "bg-gradient-to-br from-yellow-400/40 via-yellow-950/60 to-black",
                        text: "text-yellow-200",
                        badgeBg: "bg-yellow-400/25 text-yellow-200 border-yellow-400/50",
                        icon: "👑",
                      },
                      KIDS: {
                        bg: "from-lime-950/40 via-[#13180d] to-black",
                        border: "border-lime-500/25 hover:border-lime-400",
                        activeBorder: "border-lime-400 ring-2 ring-lime-400/50 shadow-lg shadow-lime-500/25",
                        activeBg: "bg-gradient-to-br from-lime-500/30 via-lime-950/50 to-black",
                        text: "text-lime-300",
                        badgeBg: "bg-lime-500/20 text-lime-300 border-lime-500/30",
                        icon: "👦",
                      },
                      LADIES_SPA: {
                        bg: "from-rose-950/40 via-[#1c0d15] to-black",
                        border: "border-rose-500/25 hover:border-rose-400",
                        activeBorder: "border-rose-400 ring-2 ring-rose-400/50 shadow-lg shadow-rose-500/25",
                        activeBg: "bg-gradient-to-br from-rose-500/30 via-rose-950/50 to-black",
                        text: "text-rose-300",
                        badgeBg: "bg-rose-500/20 text-rose-300 border-rose-500/30",
                        icon: "🧖‍♀️",
                      },
                      BODY_MASKS: {
                        bg: "from-pink-950/40 via-[#1a0d17] to-black",
                        border: "border-pink-500/25 hover:border-pink-400",
                        activeBorder: "border-pink-400 ring-2 ring-pink-400/50 shadow-lg shadow-pink-500/25",
                        activeBg: "bg-gradient-to-br from-pink-500/30 via-pink-950/50 to-black",
                        text: "text-pink-300",
                        badgeBg: "bg-pink-500/20 text-pink-300 border-pink-500/30",
                        icon: "🌺",
                      },
                      LADIES_HAIR: {
                        bg: "from-fuchsia-950/40 via-[#180d19] to-black",
                        border: "border-fuchsia-500/25 hover:border-fuchsia-400",
                        activeBorder: "border-fuchsia-400 ring-2 ring-fuchsia-400/50 shadow-lg shadow-fuchsia-500/25",
                        activeBg: "bg-gradient-to-br from-fuchsia-500/30 via-fuchsia-950/50 to-black",
                        text: "text-fuchsia-300",
                        badgeBg: "bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/30",
                        icon: "💇‍♀️",
                      },
                      LADIES_COLOR: {
                        bg: "from-violet-950/40 via-[#140d1a] to-black",
                        border: "border-violet-500/25 hover:border-violet-400",
                        activeBorder: "border-violet-400 ring-2 ring-violet-400/50 shadow-lg shadow-violet-500/25",
                        activeBg: "bg-gradient-to-br from-violet-500/30 via-violet-950/50 to-black",
                        text: "text-violet-300",
                        badgeBg: "bg-violet-500/20 text-violet-300 border-violet-500/30",
                        icon: "🎨",
                      },
                      LADIES_SKIN: {
                        bg: "from-rose-950/40 via-[#1b0d13] to-black",
                        border: "border-rose-400/25 hover:border-rose-300",
                        activeBorder: "border-rose-300 ring-2 ring-rose-300/50 shadow-lg shadow-rose-500/25",
                        activeBg: "bg-gradient-to-br from-rose-400/30 via-rose-950/50 to-black",
                        text: "text-rose-200",
                        badgeBg: "bg-rose-400/20 text-rose-200 border-rose-400/30",
                        icon: "🌸",
                      },
                      BROWS_LASHES: {
                        bg: "from-purple-950/40 via-[#150d19] to-black",
                        border: "border-purple-400/25 hover:border-purple-300",
                        activeBorder: "border-purple-300 ring-2 ring-purple-300/50 shadow-lg shadow-purple-500/25",
                        activeBg: "bg-gradient-to-br from-purple-400/30 via-purple-950/50 to-black",
                        text: "text-purple-200",
                        badgeBg: "bg-purple-400/20 text-purple-200 border-purple-400/30",
                        icon: "👁️",
                      },
                      NAILS: {
                        bg: "from-pink-950/40 via-[#1c0d16] to-black",
                        border: "border-pink-400/25 hover:border-pink-300",
                        activeBorder: "border-pink-300 ring-2 ring-pink-300/50 shadow-lg shadow-pink-500/25",
                        activeBg: "bg-gradient-to-br from-pink-400/30 via-pink-950/50 to-black",
                        text: "text-pink-200",
                        badgeBg: "bg-pink-400/20 text-pink-200 border-pink-400/30",
                        icon: "💅",
                      },
                      EXTENSIONS: {
                        bg: "from-red-950/40 via-[#1a0d10] to-black",
                        border: "border-red-500/25 hover:border-red-400",
                        activeBorder: "border-red-400 ring-2 ring-red-400/50 shadow-lg shadow-red-500/25",
                        activeBg: "bg-gradient-to-br from-red-500/30 via-red-950/50 to-black",
                        text: "text-red-300",
                        badgeBg: "bg-red-500/20 text-red-300 border-red-500/30",
                        icon: "🎀",
                      },
                      WAX_SWEET: {
                        bg: "from-amber-950/40 via-[#18130d] to-black",
                        border: "border-amber-400/25 hover:border-amber-300",
                        activeBorder: "border-amber-300 ring-2 ring-amber-300/50 shadow-lg shadow-amber-500/25",
                        activeBg: "bg-gradient-to-br from-amber-400/30 via-amber-950/50 to-black",
                        text: "text-amber-200",
                        badgeBg: "bg-amber-400/20 text-amber-200 border-amber-400/30",
                        icon: "🍯",
                      },
                      MAKEUP: {
                        bg: "from-rose-950/40 via-[#1c0d12] to-black",
                        border: "border-rose-600/30 hover:border-rose-400",
                        activeBorder: "border-rose-400 ring-2 ring-rose-400/50 shadow-lg shadow-rose-500/25",
                        activeBg: "bg-gradient-to-br from-rose-600/30 via-rose-950/50 to-black",
                        text: "text-rose-200",
                        badgeBg: "bg-rose-600/20 text-rose-200 border-rose-600/30",
                        icon: "💄",
                      },
                      MASSAGE: {
                        bg: "from-teal-950/40 via-[#0d1816] to-black",
                        border: "border-teal-500/25 hover:border-teal-400",
                        activeBorder: "border-teal-400 ring-2 ring-teal-400/50 shadow-lg shadow-teal-500/25",
                        activeBg: "bg-gradient-to-br from-teal-500/30 via-teal-950/50 to-black",
                        text: "text-teal-300",
                        badgeBg: "bg-teal-500/20 text-teal-300 border-teal-500/30",
                        icon: "💆‍♀️",
                      },
                      NEWSKIN_LASER: {
                        bg: "from-cyan-950/40 via-[#09181d] to-black",
                        border: "border-cyan-400/30 hover:border-cyan-300",
                        activeBorder: "border-cyan-300 ring-2 ring-cyan-300/60 shadow-lg shadow-cyan-500/30",
                        activeBg: "bg-gradient-to-br from-cyan-400/30 via-cyan-950/50 to-black",
                        text: "text-cyan-200",
                        badgeBg: "bg-cyan-400/20 text-cyan-200 border-cyan-400/40",
                        icon: "⚡",
                      },
                      NEWSKIN_MICRO: {
                        bg: "from-amber-950/40 via-[#18150d] to-black",
                        border: "border-amber-400/30 hover:border-amber-300",
                        activeBorder: "border-amber-300 ring-2 ring-amber-300/50 shadow-lg shadow-amber-500/25",
                        activeBg: "bg-gradient-to-br from-amber-400/30 via-amber-950/50 to-black",
                        text: "text-amber-200",
                        badgeBg: "bg-amber-400/20 text-amber-200 border-amber-400/40",
                        icon: "🌟",
                      },
                      NEWSKIN_DERMA: {
                        bg: "from-teal-950/40 via-[#0d1a18] to-black",
                        border: "border-teal-400/30 hover:border-teal-300",
                        activeBorder: "border-teal-300 ring-2 ring-teal-300/50 shadow-lg shadow-teal-500/25",
                        activeBg: "bg-gradient-to-br from-teal-400/30 via-teal-950/50 to-black",
                        text: "text-teal-200",
                        badgeBg: "bg-teal-400/20 text-teal-200 border-teal-400/40",
                        icon: "🩺",
                      },
                      NEWSKIN_PEDICURE: {
                        bg: "from-emerald-950/40 via-[#0d1914] to-black",
                        border: "border-emerald-400/30 hover:border-emerald-300",
                        activeBorder: "border-emerald-300 ring-2 ring-emerald-300/50 shadow-lg shadow-emerald-500/25",
                        activeBg: "bg-gradient-to-br from-emerald-400/30 via-emerald-950/50 to-black",
                        text: "text-emerald-200",
                        badgeBg: "bg-emerald-400/20 text-emerald-200 border-emerald-400/40",
                        icon: "🇮🇹",
                      },
                    };

                    const defaultStyle = {
                      bg: "from-slate-900 via-slate-950 to-black",
                      border: "border-white/10 hover:border-amber-400/50",
                      activeBorder: "border-amber-400 ring-2 ring-amber-400/50 shadow-lg shadow-amber-500/20",
                      activeBg: "bg-gradient-to-br from-amber-500/25 to-black",
                      text: "text-slate-200",
                      badgeBg: "bg-white/10 text-slate-300 border-white/10",
                      icon: "✨",
                    };

                    // 3. Strictly Filter Services Catalog by Branch
                    const allowedBranchCategories = isNewSkinTheme
                      ? NEWSKIN_CATEGORIES
                      : isWomenTheme
                      ? WOMEN_CATEGORIES
                      : MEN_CATEGORIES;

                    const branchServices = (activeBranchId === "ALL" && isOwnerOrGM)
                      ? servicesCatalog
                      : servicesCatalog.filter((svc) => allowedBranchCategories.includes(svc.category));

                    const rawCats = [
                      "ALL",
                      "FAVORITES",
                      ...allowedBranchCategories.filter((cat) => branchServices.some((s) => s.category === cat)),
                    ];

                    const filteredServices = branchServices.filter((svc) => {
                      const matchCat =
                        admitServiceCategory === "FAVORITES"
                          ? Boolean(svc.isFavorite)
                          : admitServiceCategory === "ALL" || svc.category === admitServiceCategory;
                      const matchSearch =
                        !admitServiceSearch.trim() ||
                        svc.nameAr?.toLowerCase().includes(admitServiceSearch.trim().toLowerCase());
                      return matchCat && matchSearch;
                    });

                    return (
                      <>
                        <div className="flex items-center justify-between pb-1 border-b border-white/5">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-amber-300 text-sm block">
                              قائمة الخدمات المطلوبة مبدئياً ✂️
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                              {isNewSkinTheme
                                ? "💎 مركز كير إن كيف VIP"
                                : isWomenTheme
                                ? "🌸 حمام وسبا الباشا"
                                : "💈 صالون دقن الباشا (رجالي)"}
                            </span>
                          </div>
                          {admitSelectedServices.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setAdmitSelectedServices([])}
                              className="text-xs text-rose-400 hover:text-rose-300 underline font-bold cursor-pointer"
                            >
                              إلغاء تحديد ({admitSelectedServices.length}) ✕
                            </button>
                          )}
                        </div>

                        {/* Search Bar */}
                        <div className="relative">
                          <input
                            type="text"
                            value={admitServiceSearch}
                            onChange={(e) => setAdmitServiceSearch(e.target.value)}
                            placeholder={
                              isNewSkinTheme
                                ? "🔍 ابحث في خدمات مركز كير إن كيف (ليزر، ديرما، باديكير سبا، مايكرو)..."
                                : isWomenTheme
                                ? "🔍 ابحث في خدمات حمام الباشا (حمام مغربي، دلكة، سيشوار، أظافر، مساج)..."
                                : "🔍 ابحث في خدمات دقن الباشا (حلاقة شعر، لحية، تنظيف بشرة، معالجات، بكجات)..."
                            }
                            className="w-full py-2.5 px-3.5 rounded-xl bg-black/60 border border-white/10 text-white text-xs font-bold focus:border-amber-400 outline-none placeholder:text-slate-500"
                          />
                          {admitServiceSearch && (
                            <button
                              type="button"
                              onClick={() => setAdmitServiceSearch("")}
                              className="absolute left-2.5 top-2.5 text-slate-400 hover:text-white text-xs font-bold"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* Arabic Categories Wrap */}
                        <div className="flex flex-wrap items-center gap-1.5 max-h-24 overflow-y-auto pr-1">
                          {rawCats.map((cat) => {
                            const label =
                              cat === "FAVORITES"
                                ? `⭐ المفضلة (${branchServices.filter((s) => s.isFavorite).length})`
                                : ARABIC_CATS[cat] || cat;
                            const isSelected = admitServiceCategory === cat;
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => setAdmitServiceCategory(cat)}
                                className={`py-1.5 px-3 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                                  isSelected
                                    ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/30 ring-1 ring-amber-300 scale-105"
                                    : "bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5"
                                }`}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>

                        {/* Interactive Service Cards Grid (Fixed min-height & auto-rows-max prevents any vertical overlap!) */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[50vh] overflow-y-auto pr-1.5 content-start auto-rows-max custom-scrollbar">
                          {filteredServices.length === 0 ? (
                            <div className="col-span-full py-12 text-center text-slate-500 text-xs font-bold">
                              لا توجد خدمات مطابقة لبحثك في هذا القسم 🔎
                            </div>
                          ) : (
                            filteredServices.map((svc) => {
                              const isSelected = admitSelectedServices.some((s) => s.id === svc.id);
                              const style = CATEGORY_STYLES[svc.category] || defaultStyle;

                              return (
                                <button
                                  key={svc.id}
                                  type="button"
                                  onClick={() => {
                                    if (isSelected) {
                                      setAdmitSelectedServices(admitSelectedServices.filter((s) => s.id !== svc.id));
                                    } else {
                                      setAdmitSelectedServices([
                                        ...admitSelectedServices,
                                        {
                                          id: svc.id,
                                          nameAr: svc.nameAr,
                                          price: svc.price,
                                          durationMinutes: svc.durationMinutes || 30,
                                          category: svc.category,
                                          addedBy: "CASHIER",
                                        },
                                      ]);
                                    }
                                  }}
                                  className={`relative group rounded-2xl p-2.5 sm:p-3 text-right border-2 transition-colors duration-150 flex flex-col justify-between cursor-pointer select-none overflow-hidden min-h-[118px] h-[122px] w-full ${
                                    isSelected
                                      ? `${style.activeBorder} ${style.activeBg}`
                                      : `bg-gradient-to-br ${style.bg} ${style.border} hover:border-amber-400/60`
                                  }`}
                                >
                                  {/* Top Row: Category Icon Badge, Favorite Star & Selection Checkmark */}
                                  <div className="flex items-center justify-between w-full shrink-0">
                                    <span className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${style.badgeBg}`}>
                                      {style.icon}
                                    </span>
                                    <div className="flex items-center gap-1">
                                      <span
                                        role="button"
                                        tabIndex={0}
                                        onClick={async (e) => {
                                          e.stopPropagation();
                                          const nextFav = !svc.isFavorite;
                                          setServicesCatalog((prev) =>
                                            prev.map((x) => (x.id === svc.id ? { ...x, isFavorite: nextFav } : x))
                                          );
                                          try {
                                            await fetch("/api/services", {
                                              method: "PATCH",
                                              headers: { "Content-Type": "application/json" },
                                              body: JSON.stringify({ id: svc.id, isFavorite: nextFav }),
                                            });
                                          } catch {}
                                        }}
                                        className={`p-1 rounded-md ${
                                          svc.isFavorite ? "text-amber-400" : "text-slate-600 hover:text-amber-300"
                                        }`}
                                        title={svc.isFavorite ? "إزالة من المفضلة" : "تثبيت في المفضلة"}
                                      >
                                        <Star className="w-3.5 h-3.5" fill={svc.isFavorite ? "currentColor" : "none"} />
                                      </span>
                                      <div
                                        className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center text-xs font-black transition ${
                                          isSelected
                                            ? "bg-amber-400 border-amber-300 text-slate-950 shadow-md"
                                            : "border-white/20 bg-black/60 text-transparent"
                                        }`}
                                      >
                                        ✓
                                      </div>
                                    </div>
                                  </div>

                                  {/* Center: Service Name */}
                                  <div className="my-auto py-1">
                                    <h5
                                      className={`font-black text-xs sm:text-[13px] leading-snug line-clamp-2 ${
                                        isSelected ? "text-white" : style.text
                                      }`}
                                      title={svc.nameAr}
                                    >
                                      {svc.nameAr}
                                    </h5>
                                  </div>

                                  {/* Bottom Row: Duration & Price */}
                                  <div className="flex items-center justify-between pt-1 border-t border-white/10 w-full text-[10px] shrink-0">
                                    <span className="text-slate-400 font-medium">⏱️ {svc.durationMinutes || 30} د</span>
                                    <span className="font-mono font-black text-xs sm:text-sm text-amber-300">
                                      {svc.price} <span className="text-[10px]">ج</span>
                                    </span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>

                        {/* Selected Services Counter & Real-Time Total Bar */}
                        {admitSelectedServices.length > 0 && (
                          <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between text-xs shrink-0 shadow-lg">
                            <div className="flex items-center gap-2 overflow-hidden">
                              <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center font-black text-xs shrink-0 shadow">
                                {admitSelectedServices.length}
                              </span>
                              <span className="text-amber-200 font-bold truncate">
                                {admitSelectedServices.map((s) => s.nameAr).join(" • ")}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0 mr-2">
                              <span className="text-[11px] text-slate-400 font-bold">الإجمالي المبدئي:</span>
                              <span className="font-mono font-black text-amber-300 text-sm sm:text-base">
                                {admitSelectedServices.reduce((sum, s) => sum + (Number(s.price) || 0), 0)} ج.م
                              </span>
                            </div>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SEAT WAITING CLIENT PICKER MODAL (اختيار الكرسي للإجلاس)
         ───────────────────────────────────────────────────────────── */}
      {showSeatPickerModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-6 sm:py-10 px-3 font-sans no-print"
          dir="rtl"
        >
          <div className="relative w-full max-w-md my-auto bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Scissors className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-sm font-black text-white">إجلاس العميل ({showSeatPickerModal.customerName}) 💺</h3>
                  <p className="text-[11px] text-slate-400">اختر الكرسي والكابتن المتاح لبدء الحلاقة فوراً</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSeatPickerModal(null)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-2 flex-1">
              <span className="text-xs text-slate-300 font-bold block mb-1">
                {isWomenTheme ? "خبيرات السبا المتاحات الآن:" : "الكباتن المتاحين في الصالون الآن:"}
              </span>
              {filteredSpecialists.map((sp) => {
                const isAvailable = sp.status === "AVAILABLE";
                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handleSeatWaitingTicket(showSeatPickerModal, sp.id)}
                    className={`w-full p-3 rounded-2xl border text-right transition flex items-center justify-between ${
                      isAvailable
                        ? "bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/40 cursor-pointer"
                        : "bg-white/5 hover:bg-white/10 border-white/5 opacity-60 cursor-pointer"
                    }`}
                  >
                    <div>
                      <h4 className="font-black text-xs text-white">{sp.name}</h4>
                      <p className="text-[10px] text-slate-400">كرسي #{sp.chairNumber} • {sp.title || "حلاق ومصفف VIP"}</p>
                    </div>
                    <span
                      className={`py-1 px-2.5 rounded-xl text-[10px] font-black ${
                        isAvailable ? "bg-emerald-500 text-slate-950 font-black shadow-md" : "bg-white/10 text-amber-300"
                      }`}
                    >
                      {isAvailable ? "إجلاس على هذا الكرسي 💺" : "مشغول حالياً (تجاوز وإجلاس)"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          3. PROFESSIONAL RECEIPT PRINT TEMPLATES & PREVIEW MODAL
         ───────────────────────────────────────────────────────────── */}
      {lastPrintedTicket && (() => {
        const meta = getReceiptMeta(lastPrintedTicket);
        return (
        <>
          {/* Printable Thermal 80mm element (Used if native window.print() is invoked) */}
          <div id="thermal-receipt" className="hidden print:block text-black font-sans" dir="rtl">
            <div className="text-center space-y-1 border-b-2 border-black pb-2 mb-2">
              <img
                src={meta.thermalLogoPath}
                alt={meta.brandName}
                className="w-28 max-h-16 object-contain bg-white mx-auto mb-1"
              />
              <h2 className="text-base font-black tracking-wider">
                {meta.brandName}
              </h2>
              <p className="text-[10px] font-mono font-bold tracking-tight text-gray-700">
                {meta.brandSub}
              </p>
              <p className="text-[10px] font-bold">
                {meta.cleanBranchName}
              </p>
              <p className="text-[9px] text-gray-600">
                {meta.branchAddress}
              </p>
              <p className="text-[9.5px] font-bold">
                للاتصال والشكاوى: {meta.contactPhones}
              </p>
            </div>

            <div className="text-[11px] space-y-1.5 border-b border-black pb-2 mb-2 font-medium">
              <div className="flex justify-between items-center font-bold">
                <span>إيصال رقم:</span>
                <span className="font-mono text-sm tracking-wide">#{lastPrintedTicket.ticketNumber}</span>
              </div>
              <div className="flex justify-between items-center text-[10px]">
                <span>التاريخ والوقت:</span>
                <span className="font-mono font-bold">
                  {new Date().toLocaleDateString("ar-EG")} • {new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span>العميل:</span>
                <strong className="text-xs">{lastPrintedTicket.customerName || "عميل الباشا VIP"}</strong>
              </div>
              {lastPrintedTicket.customerPhone && (
                <div className="flex justify-between items-center text-[10px]">
                  <span>رقم الهاتف:</span>
                  <span className="font-mono">{lastPrintedTicket.customerPhone}</span>
                </div>
              )}
              {lastPrintedTicket.specialist?.name && (
                <div className="flex justify-between items-center">
                  <span>المتخصص والكرسي:</span>
                  <strong>
                    {lastPrintedTicket.specialist.name} (كرسي #{lastPrintedTicket.chairNumber || 1})
                  </strong>
                </div>
              )}
              <div className="flex justify-between items-center text-[10px]">
                <span>الكاشير المسؤول:</span>
                <span>{lastPrintedTicket.cashierName || currentUser?.name || "كاشير الباشا"}</span>
              </div>
              <div className="flex justify-between items-center font-bold">
                <span>طريقة الدفع:</span>
                <span>
                  {lastPrintedTicket.paymentMethod === "CASH"
                    ? "نقداً (كاش) 💵"
                    : lastPrintedTicket.paymentMethod === "CARD"
                    ? "بطاقة بنكية (فيزا) 💳"
                    : lastPrintedTicket.paymentMethod === "INSTAPAY"
                    ? "انستاباي InstaPay ⚡"
                    : "محفظة إلكترونية 📱"}
                </span>
              </div>
            </div>

            {/* Table of Services & Retail */}
            <div className="text-[11px] space-y-1 border-b border-black pb-2 mb-2">
              <table className="w-full text-right border-collapse text-[10.5px]">
                <thead>
                  <tr className="border-b border-black text-[10px]">
                    <th className="py-1 text-right">الخدمة / الصنف</th>
                    <th className="py-1 text-center">الكمية</th>
                    <th className="py-1 text-center">السعر</th>
                    <th className="py-1 text-left">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {(() => {
                    let s: any[] = [];
                    try {
                      s = typeof lastPrintedTicket.services === "string" ? JSON.parse(lastPrintedTicket.services) : lastPrintedTicket.services || [];
                    } catch {}
                    return s.map((it: any, idx: number) => (
                      <tr key={`svc-${idx}`}>
                        <td className="py-1 text-right font-bold">{it.nameAr}</td>
                        <td className="py-1 text-center">1</td>
                        <td className="py-1 text-center font-mono">{it.price}</td>
                        <td className="py-1 text-left font-mono font-bold">{it.price} ج</td>
                      </tr>
                    ));
                  })()}

                  {(() => {
                    let r: any[] = [];
                    try {
                      r = typeof lastPrintedTicket.retailItems === "string" ? JSON.parse(lastPrintedTicket.retailItems) : lastPrintedTicket.retailItems || [];
                    } catch {}
                    return r.map((it: any, idx: number) => (
                      <tr key={`ret-${idx}`}>
                        <td className="py-1 text-right font-bold">{it.nameAr}</td>
                        <td className="py-1 text-center font-mono">{it.qty}</td>
                        <td className="py-1 text-center font-mono">{it.price}</td>
                        <td className="py-1 text-left font-mono font-bold">{it.total} ج</td>
                      </tr>
                    ));
                  })()}
                </tbody>
              </table>
            </div>

            {/* Calculations Breakdown */}
            <div className="text-[11px] space-y-1 border-b border-black pb-2 mb-2 font-medium">
              {lastPrintedTicket.servicesTotal > 0 && lastPrintedTicket.retailTotal > 0 && (
                <>
                  <div className="flex justify-between">
                    <span>إجمالي الخدمات:</span>
                    <span className="font-mono font-bold">{lastPrintedTicket.servicesTotal} ج</span>
                  </div>
                  <div className="flex justify-between">
                    <span>إجمالي المنتجات:</span>
                    <span className="font-mono font-bold">{lastPrintedTicket.retailTotal} ج</span>
                  </div>
                </>
              )}
              {lastPrintedTicket.discount > 0 && (
                <div className="flex justify-between text-red-700 font-bold">
                  <span>الخصم الممنوح:</span>
                  <span className="font-mono">-{lastPrintedTicket.discount} ج</span>
                </div>
              )}
              {lastPrintedTicket.tipAmount > 0 && (
                <div className="flex justify-between">
                  <span>الإكرامية / الخدمة:</span>
                  <span className="font-mono font-bold">+{lastPrintedTicket.tipAmount} ج</span>
                </div>
              )}
            </div>

            {/* Final Total Box */}
            <div className="border-2 border-black p-2 my-2 flex justify-between items-center text-sm font-black bg-gray-50">
              <span>المبلغ الإجمالي المدفوع:</span>
              <span className="font-mono text-base">{lastPrintedTicket.finalAmount} ج.م</span>
            </div>

            {/* Barcode & QR Code */}
            <div className="my-2 text-center space-y-1">
              <div
                className="flex justify-center"
                dangerouslySetInnerHTML={{
                  __html: generateCode128Svg(lastPrintedTicket.ticketNumber || "CHK-IN-0000", {
                    height: 36,
                    moduleWidth: 1.5,
                    includeText: true,
                    fontSize: 10,
                  }),
                }}
              />
              {receiptQrDataUrl && (
                <div className="flex flex-col items-center justify-center pt-1">
                  <img src={receiptQrDataUrl} alt="QR Code" className="w-20 h-20" />
                  <span className="text-[8px] text-gray-500">امسح الكود للتحقق الذكي وحجز موعدك أونلاين</span>
                </div>
              )}
            </div>

            {/* Receipt Footer */}
            <div className="text-center text-[10px] space-y-1 pt-1.5 border-t border-black">
              <p className="font-bold">{meta.footerNote}</p>
            </div>
          </div>

          {/* ─────────────────────────────────────────────────────────
              RECEIPT MODAL (Live Interactive Preview & Print Dispatcher)
             ───────────────────────────────────────────────────────── */}
          {showReceiptModal && (
            <div
              className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-6 sm:py-10 px-3 font-sans no-print"
              dir="rtl"
            >
              <div className="relative w-full max-w-xl my-auto bg-[#12121a] border border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
                {/* Modal Header */}
                <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="p-2 rounded-2xl bg-amber-500/20 text-amber-400">
                      <Printer className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-white flex items-center gap-2">
                        معاينة وطباعة الفاتورة الملكية
                        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          #{lastPrintedTicket.ticketNumber}
                        </span>
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        العميل: <strong className="text-white">{lastPrintedTicket.customerName}</strong> • المبلغ:{" "}
                        <strong className="text-amber-400 font-mono">{lastPrintedTicket.finalAmount} ج.م</strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setShowReceiptModal(false);
                      fetchDynamicPosData(true);
                    }}
                    className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* View Mode Switcher Tabs */}
                <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReceiptPrintMode("THERMAL_80MM")}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                      receiptPrintMode === "THERMAL_80MM"
                        ? "bg-amber-500 text-slate-950 shadow-md"
                        : "text-slate-400 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <Receipt className="w-4 h-4" />
                    <span>إيصال كاشير حراري (80mm Xprinter)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setReceiptPrintMode("A4_INVOICE")}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-black transition flex items-center justify-center gap-2 cursor-pointer ${
                      receiptPrintMode === "A4_INVOICE"
                        ? "bg-amber-500 text-slate-950 shadow-md"
                        : "text-slate-400 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>فاتورة ضريبية رسمية (A4)</span>
                  </button>
                </div>

                {/* Interactive Real Paper Preview Window */}
                <div className="overflow-y-auto pr-1 flex-1 max-h-[54vh] rounded-2xl bg-slate-900/80 p-3 sm:p-4 border border-white/10 flex items-start justify-center">
                  {receiptPrintMode === "THERMAL_80MM" ? (
                    /* Thermal 80mm Preview Card */
                    <div className="w-[300px] h-fit shrink-0 bg-white text-black p-4 rounded-xl shadow-2xl font-sans text-xs space-y-2 border border-slate-300">
                      <div className="text-center space-y-1 border-b border-black pb-2">
                        <img
                          src={meta.thermalLogoPath}
                          alt={meta.brandName}
                          className="w-28 max-h-16 object-contain bg-white mx-auto mb-1"
                        />
                        <h4 className="font-black text-sm">{meta.brandName}</h4>
                        <p className="text-[10px] font-bold text-gray-700">
                          {meta.cleanBranchName}
                        </p>
                        <p className="text-[9px] text-gray-500 font-semibold">
                          للاتصال والشكاوى: {meta.contactPhones}
                        </p>
                      </div>

                      <div className="text-[10px] space-y-1 border-b border-dashed border-gray-400 pb-2">
                        <div className="flex justify-between font-bold">
                          <span>إيصال رقم:</span>
                          <span className="font-mono">#{lastPrintedTicket.ticketNumber}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>العميل:</span>
                          <strong>{lastPrintedTicket.customerName}</strong>
                        </div>
                        {lastPrintedTicket.specialist?.name && (
                          <div className="flex justify-between">
                            <span>المتخصص:</span>
                            <span>{lastPrintedTicket.specialist.name} (كرسي #{lastPrintedTicket.chairNumber || 1})</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>طريقة الدفع:</span>
                          <span className="font-bold">
                            {lastPrintedTicket.paymentMethod === "CASH"
                              ? "نقداً (كاش)"
                              : lastPrintedTicket.paymentMethod === "CARD"
                              ? "فيزا (بطاقة بنكية)"
                              : "انستاباي / محفظة"}
                          </span>
                        </div>
                      </div>

                      {/* Items */}
                      <div className="text-[10px] space-y-1 border-b border-dashed border-gray-400 pb-2">
                        {(() => {
                          let s: any[] = [];
                          try {
                            s = typeof lastPrintedTicket.services === "string" ? JSON.parse(lastPrintedTicket.services) : lastPrintedTicket.services || [];
                          } catch {}
                          return s.map((it: any, i: number) => (
                            <div key={`prev-svc-${i}`} className="flex justify-between">
                              <span className="font-semibold">{it.nameAr}</span>
                              <span className="font-mono font-bold">{it.price} ج</span>
                            </div>
                          ));
                        })()}
                        {(() => {
                          let r: any[] = [];
                          try {
                            r = typeof lastPrintedTicket.retailItems === "string" ? JSON.parse(lastPrintedTicket.retailItems) : lastPrintedTicket.retailItems || [];
                          } catch {}
                          return r.map((it: any, i: number) => (
                            <div key={`prev-ret-${i}`} className="flex justify-between">
                              <span className="font-semibold">{it.nameAr} (×{it.qty})</span>
                              <span className="font-mono font-bold">{it.total} ج</span>
                            </div>
                          ));
                        })()}
                      </div>

                      {/* Final Total */}
                      <div className="bg-gray-100 p-2 rounded border border-gray-300 flex justify-between items-center font-black text-xs">
                        <span>المبلغ المدفوع:</span>
                        <span className="font-mono text-sm text-emerald-800">{lastPrintedTicket.finalAmount} ج.م</span>
                      </div>

                      {/* Barcode & QR code preview */}
                      <div className="text-center pt-1">
                        <div
                          className="flex justify-center"
                          dangerouslySetInnerHTML={{
                            __html: generateCode128Svg(lastPrintedTicket.ticketNumber || "CHK-IN-0000", {
                              height: 32,
                              moduleWidth: 1.3,
                              includeText: true,
                              fontSize: 9,
                            }),
                          }}
                        />
                        {receiptQrDataUrl && (
                          <div className="flex justify-center pt-2">
                            <img src={receiptQrDataUrl} alt="QR" className="w-16 h-16" />
                          </div>
                        )}
                      </div>

                      <div className="text-center text-[9px] font-bold text-gray-700 pt-1 border-t border-gray-200">
                        {meta.footerNote}
                      </div>
                    </div>
                  ) : (
                    /* A4 Invoice Preview Card */
                    <div className="w-full max-w-[420px] bg-white text-black p-5 rounded-xl shadow-2xl font-sans text-[11px] space-y-3 border-2 border-amber-600/30">
                      <div className="flex justify-between items-center border-b-2 border-amber-600/40 pb-3">
                        <div>
                          <h4 className="font-black text-sm text-slate-900">{meta.brandName}</h4>
                          <p className="text-[10px] text-amber-700 font-bold">فاتورة ضريبية رسمية (TAX INVOICE)</p>
                          <p className="text-[9px] text-gray-500">{meta.cleanBranchName}</p>
                        </div>
                        <img
                          src={meta.logoPath}
                          alt={meta.brandName}
                          className="w-11 h-11 rounded-full object-cover border border-amber-600"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-2 bg-gray-50 rounded border border-gray-200 text-[10px]">
                        <div>
                          <span className="text-gray-500 block">رقم الفاتورة:</span>
                          <span className="font-mono font-bold">#{lastPrintedTicket.ticketNumber}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">التاريخ:</span>
                          <span className="font-mono font-bold">{new Date().toLocaleDateString("ar-EG")}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">اسم العميل:</span>
                          <span className="font-bold">{lastPrintedTicket.customerName}</span>
                        </div>
                        <div>
                          <span className="text-gray-500 block">الكاشير:</span>
                          <span>{lastPrintedTicket.cashierName || currentUser?.name || "المايسترو"}</span>
                        </div>
                      </div>

                      {/* Items table */}
                      <table className="w-full text-right border-collapse text-[10px]">
                        <thead>
                          <tr className="bg-slate-900 text-white">
                            <th className="p-1.5 text-right">البيان</th>
                            <th className="p-1.5 text-center">الكمية</th>
                            <th className="p-1.5 text-center">السعر</th>
                            <th className="p-1.5 text-left">الإجمالي</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {(() => {
                            let s: any[] = [];
                            try {
                              s = typeof lastPrintedTicket.services === "string" ? JSON.parse(lastPrintedTicket.services) : lastPrintedTicket.services || [];
                            } catch {}
                            return s.map((it: any, i: number) => (
                              <tr key={`a4-svc-${i}`}>
                                <td className="p-1.5 font-bold">{it.nameAr}</td>
                                <td className="p-1.5 text-center">1</td>
                                <td className="p-1.5 text-center font-mono">{it.price}</td>
                                <td className="p-1.5 text-left font-mono font-bold">{it.price} ج</td>
                              </tr>
                            ));
                          })()}
                        </tbody>
                      </table>

                      {/* Total */}
                      <div className="border-t-2 border-black pt-2 flex justify-between items-center font-black">
                        <span>إجمالي الفاتورة المدفوع:</span>
                        <span className="text-sm font-mono text-emerald-800">{lastPrintedTicket.finalAmount} ج.م</span>
                      </div>

                      {/* QR and Stamps */}
                      <div className="flex justify-between items-center pt-2 border-t border-gray-200 text-[9px] text-gray-500">
                        {receiptQrDataUrl && <img src={receiptQrDataUrl} alt="QR" className="w-14 h-14" />}
                        <div className="text-center border border-dashed border-gray-400 p-2 rounded">
                          <div>ختم الإدارة والاعتماد</div>
                          <div className="font-bold text-amber-800 pt-0.5">{meta.brandName}</div>
                        </div>
                      </div>
                      <div className="text-center text-[9px] font-bold text-gray-700 pt-1 border-t border-gray-200">
                        {meta.footerNote}
                      </div>
                    </div>
                  )}
                </div>

                {/* Dispatch & Print Buttons */}
                <div className="pt-2 border-t border-white/10 space-y-2 shrink-0">
                  {(() => {
                    const isHammamModalFlow = Boolean(
                      isWomenTheme || (lastPrintedTicket.branch?.name || meta.cleanBranchName || "").includes("حمام")
                    );
                    if (!isHammamModalFlow) return null;
                    let tServices: any[] = [];
                    try {
                      tServices =
                        typeof lastPrintedTicket.services === "string"
                          ? JSON.parse(lastPrintedTicket.services)
                          : lastPrintedTicket.services || [];
                    } catch {}
                    const curOrder =
                      hammamPrintOrderMap[lastPrintedTicket.id] ||
                      extractHammamDeptOrder(lastPrintedTicket.notes, tServices, servicesCatalog);
                    const groups = getOrderedHammamDepartments(
                      lastPrintedTicket,
                      tServices,
                      servicesCatalog,
                      curOrder
                    );
                    if (groups.length === 0) return null;
                    return (
                      <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2 text-[11px]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-black text-rose-200">
                            🧖‍♀️ بونات تشغيل الأقسام بدون أسعار ({groups.length}):{" "}
                            {groups.map((g, i) => `${i + 1}. ${g.titleAr}`).join(" ➔ ")}
                          </span>
                          {groups.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const flipped: HammamDeptOrder =
                                  curOrder === "HAMMAM_FIRST" ? "BEAUTY_FIRST" : "HAMMAM_FIRST";
                                setHammamPrintOrderMap((prev) => ({
                                  ...prev,
                                  [lastPrintedTicket.id]: flipped,
                                }));
                              }}
                              className="px-2.5 py-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black cursor-pointer"
                            >
                              تبديل المسار (1 ↔ 2)
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {groups.map((grp) => (
                            <button
                              key={`slip-${grp.dept}`}
                              type="button"
                              onClick={() =>
                                executePrintThermal(lastPrintedTicket, false, {
                                  deptOrderOverride: curOrder,
                                  onlyDept: grp.dept,
                                })
                              }
                              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold cursor-pointer border border-white/15"
                            >
                              🖨️ بون {grp.titleAr} فقط (المرحلة {grp.stepNumber})
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => executePrintThermal(lastPrintedTicket)}
                        className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>
                          {isWomenTheme
                            ? "طباعة إيصال الكاشير + بونات الأقسام (80mm)"
                            : "طباعة إيصال كاشير (80mm Xprinter)"}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => executePrintA4Invoice(lastPrintedTicket)}
                        className="py-2.5 px-3.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition flex items-center gap-2 border border-white/10 cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-amber-400" />
                        <span>طباعة فاتورة A4 رسمية</span>
                      </button>

                      {lastPrintedTicket.customerPhone && (
                        <button
                          type="button"
                          onClick={() => handleSendReceiptWhatsApp(lastPrintedTicket)}
                          className="py-2.5 px-3.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 font-bold text-xs transition flex items-center gap-1.5 border border-emerald-500/30 cursor-pointer"
                          title="إرسال إيصال الدفع عبر واتساب للعميل"
                        >
                          <Share2 className="w-4 h-4" />
                          <span>إرسال واتساب</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowReceiptModal(false)}
                      className="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition cursor-pointer"
                    >
                      إغلاق
                    </button>
                  </div>

                  {/* Direct Silent Printing Bar & Windows Default Printer Fixer */}
                  <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 space-y-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sky-200 font-bold">
                        ⚡ لإصلاح طباعة Xprinter وتثبيتها كافتراضية بدلاً من حفظ PDF:
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <a
                          href="/api/desktop-installer"
                          download="Install-DaknElBasha-DirectPrint.bat"
                          className="py-1 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black transition whitespace-nowrap"
                        >
                          أداة ضبط الطابعة والطباعة الصامتة 🖨️
                        </a>
                        <button
                          type="button"
                          onClick={() => setShowPrinterModal(true)}
                          className="py-1 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-bold transition whitespace-nowrap cursor-pointer"
                        >
                          فاحص وتعريف الطابعة ⚙️
                        </button>
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-300 leading-relaxed">
                      💡 <strong className="text-amber-300">تنبيه لو فتح معاك حفظ ملف PDF:</strong> غيّر خانة <span className="font-mono text-white">Destination</span> في شاشة الطباعة إلى <span className="text-emerald-300 font-bold">Xprinter / XP-80</span> (أو شغّل أداة الضبط أعلاه لمرة واحدة عشان تلغي Microsoft Print to PDF تلقائياً).
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
        );
      })()}
      {/* ─────────────────────────────────────────────────────────────
          4. POS CLOSE SHIFT MODAL (إقفال وتسليم الوردية)
         ───────────────────────────────────────────────────────────── */}
      {showCloseShiftModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-6 sm:py-10 px-3 font-sans no-print"
          dir="rtl"
        >
          <div className="relative w-full max-w-lg my-auto bg-[#12121a] border border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-sm font-black text-white">إقفال وردية الكاشير وتسليم النقدية</h3>
                  <p className="text-[11px] text-amber-300 font-bold">
                    وردية #{openShift?.shiftNumber || 1} • {openShift?.branch?.name || currentUser?.branchName || "الفرع الحالي"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCloseShiftModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3 flex-1">
              {/* Live Shift Drawer Breakdown */}
              <div className="p-4 rounded-2xl bg-black/60 border border-white/10 space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2 pb-2 border-b border-white/10">
                  <div>
                    <span className="text-slate-400 block text-[10px]">الكاشير المسؤول:</span>
                    <span className="text-white font-bold">{openShift?.cashierName || openShift?.openedBy || currentUser?.name}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">بدء الوردية:</span>
                    <span className="text-amber-300 font-mono text-[11px]">
                      {openShift?.openedAt
                        ? new Date(openShift.openedAt).toLocaleTimeString("ar-EG", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "الآن"}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                  <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-slate-400 block text-[10px]">إيراد الحلاقة:</span>
                    <span className="font-mono font-bold text-white">
                      {shiftStats?.servicesTotal || 0} ج
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-slate-400 block text-[10px]">إيراد المنتجات:</span>
                    <span className="font-mono font-bold text-white">
                      {shiftStats?.retailTotal || 0} ج
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-slate-400 block text-[10px]">سلف المختصين:</span>
                    <span className="font-mono font-bold text-rose-300">
                      -{shiftStats?.advancesPayouts || 0} ج
                    </span>
                  </div>
                  <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-slate-400 block text-[10px]">المصروفات:</span>
                    <span className="font-mono font-bold text-rose-300">
                      -{shiftStats?.expensesTotal || 0} ج
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
                  <span className="text-slate-400 font-bold">المقبوضات:</span>
                  <span className="font-mono text-slate-300">
                    كاش: <strong className="text-amber-300">{shiftStats?.cashCollected || 0} ج</strong> • 
                    إلكتروني:{" "}
                    <strong className="text-sky-300">
                      {(shiftStats?.visaCollected || 0) +
                        (shiftStats?.instapayCollected || 0) +
                        (shiftStats?.vodafoneCollected || 0)}{" "}
                      ج
                    </strong>
                  </span>
                </div>

                {/* Expected Drawer Cash */}
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-black text-amber-300 block">النقدية المحسوبة المتوقعة بالدرج:</span>
                    <span className="text-[10px] text-slate-400">كاش المقبوضات - سلف الكاش - مصروفات الكاش</span>
                  </div>
                  <span className="text-lg font-mono font-black text-amber-400">
                    {shiftStats?.expectedCash || 0} ج.م
                  </span>
                </div>

                {shiftStats?.refundedCount > 0 && (
                  <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 space-y-1 text-[11px]">
                    <div className="flex items-center justify-between font-black text-rose-300">
                      <span>↩️ شيكات مسترجعة بالوردية (مخصومة من الدرج): {shiftStats.refundedCount}</span>
                      <span className="font-mono">-{shiftStats.refundedTotal || 0} ج.م</span>
                    </div>
                    <div className="text-[10px] text-slate-300">
                      {(shiftStats.refundedTickets || [])
                        .map((r: any) => `#${r.ticketNumber} (${r.finalAmount} ج • ${r.refundedBy})`)
                        .join(" | ")}
                    </div>
                  </div>
                )}

                {/* Shift Discounts Audit Report (For End-of-Day Handover) */}
                {(shiftStats?.discountsTotal > 0 || (shiftStats?.approvedDiscounts?.length || 0) > 0) && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between font-black text-rose-300">
                      <span>🏷️ تقرير الخصومات المعتمدة بالوردية ({shiftStats?.approvedDiscounts?.length || 0}):</span>
                      <span className="font-mono">-{shiftStats?.discountsTotal || 0} ج.م</span>
                    </div>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {(shiftStats?.approvedDiscounts || []).map((d: any) => (
                        <div key={d.id} className="flex items-center justify-between text-[10px] bg-black/40 p-1.5 rounded-lg">
                          <div>
                            <strong className="text-white">#{d.ticketNumber}</strong> • {d.customerName}
                            <span className="block text-slate-400">
                              كود: {d.discountCodeUsed} • موافقة: <strong className="text-emerald-300">{d.discountApprovedBy}</strong>
                            </span>
                          </div>
                          <span className="font-mono font-bold text-rose-300">
                            {d.discountPercent ? `${d.discountPercent}% ` : ""}(-{d.discount} ج)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={handleExecuteCloseShift} className="space-y-3 text-xs">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    النقدية الفعلية بعد الجرد بالدرج (ج.م) *:
                  </label>
                  <input
                    type="number"
                    required
                    value={shiftForm.actualCash}
                    onChange={(e) => setShiftForm({ ...shiftForm, actualCash: Number(e.target.value) })}
                    className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold text-base focus:border-amber-400"
                  />
                </div>

                {/* Live difference indicator */}
                {(() => {
                  const diff = Number(shiftForm.actualCash) - Number(shiftStats?.expectedCash || 0);
                  return (
                    <div
                      className={`p-2.5 rounded-xl border flex items-center justify-between text-xs font-bold ${
                        diff === 0
                          ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-300"
                          : diff < 0
                          ? "bg-rose-500/15 border-rose-500/30 text-rose-300"
                          : "bg-sky-500/15 border-sky-500/30 text-sky-300"
                      }`}
                    >
                      <span>حالة مطابقة الدرج:</span>
                      <span className="font-mono font-black">
                        {diff === 0
                          ? "النقدية متطابقة تماماً مع الحسابات ✅ (0 ج.م)"
                          : diff < 0
                          ? `يوجد عجز نقدي بالدرج: ${diff} ج.م 🔴`
                          : `يوجد فائض نقدي بالدرج: +${diff} ج.م 🟢`}
                      </span>
                    </div>
                  );
                })()}

                <div>
                  <label className="text-slate-300 font-bold block mb-1">تم تسليم النقدية إلى *:</label>
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      required
                      value={shiftForm.handedTo}
                      onChange={(e) => setShiftForm({ ...shiftForm, handedTo: e.target.value })}
                      placeholder="مثال: أ/ حمزة عباس (المايسترو - المالك) 👑"
                      className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        "أ/ حمزة عباس (المايسترو - المالك) 👑",
                        "مدير الفرع المناوب 👔",
                        "الخزنة الرئيسية للصالون 🏦",
                      ].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setShiftForm({ ...shiftForm, handedTo: opt })}
                          className="py-0.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] border border-white/5 cursor-pointer"
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">ملاحظات الإقفال (اختياري):</label>
                  <input
                    type="text"
                    value={shiftForm.notes}
                    onChange={(e) => setShiftForm({ ...shiftForm, notes: e.target.value })}
                    placeholder="أي ملاحظات حول التوريد أو الوردية"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={closingShift}
                  className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Lock className="w-4 h-4" />
                  <span>{closingShift ? "جاري الإقفال..." : "إقفال الوردية وطباعة إيصال التسليم 🔒🖨️"}</span>
                </button>

                {/* Z-Report & Audit Print Shortcuts */}
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <div className="text-[11px] font-bold text-slate-400">خيارات المعاينة والطباعة والأرشفة للوردية:</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => executePrintShiftZReport(openShift, shiftStats)}
                      className="py-2.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-4 h-4 shrink-0" />
                      <span>Z-Report رول</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowShiftReportPreviewModal(true)}
                      className="py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-4 h-4 shrink-0" />
                      <span>معاينة والأرشيف</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => executePrintShiftA4Report(openShift, shiftStats)}
                      className="py-2.5 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4 shrink-0" />
                      <span>طباعة تفصيلي A4</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SUPERVISOR CANCELLATION REQUEST MODAL (طلب إلغاء من المشرف العام)
         ───────────────────────────────────────────────────────────── */}
      {showCancelRequestModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans no-print"
          dir="rtl"
        >
          <div className="relative w-full max-w-md bg-[#12121a] border border-rose-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 flex items-center justify-center text-lg">
                  ⚠️
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">طلب إلغاء فاتورة من المشرف العام</h3>
                  <p className="text-[11px] text-slate-400">
                    تذكرة #{showCancelRequestModal.ticketNumber} • {showCancelRequestModal.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCancelRequestModal(null)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-[11px] leading-relaxed">
                وفقاً لتعليمات إدارة صالونات وسبا الباشا: لا يمتلك الكاشير صلاحية الحذف المباشر للفواتير. يتم رفع الطلب فوراً إلى المشرف العام <strong>(أحمد عبد الرحيم)</strong> أو مدير الفرع للمراجعة والاعتماد.
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">سبب طلب الإلغاء أو التعديل *:</label>
                <textarea
                  required
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="مثال: الزبون اعتذر لظرف طارئ قبل بدء الخدمة، أو تم تسجيل الكرسي بالخطأ..."
                  className="w-full p-2.5 rounded-xl bg-black/60 border border-white/10 text-white font-sans text-xs focus:outline-none focus:border-rose-400"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSubmitCancelRequest}
                  disabled={submittingCancelRequest || !cancelReason.trim()}
                  className="flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs transition shadow-lg shadow-rose-600/20 disabled:opacity-50 cursor-pointer"
                >
                  {submittingCancelRequest ? "جاري الإرسال للمشرف..." : "إرسال طلب الإلغاء للاعتماد 📤"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCancelRequestModal(null)}
                  className="py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  تراجع
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          5. QUICK CASH ADVANCE MODAL (سلفة كاش لمختص من الدرج)
         ───────────────────────────────────────────────────────────── */}
      {showAdvanceModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-6 sm:py-10 px-3 font-sans no-print"
          dir="rtl"
        >
          <div className="relative w-full max-w-sm my-auto bg-[#12121a] border border-sky-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 text-sky-400" />
                <h3 className="text-sm font-black text-white">صرف سلفة كاش لمختص من الدرج</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAdvanceModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordAdvance} className="overflow-y-auto pr-1 space-y-3 flex-1 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">المتخصص المستلم للسلفة:</label>
                <select
                  required
                  value={advanceSpecId}
                  onChange={(e) => setAdvanceSpecId(e.target.value)}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                >
                  <option value="">{isWomenTheme ? "-- اختاري خبيرة السبا --" : "-- اختر المتخصص --"}</option>
                  {filteredSpecialists.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.name} • كرسي #{sp.chairNumber} ({sp.branch?.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">المبلغ المصروف (ج.م):</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(Number(e.target.value))}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold text-sm"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">البيان أو الملاحظات:</label>
                <input
                  type="text"
                  value={advanceNotes}
                  onChange={(e) => setAdvanceNotes(e.target.value)}
                  placeholder="سلفة نقدية من درج الكاشير"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300">
                {isOwnerOrGM
                  ? "⚡ بصلاحية الأربعة الكبار: سيتم خصم السلفة فوراً من الدرج وتسجيلها في كشف حساب المتخصص."
                  : "🔔 سيتم إرسال طلب السلفة أولاً للأربعة الكبار للموافقة أو الرفض أو تعديل المبلغ، ثم يظهر لك زر التنفيذ والخصم من الدرج."}
              </div>

              <button
                type="submit"
                disabled={savingAdvance}
                className="w-full py-3 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs transition shadow-lg shadow-sky-500/20 cursor-pointer disabled:opacity-50"
              >
                {savingAdvance
                  ? "جاري الإرسال..."
                  : isOwnerOrGM
                  ? "تأكيد صرف السلفة وتحديث الدرج 💸"
                  : "🔔 إرسال طلب السلفة للأربعة الكبار"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. QUICK TREASURY / SAFE SUMMARY MODAL (ملخص اليومية والخزنة)
         ───────────────────────────────────────────────────────────── */}
      {showTreasuryModal && treasurySummary && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-6 sm:py-10 px-3 font-sans no-print"
          dir="rtl"
        >
          <div className="relative w-full max-w-md my-auto bg-[#12121a] border border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-black text-white">ملخص خزنة ودرج اليوم</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTreasuryModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3 flex-1 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="p-3 rounded-2xl bg-black/60 border border-white/10">
                  <span className="text-slate-400 block text-[10px]">إجمالي المبيعات اليوم:</span>
                  <span className="text-lg font-mono font-black text-white">
                    {(treasurySummary.totalSales ?? treasurySummary.totalRevenue ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
                <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30">
                  <span className="text-amber-300 font-bold block text-[10px]">صافي نقدية الدرج الآن:</span>
                  <span className="text-lg font-mono font-black text-amber-400">
                    {(treasurySummary.netDrawerCash ?? treasurySummary.netCashInDrawer ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">حلاقة وخدمات وبكجات:</span>
                  <span className="font-mono text-white font-bold">
                    {(treasurySummary.servicesTotal ?? treasurySummary.servicesRevenue ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">بيع منتجات ومستحضرات:</span>
                  <span className="font-mono text-white font-bold">
                    {(treasurySummary.retailTotal ?? treasurySummary.retailRevenue ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
                <div className="flex justify-between text-emerald-300">
                  <span>مقبوضات كاش نقدي:</span>
                  <span className="font-mono font-bold">
                    +{(treasurySummary.cashCollected ?? treasurySummary.cashRevenue ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
                <div className="flex justify-between text-sky-300">
                  <span>مقبوضات إلكتروني (فيزا/انستاباي/فودافون):</span>
                  <span className="font-mono font-bold">
                    +{(
                      treasurySummary.electronicCollected ??
                      ((treasurySummary.visaRevenue || 0) +
                        (treasurySummary.instapayRevenue || 0) +
                        (treasurySummary.vodafoneRevenue || 0))
                    ).toLocaleString()}{" "}
                    ج.م
                  </span>
                </div>
                <div className="flex justify-between text-rose-300">
                  <span>سلف نقدية منصرفة من الدرج:</span>
                  <span className="font-mono font-bold">
                    -{(treasurySummary.advancesPaid ?? treasurySummary.specialistAdvances ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
                <div className="flex justify-between text-rose-400">
                  <span>مصروفات ونثريات نقدية:</span>
                  <span className="font-mono font-bold">
                    -{(treasurySummary.expensesPaid ?? treasurySummary.generalExpenses ?? 0).toLocaleString()} ج.م
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowTreasuryModal(false)}
                className="w-full py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-black text-xs transition cursor-pointer"
              >
                إغلاق النافذة
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          7. THERMAL SHIFT HANDOVER Z-REPORT (80MM PRINT TEMPLATE)
         ───────────────────────────────────────────────────────────── */}
      {lastClosedShift && (
        <div id="shift-handover-receipt" className="hidden print:block text-black font-sans" dir="rtl">
          <div className="text-center space-y-1 border-b-2 border-black pb-2 mb-2">
            <h2 className="text-lg font-black tracking-wider">مجموعة صالونات وسبا الباشا VIP</h2>
            <p className="text-[11px] font-mono font-bold">تقرير إقفال وتسليم وردية الكاشير (Z-Report)</p>
            <p className="text-[10px]">{lastClosedShift.branch?.name || "فرع حدائق القبة"}</p>
            <p className="text-[11px] font-black font-mono">وردية رقم: #{lastClosedShift.shiftNumber}</p>
            <p className="text-[10px]">الكاشير: {lastClosedShift.cashierName || lastClosedShift.openedBy || currentUser?.name}</p>
            <p className="text-[10px] font-mono">
              تاريخ الإقفال: {new Date(lastClosedShift.closedAt || new Date()).toLocaleDateString("ar-EG")} •{" "}
              {new Date(lastClosedShift.closedAt || new Date()).toLocaleTimeString("ar-EG")}
            </p>
          </div>

          <div className="text-[11px] space-y-1.5 border-b border-black pb-2 mb-2">
            <div className="flex justify-between">
              <span>عدد الفواتير / التذاكر:</span>
              <strong>{lastClosedShift.ticketsCount} تذكرة</strong>
            </div>
            <div className="flex justify-between">
              <span>إيراد الحلاقة والخدمات:</span>
              <strong>{lastClosedShift.servicesTotal} ج.م</strong>
            </div>
            <div className="flex justify-between">
              <span>إيراد بيع المنتجات والمستحضرات:</span>
              <strong>{lastClosedShift.retailTotal} ج.م</strong>
            </div>
            <div className="flex justify-between font-bold">
              <span>إجمالي الإيرادات:</span>
              <strong>
                {(lastClosedShift.servicesTotal || 0) + (lastClosedShift.retailTotal || 0)} ج.م
              </strong>
            </div>
          </div>

          <div className="text-[11px] space-y-1 border-b border-black pb-2 mb-2">
            <p className="font-black">تفاصيل المقبوضات والدرج:</p>
            <div className="flex justify-between">
              <span>المقبوض نقداً (كاش):</span>
              <strong>{lastClosedShift.cashCollected} ج.م</strong>
            </div>
            <div className="flex justify-between">
              <span>فيزا وبطاقات بنكية:</span>
              <strong>{lastClosedShift.visaCollected} ج.م</strong>
            </div>
            <div className="flex justify-between">
              <span>انستاباي InstaPay:</span>
              <strong>{lastClosedShift.instapayCollected} ج.م</strong>
            </div>
            <div className="flex justify-between">
              <span>فودافون كاش:</span>
              <strong>{lastClosedShift.vodafoneCollected} ج.م</strong>
            </div>
            <div className="flex justify-between text-rose-700">
              <span>سلف منصرفة للمختصين:</span>
              <strong>-{lastClosedShift.advancesPayouts} ج.م</strong>
            </div>
            <div className="flex justify-between text-rose-700">
              <span>مصروفات ونثريات نقدية:</span>
              <strong>-{lastClosedShift.expensesTotal} ج.م</strong>
            </div>
          </div>

          <div className="text-[12px] space-y-1 border-b-2 border-black pb-2 mb-2 font-black">
            <div className="flex justify-between">
              <span>النقدية المتوقعة بالدرج:</span>
              <span className="font-mono">{lastClosedShift.expectedCash} ج.م</span>
            </div>
            <div className="flex justify-between">
              <span>النقدية الفعلية المسلمة:</span>
              <span className="font-mono text-base">{lastClosedShift.actualCash} ج.م</span>
            </div>
            <div className="flex justify-between">
              <span>الفارق (مطابقة / عجز / زيادة):</span>
              <span className="font-mono">
                {lastClosedShift.difference === 0
                  ? "متطابق تماماً (0 ج.م) ✅"
                  : `${lastClosedShift.difference} ج.م`}
              </span>
            </div>
          </div>

          <div className="text-[11px] space-y-2 border-b border-black pb-2 mb-2">
            <div>
              <span className="block font-bold">تم تسليم النقدية إلى:</span>
              <span className="font-black text-xs block mt-0.5">
                👑 {lastClosedShift.handedTo || "أ/ حمزة عباس (المايسترو)"}
              </span>
            </div>
            {lastClosedShift.notes && (
              <div>
                <span className="block font-bold text-[10px]">ملاحظات الإقفال:</span>
                <span className="text-[10px] block">{lastClosedShift.notes}</span>
              </div>
            )}
          </div>

          <div className="text-[10px] grid grid-cols-2 gap-4 pt-3 pb-4">
            <div className="text-center space-y-6">
              <p className="font-bold">توقيع الكاشير المسلّم</p>
              <p className="border-t border-black pt-1">.........................</p>
            </div>
            <div className="text-center space-y-6">
              <p className="font-bold">توقيع المستلم (المالك)</p>
              <p className="border-t border-black pt-1">.........................</p>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          8. LUXURY VIP FLOATING TOAST NOTIFICATION (NO WINDOWS ALERTS!)
         ───────────────────────────────────────────────────────────── */}
      {posToast && (
        <div
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] max-w-md w-[92%] sm:w-auto animate-fade-in font-sans no-print"
          dir="rtl"
        >
          <div
            className={`py-3 px-5 rounded-2xl shadow-2xl border backdrop-blur-xl flex items-center gap-3 text-xs font-black ${
              posToast.type === "success"
                ? "bg-emerald-950/90 border-emerald-500/60 text-emerald-200 shadow-emerald-950/50"
                : posToast.type === "error"
                ? "bg-rose-950/90 border-rose-500/60 text-rose-200 shadow-rose-950/50"
                : "bg-amber-950/90 border-amber-500/60 text-amber-200 shadow-amber-950/50"
            }`}
          >
            <span className="text-base">
              {posToast.type === "success" ? "✅" : posToast.type === "error" ? "⚠️" : "👑"}
            </span>
            <span className="flex-1 leading-relaxed">{posToast.message}</span>
            <button
              onClick={() => setPosToast(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 9. PRINTER MANAGEMENT & DIAGNOSTICS MODAL */}
      {showPrinterModal && (
        <PrinterDiagnosticsTool
          isModal={true}
          onClose={() => setShowPrinterModal(false)}
          defaultBranch={activeBranchId}
        />
      )}

      {/* 10. HAMMAM EL BASHA PRE-PAY BEFORE SERVICE MODAL */}
      <HammamPrepayModal
        isOpen={showPrepayModal}
        onClose={() => setShowPrepayModal(false)}
        branchId={concreteBranchId}
        specialists={filteredSpecialists}
        services={servicesCatalog}
        bookings={bookingsList}
        onTicketCreated={(t) => {
          showToast("success", `تم تجهيز شيك الدفع المسبق #${t.ticketNumber} — يمكنك استلام المبلغ وطباعة الشيك الآن 💳`);
          setTickets((prev) => [t, ...prev]);
          handleSelectTicket(t);
        }}
        onError={(msg) => showToast("error", msg)}
      />

      <AdminNewBookingModal
        isOpen={showPosBookingModal}
        onClose={() => setShowPosBookingModal(false)}
        currentUser={currentUser}
        branches={branches}
        specialists={specialists}
        services={servicesCatalog}
        offers={[]}
        defaultBranchId={concreteBranchId}
        onSuccess={(bk) => {
          showToast(
            "success",
            `تم تسجيل الحجز #${bk.bookingNumber} في ${bk.branch?.name || "الفرع"} بنجاح ✅`
          );
          fetchDynamicPosData();
        }}
        onError={(msg) => showToast("error", msg)}
      />

      {/* 10.5 HAMMAM SUPPLEMENTARY ADD-ON CHECK (LINKED TO PARENT ORDER) */}
      <HammamAddonModal
        isOpen={showAddonModal}
        onClose={() => setShowAddonModal(false)}
        branchId={activeBranchId}
        currentUser={currentUser}
        parentTickets={prepaidTodayTickets}
        initialParentTicket={addonInitialParent}
        services={servicesCatalog}
        products={retailProducts}
        onAddonCreated={(t) => {
          showToast(
            "success",
            `🔗 تم إصدار الشيك الإضافي #${t.ticketNumber}${t.parentTicketNumber ? ` تابع لشيك #${t.parentTicketNumber}` : ""} — جاهز للتحصيل والطباعة!`
          );
          setTickets((prev) => [t, ...prev]);
          handleSelectTicket(t);
        }}
        onError={(msg) => showToast("error", msg)}
      />

      {/* 11. ISSUED CHECKS HISTORY (REFUND & EDIT FOR BIG FOUR) */}
      {showTicketHistoryModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 no-print"
          onClick={() => setShowTicketHistoryModal(false)}
        >
          <div
            className="w-full max-w-5xl my-auto bg-[#12121a] border-2 border-rose-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setShowTicketHistoryModal(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
            >
              ✕
            </button>
            <TicketManagePanel
              currentUser={currentUser}
              branchId={activeBranchId}
              specialists={specialists}
              services={servicesCatalog}
              products={retailProducts}
              onRefreshParent={() => fetchPosData()}
              onNotify={(type, msg) => showToast(type, msg)}
            />
          </div>
        </div>
      )}

      {/* 12. INCOMING WAREHOUSE RECEIPT VERIFICATION CHECKLIST MODAL */}
      {showIncomingStockModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 no-print"
          onClick={() => setShowIncomingStockModal(false)}
        >
          <div
            className="w-full max-w-2xl my-auto bg-[#12121a] border-2 border-emerald-500/45 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto relative"
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Package className="w-5 h-5 text-emerald-400" />
                  <span>لستة استلام بضاعة وخامات من المخزن المركزي</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  تأكد من العدد والمطابقة ثم شيّك (✓) على كل صنف واضغط «تمام — تأكيد الاستلام».
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIncomingStockModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            {pendingTransfers.length === 0 ? (
              <div className="py-12 text-center space-y-2 text-slate-400 text-xs">
                <div className="text-3xl">✅</div>
                <p className="font-bold text-white">لا توجد شحنات معلقة بانتظار الاستلام في الفرع حالياً</p>
              </div>
            ) : (
              (() => {
                const grouped: Record<string, any[]> = {};
                for (const t of pendingTransfers) {
                  const key = t.transferNumber || t.id;
                  if (!grouped[key]) grouped[key] = [];
                  grouped[key].push(t);
                }

                return Object.entries(grouped).map(([batchNum, batchItems]) => {
                  const checkedCount = batchItems.filter((it) => checkedTransferIds[it.id]).length;
                  const allChecked = checkedCount === batchItems.length;
                  const first = batchItems[0];

                  return (
                    <div
                      key={`batch-${batchNum}`}
                      className="p-4 rounded-2xl bg-black/50 border border-emerald-500/35 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                        <div>
                          <span className="font-mono font-black text-amber-400">#{batchNum}</span> •{" "}
                          <span className="text-slate-300">مرسل بواسطة: {first?.dispatchedBy}</span>
                          {first?.notes && (
                            <span className="block text-[10px] text-amber-300 mt-0.5">📝 {first.notes}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const nextState = { ...checkedTransferIds };
                            for (const it of batchItems) {
                              nextState[it.id] = !allChecked;
                            }
                            setCheckedTransferIds(nextState);
                          }}
                          className="py-1 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-300 font-bold text-[11px] cursor-pointer"
                        >
                          {allChecked ? "إلغاء تحديد الكل" : "تحديد الكل ✓"}
                        </button>
                      </div>

                      <div className="space-y-2">
                        {batchItems.map((it) => {
                          const isChecked = Boolean(checkedTransferIds[it.id]);
                          const isConsumable = it.product?.usageType === "CONSUMABLE";
                          return (
                            <label
                              key={it.id}
                              className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition ${
                                isChecked
                                  ? "bg-emerald-500/15 border-emerald-400/60"
                                  : "bg-black/40 border-white/10 hover:border-white/25"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={(e) =>
                                    setCheckedTransferIds((prev) => ({
                                      ...prev,
                                      [it.id]: e.target.checked,
                                    }))
                                  }
                                  className="w-4 h-4 accent-emerald-500 rounded cursor-pointer"
                                />
                                <div>
                                  <div className="font-black text-white">{it.product?.nameAr}</div>
                                  <div className="flex items-center gap-2 mt-0.5 text-[10px]">
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-bold ${
                                        isConsumable
                                          ? "bg-cyan-500/20 text-cyan-300"
                                          : "bg-emerald-500/20 text-emerald-300"
                                      }`}
                                    >
                                      {isConsumable ? "💈 خامات تشغيل" : "🛍️ منتج للبيع"}
                                    </span>
                                    {it.product?.barcode && (
                                      <span className="font-mono text-amber-300">{it.product.barcode}</span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="font-mono font-black text-sm text-amber-300 shrink-0">
                                +{it.quantity} {it.product?.unit || "قطعة"}
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        disabled={checkedCount === 0 || confirmingBatchNum === batchNum}
                        onClick={() => handleConfirmWarehouseBatch(batchNum, batchItems)}
                        className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-lg cursor-pointer disabled:opacity-45"
                      >
                        {confirmingBatchNum === batchNum
                          ? "جاري تسجيل الاستلام..."
                          : `✅ تمام — أؤكد استلام (${checkedCount} من ${batchItems.length}) صنف وإضافتهم للفرع`}
                      </button>
                    </div>
                  );
                });
              })()
            )}
          </div>
        </div>
      )}

      {/* 13. BRANCH WAREHOUSE & OPENING STOCK MODAL */}
      <BranchWarehouseModal
        isOpen={showBranchWarehouseModal}
        onClose={() => setShowBranchWarehouseModal(false)}
        branchId={activeBranchId !== "ALL" ? activeBranchId : (branches[0]?.id || "")}
        branchName={
          branches.find((b) => b.id === activeBranchId)?.name ||
          currentUser?.branch?.name ||
          branches[0]?.name ||
          "الفرع الحالي"
        }
        cashierName={currentUser?.name || "كاشير الفرع"}
        userRole={currentUser?.role}
        actorUserId={currentUser?.id}
        pendingTransfers={pendingTransfers}
        isWomenTheme={isWomenTheme}
        onRefreshPos={fetchPosData}
        onToast={(type, msg) => showToast(type, msg)}
      />

      {/* 14. SHIFT DETAILED REPORT PREVIEW & ARCHIVE MODAL */}
      <ShiftDetailedReportModal
        isOpen={showShiftReportPreviewModal}
        onClose={() => setShowShiftReportPreviewModal(false)}
        openShift={openShift}
        liveStats={shiftStats}
        archivedShifts={archivedShifts}
        branchName={
          openShift?.branch?.name ||
          branches.find((b) => b.id === activeBranchId)?.name ||
          currentUser?.branch?.name ||
          "الفرع الحالي"
        }
        cashierName={openShift?.cashierName || openShift?.openedBy || currentUser?.name || "كاشير الباشا"}
        handedTo={shiftForm.handedTo}
        notes={shiftForm.notes}
        actualCash={Number(shiftForm.actualCash || 0)}
      />
    </div>
  );
}
