"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import CardQRModal from "@/components/CardQRModal";
import AttendanceManagementTab from "@/components/AttendanceManagementTab";
import CentralWarehouseTab from "@/components/CentralWarehouseTab";
import CCTVMonitoringTab from "@/components/CCTVMonitoringTab";
import StaffArchiveManagementTab from "@/components/StaffArchiveManagementTab";
import PrinterDiagnosticsTool from "@/components/PrinterDiagnosticsTool";
import PwaInstallButton from "@/components/PwaInstallButton";
import StaffReportsTab from "@/components/StaffReportsTab";
import TicketManagePanel from "@/components/TicketManagePanel";
import AdminNewBookingModal from "@/components/AdminNewBookingModal";
import BuffetOwnerAdminTab from "@/components/BuffetOwnerAdminTab";
import CustomerCrmTab from "@/components/CustomerCrmTab";
import CrossBranchPackagesPanel from "@/components/CrossBranchPackagesPanel";
import ServiceRecipesPanel from "@/components/ServiceRecipesPanel";
import { clearStaffSession, isBigFourRole, readStaffSession } from "@/lib/staff-session";
import {
  FolderArchive,
  Video,
  LayoutDashboard,
  Scissors,
  Users,
  ShoppingBag,
  Calendar,
  Settings,
  DollarSign,
  TrendingUp,
  Sparkles,
  ShieldCheck,
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  LogOut,
  MapPin,
  Clock,
  UserCheck,
  UserX,
  Lock,
  Unlock,
  AlertTriangle,
  QrCode,
  ExternalLink,
  Search,
  CheckCircle2,
  X,
  CreditCard,
  Banknote,
  Smartphone,
  Phone,
  Mail,
  Award,
  Bell,
  BellRing,
  Volume2,
  VolumeX,
  MessageSquare,
  Send,
  CheckCheck,
  Check,
  Tag,
  Eye,
  Upload,
  FileText,
  Printer,
  Zap,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  Wallet,
  Coffee,
  Layers,
  FlaskConical,
  Star,
} from "lucide-react";
import { computeBookingTiming } from "@/lib/booking-time";

export default function AdminPage() {
  const router = useRouter();

  // Auth & Permissions
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedBranchId, setSelectedBranchId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      try {
        const u = readStaffSession();
        if (u && u.role === "manager" && u.branchId) return u.branchId;
      } catch {}
    }
    return "ALL";
  });

  // Active Tab
  const [activeTab, setActiveTab] = useState<
    | "overview"
    | "treasury"
    | "specialists"
    | "services"
    | "offers"
    | "inventory"
    | "bookings"
    | "chat"
    | "customers"
    | "users"
    | "branches"
    | "settings"
    | "attendance"
    | "cctv"
    | "hr"
    | "reports"
    | "discounts"
    | "buffet"
  >("overview");

  // Data States
  const [settings, setSettings] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [specialists, setSpecialists] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [ledgers, setLedgers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Treasury, Cash Accounts & Shifts States
  const [treasuryPeriod, setTreasuryPeriod] = useState<string>("TODAY");
  const [treasurySummary, setTreasurySummary] = useState<any>(null);
  const [treasuryTransactions, setTreasuryTransactions] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [specialistsSummary, setSpecialistsSummary] = useState<any[]>([]);
  const [specialistStatement, setSpecialistStatement] = useState<any>(null);
  const [selectedLedgerSpecialistId, setSelectedLedgerSpecialistId] = useState<string>("");
  const selectedLedgerSpecialistIdRef = useRef<string>("");
  const [specialistSubView, setSpecialistSubView] = useState<"CARDS" | "STATEMENT">("CARDS");

  // Printer Diagnostics State
  const [showPrinterDiagnosticsModal, setShowPrinterDiagnosticsModal] = useState<boolean>(false);
  const [settingsSubSection, setSettingsSubSection] = useState<"general" | "printers" | "recipes">("general");

  const handleSelectLedgerSpecialist = (id: string) => {
    selectedLedgerSpecialistIdRef.current = id;
    setSelectedLedgerSpecialistId(id);
    fetchSpecialistStatement(id);
  };

  // User Privileges & Multi-Branch Locking
  const isOwnerOrGM = currentUser?.role === "owner" || currentUser?.role === "general_manager";
  const isOpsManager = currentUser?.role === "operations_manager"; // مدام شيماء & أحمد بيبو
  const canSwitchBranches = isOwnerOrGM || isOpsManager;
  const isBranchManager = !canSwitchBranches;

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

  // Operations managers follow Dakn & Hammam branches
  const visibleBranchesForSwitcher = isOpsManager
    ? branches.filter((b) => b.code !== "BR-NEWSKIN")
    : branches;

  // Effective Active Branch ID: Owner/GM/OpsManager can switch branches; branch staff locked to assigned branch
  const activeBranchId = canSwitchBranches ? selectedBranchId : (currentUser?.branchId || branches[0]?.id || "ALL");

  // New Skin (Clinic/Laser) vs Women's Spa (Hammam) vs Men's (Dakn) vs Central (ALL)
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
  const isAllBranches = activeBranchId === "ALL" && canSwitchBranches;

  // Cashier Percentage Discount Approval State
  const [discountRequests, setDiscountRequests] = useState<any[]>([]);
  const [modifyPercentMap, setModifyPercentMap] = useState<Record<string, number>>({});
  const prevPendingDiscountsRef = useRef<number>(-1);

  // Cashier Advance / Ticket Refund / Ticket Edit Approval State
  const [approvalRequests, setApprovalRequests] = useState<any[]>([]);
  const [modifyAdvanceAmountMap, setModifyAdvanceAmountMap] = useState<Record<string, number>>({});
  const [approvalNotesMap, setApprovalNotesMap] = useState<Record<string, string>>({});
  const [reviewingApprovalId, setReviewingApprovalId] = useState<string | null>(null);
  const prevPendingApprovalsRef = useRef<number>(-1);
  const [liveReceiptAlerts, setLiveReceiptAlerts] = useState<any[]>([]);
  const seenCompletedTicketIdsRef = useRef<Set<string> | null>(null);
  const [showReceiptBellDropdown, setShowReceiptBellDropdown] = useState<boolean>(false);
  const [selectedFullReceiptModal, setSelectedFullReceiptModal] = useState<any>(null);
  const [loadingFullReceipt, setLoadingFullReceipt] = useState<boolean>(false);
  const [editingBranchCodeId, setEditingBranchCodeId] = useState<string | null>(null);
  const [editingBranchCodeVal, setEditingBranchCodeVal] = useState<string>("");

  // Expense Modal State
  const [showExpenseModal, setShowExpenseModal] = useState<boolean>(false);
  const [expenseForm, setExpenseForm] = useState({
    amount: 0,
    category: "SUPPLIES",
    paymentMethod: "CASH",
    description: "",
    recipientName: "",
    branchId: "",
  });

  // Shift Close Modal in Admin
  const [showAdminCloseShiftModal, setShowAdminCloseShiftModal] = useState<boolean>(false);
  const [adminShiftStats, setAdminShiftStats] = useState<any>(null);
  const [adminOpenShift, setAdminOpenShift] = useState<any>(null);
  const [adminShiftForm, setAdminShiftForm] = useState({
    actualCash: 0,
    handedTo: "أ/ حمزة عباس (المايسترو - المالك) 👑",
    notes: "",
  });

  // Dynamic Settings Form State
  const [settingsForm, setSettingsForm] = useState({
    salonNameAr: "مجموعة صالونات وسبا الباشا VIP (دقن الباشا & حمام الباشا)",
    salonNameEn: "EL BASHA LUXURY SALON & SPA",
    logoUrl: "/dakn-logo.jpg",
    hadayekPhone: "01210103025",
    nasrCityPhone: "01556782015",
    hotline: "01210103025",
    whatsappNumber: "01210103025",
    facebookUrl: "https://www.facebook.com/DaknElbashaSalon",
    instagramUrl: "https://www.facebook.com/hammam.elbasha1/",
    defaultOpenHour: "11:00 AM",
    defaultCloseHour: "01:00 AM",
    weeklyDayOff: "MONDAY",
    isDayOffEnabled: true,
    dayOffMessage: "عفواً، صالونات وسبا الباشا في عطلة أسبوعية يوم الإثنين - نتشرف بحجز موعدكم طوال باقي أيام الأسبوع ✂️",
    bookingSlotInterval: 30,
    reminderMinutesBefore: 15,
    receiptFooterNotes: "سعدنا بخدمتكم في صالون دقن الباشا",
    systemLocked: false,
    lockMessage: "النظام مغلق مؤقتاً لأعمال الصيانة والتطوير الدوري.",
  });
  const [savingSettings, setSavingSettings] = useState(false);

  // Booking Details Modal & Watchdog Alerts State
  const [selectedBookingDetails, setSelectedBookingDetails] = useState<any>(null);
  const [watchdogAlerts, setWatchdogAlerts] = useState<{
    upcomingAlerts: any[];
    overdueAlerts: any[];
    reminderLeadMinutes: number;
  }>({
    upcomingAlerts: [],
    overdueAlerts: [],
    reminderLeadMinutes: 15,
  });
  const prevAdminWatchdogRef = useRef<number>(-1);

  const parseBookingServices = (raw: any): any[] => {
    try {
      const parsed = typeof raw === "string" ? JSON.parse(raw || "[]") : raw;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  // Reschedule Booking Modal State
  const [showRescheduleModal, setShowRescheduleModal] = useState<boolean>(false);
  const [rescheduleTargetBooking, setRescheduleTargetBooking] = useState<any>(null);
  const [rescheduleForm, setRescheduleForm] = useState({
    bookingDate: "",
    timeSlot: "06:00 PM",
    notes: "تم اقتراح موعد بديل لتفادي الزحمة وضمان أفضل خدمة لك 💈",
    notifyCustomer: true,
  });

  // Audio Alarm State for Bookings
  const [alarmBooking, setAlarmBooking] = useState<any>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const alarmIntervalRef = useRef<any>(null);
  const lastAcknowledgedBookingId = useRef<string | null>(null);

  // Modals States
  const [showQrModal, setShowQrModal] = useState(false);
  const [showAdminNewBookingModal, setShowAdminNewBookingModal] = useState(false);
  const [showCrossBranchPackages, setShowCrossBranchPackages] = useState(false);

  // Specialist Modal (Create/Edit)
  const [showSpecialistModal, setShowSpecialistModal] = useState(false);
  const [editingSpecialist, setEditingSpecialist] = useState<any>(null);
  const [specForm, setSpecForm] = useState({
    name: "",
    phone: "",
    title: "خبير حلاقة وتصفيف",
    branchId: "",
    chairNumber: 1,
    payType: "SALARY_PLUS_COMMISSION",
    baseSalary: 6000,
    commissionRate: 20,
    photo: "",
    username: "",
    password: "",
  });

  // Payout / Advance Modal
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutSpecialist, setPayoutSpecialist] = useState<any>(null);
  const [payoutType, setPayoutType] = useState<string>("ADVANCE_WITHDRAWAL");
  const [payoutAmount, setPayoutAmount] = useState<number>(500);
  const [payoutNotes, setPayoutNotes] = useState<string>("");

  // Shift Attendance Status Modal
  const [showShiftStatusModal, setShowShiftStatusModal] = useState(false);
  const [statusTargetSpecialist, setStatusTargetSpecialist] = useState<any>(null);
  const [newShiftStatus, setNewShiftStatus] = useState<string>("AVAILABLE");
  const [shiftStatusReason, setShiftStatusReason] = useState<string>("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Service Modal (Create/Edit)
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [serviceForm, setServiceForm] = useState({
    nameAr: "",
    category: "HAIR",
    price: "" as number | string,
    durationMinutes: "" as number | string,
    description: "",
    image: "",
    sortOrder: 0,
    isActive: true,
  });

  // Offer Modal (Create/Edit)
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [editingOffer, setEditingOffer] = useState<any>(null);
  const [offerForm, setOfferForm] = useState({
    titleAr: "",
    badge: "",
    price: "" as number | string,
    oldPrice: "" as number | string,
    discountPercent: "" as number | string,
    image: "",
    description: "",
    features: "",
    branchId: "",
    isActive: true,
    sortOrder: 1,
  });

  // Product & Raw Materials Modal (Create/Edit)
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [productForm, setProductForm] = useState({
    nameAr: "",
    category: "STYLING",
    price: 180,
    costPrice: 100,
    stockQty: 50,
    minStockAlert: 10,
    image: "",
    barcode: "",
    branchId: "",
    isActive: true,
  });
  const [productTypeFilter, setProductTypeFilter] = useState<"ALL" | "RETAIL" | "SUPPLIES">("ALL");
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>("ALL");
  const [productSearch, setProductSearch] = useState("");

  // VIP Admin Toast Notification (No Native Windows Alerts!)
  const [adminToast, setAdminToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const showToast = (type: "success" | "error" | "info", message: string) => {
    setAdminToast({ type, message });
    setTimeout(() => {
      setAdminToast((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  // Branch Modal
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: "",
    code: "",
    address: "",
    phone: "01121537537",
    whatsapp: "01121537537",
  });

  // User Modal (Create & Full Edit)
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);
  const [userForm, setUserForm] = useState({
    name: "",
    username: "",
    password: "",
    pin: "157230",
    role: "cashier",
    branchId: "",
    phone: "",
    isActive: true,
  });

  // Chat Tab State
  const [chatConversations, setChatConversations] = useState<any[]>([]);
  const [activeChatCustomer, setActiveChatCustomer] = useState<any>(null);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [chatReplyText, setChatReplyText] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [unreadChatTotal, setUnreadChatTotal] = useState(0);

  // Bookings Filter
  const [bookingFilterStatus, setBookingFilterStatus] = useState<string>("ALL");

  // Check Auth
  useEffect(() => {
    try {
      const user = readStaffSession();
      if (!user) {
        router.push("/login");
        return;
      }
      if (
        user.role !== "owner" &&
        user.role !== "general_manager" &&
        user.role !== "operations_manager" &&
        user.role !== "manager" &&
        user.role !== "warehouse_manager" &&
        user.role !== "booking_dispatcher" &&
        user.role !== "marketing"
      ) {
        router.push("/login");
        return;
      }
      setCurrentUser(user);
      if (user.role === "warehouse_manager") {
        setActiveTab("inventory");
      } else if (user.role === "booking_dispatcher") {
        setActiveTab("bookings");
      } else if (user.role === "marketing") {
        setActiveTab("services");
      } else if (user.branchId && user.role === "manager") {
        setSelectedBranchId(user.branchId);
      }
    } catch {
      router.push("/login");
    }
  }, [router]);

  // Tab Protection: Strict role security
  useEffect(() => {
    if (currentUser?.role === "marketing") {
      if (
        activeTab === "treasury" ||
        activeTab === "overview" ||
        activeTab === "users" ||
        activeTab === "settings" ||
        activeTab === "cctv" ||
        activeTab === "branches" ||
        activeTab === "specialists" ||
        activeTab === "inventory" ||
        activeTab === "hr"
      ) {
        setActiveTab("services");
      }
    } else {
      if (isOpsManager && ["cctv", "branches", "settings", "users", "hr"].includes(activeTab)) {
        setActiveTab("overview");
      } else if (!isOwnerOrGM && !isOpsManager && ["cctv", "branches", "settings"].includes(activeTab)) {
        setActiveTab("overview");
      }
    }
  }, [isBranchManager, isOwnerOrGM, isOpsManager, activeTab, currentUser]);

  // Audio Alarm Logic (Web Audio API Synthesizer - Royal Chime)
  const startAlarmSound = () => {
    try {
      if (alarmIntervalRef.current) clearInterval(alarmIntervalRef.current);
      const playBeep = () => {
        try {
          if (!audioCtxRef.current) {
            const AC = window.AudioContext || (window as any).webkitAudioContext;
            if (AC) audioCtxRef.current = new AC();
          }
          const ctx = audioCtxRef.current;
          if (!ctx) return;
          if (ctx.state === "suspended") ctx.resume();

          const now = ctx.currentTime;
          // Three royal harmonic chime tones
          [[880, 0], [1174.66, 0.2], [1760, 0.4]].forEach(([freq, delay]) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.5, now + delay);
            gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.3);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(now + delay);
            osc.stop(now + delay + 0.35);
          });
        } catch {}
      };

      playBeep();
      alarmIntervalRef.current = setInterval(playBeep, 2500);
    } catch {}
  };

  const isBookingMuted = (bookingId: string) => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("basha_muted_bookings") || localStorage.getItem("saddam_muted_bookings") || "[]"
      );
      return saved.includes(bookingId);
    } catch {
      return false;
    }
  };

  const stopAlarmSound = (bookingIdToMute?: string) => {
    const id = bookingIdToMute || alarmBooking?.id;
    if (id) {
      try {
        const saved = JSON.parse(
        localStorage.getItem("basha_muted_bookings") || localStorage.getItem("saddam_muted_bookings") || "[]"
      );
        if (!saved.includes(id)) {
          saved.push(id);
          localStorage.setItem("basha_muted_bookings", JSON.stringify(saved.slice(-50)));
        }
      } catch {}
      lastAcknowledgedBookingId.current = id;
    }
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
    setAlarmBooking(null);
  };

  const playWatchdogChime = () => {
    try {
      const Ctx = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [660, 880, 1046].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);
        gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + i * 0.12 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.12);
        osc.stop(ctx.currentTime + i * 0.12 + 0.28);
      });
    } catch {}
  };

  // Load All Admin Data
  const loadAllData = async () => {
    try {
      setLoading(true);
      const [
        resSet,
        resB,
        resSpec,
        resS,
        resO,
        resP,
        resBk,
        resCust,
        resU,
        resT,
        resL,
        resChat,
        resTreasury,
        resShifts,
        resWatchdog,
        resDiscounts,
        resApprovals,
      ] = await Promise.all([
        fetch("/api/settings"),
        fetch("/api/branches"),
        fetch(`/api/specialists?activeOnly=false`),
        fetch("/api/services?activeOnly=false"),
        fetch("/api/offers?activeOnly=false"),
        fetch("/api/products"),
        fetch("/api/bookings"),
        fetch("/api/customers"),
        fetch(`/api/users?requester=${encodeURIComponent(currentUser?.username || "")}`),
        fetch("/api/tickets"),
        fetch(`/api/ledgers?specialistId=${selectedLedgerSpecialistIdRef.current || ""}&branchId=${activeBranchId}`),
        fetch("/api/chat?limit=50"),
        fetch(`/api/treasury?period=${treasuryPeriod}&branchId=${activeBranchId}`),
        fetch(`/api/shifts?branchId=${activeBranchId}`),
        fetch(`/api/bookings/watchdog?branchId=${activeBranchId}`),
        fetch(`/api/discounts?branchId=${activeBranchId}`),
        fetch(`/api/approvals?branchId=${activeBranchId}&status=PENDING`),
      ]);

      const [
        dataSet,
        dataB,
        dataSpec,
        dataS,
        dataO,
        dataP,
        dataBk,
        dataCust,
        dataU,
        dataT,
        dataL,
        dataChat,
        dataTreasury,
        dataShifts,
        dataWatchdog,
        dataDiscounts,
        dataApprovals,
      ] = await Promise.all([
        resSet.json(),
        resB.json(),
        resSpec.json(),
        resS.json(),
        resO.json(),
        resP.json(),
        resBk.json(),
        resCust.json(),
        resU.json(),
        resT.json(),
        resL.json(),
        resChat.json(),
        resTreasury.json(),
        resShifts.json(),
        resWatchdog.json().catch(() => ({ success: false })),
        resDiscounts.json().catch(() => ({ success: false })),
        resApprovals.json().catch(() => ({ success: false })),
      ]);

      if (dataSet.success && dataSet.settings) {
        setSettings(dataSet.settings);
        setSettingsForm((prev) => ({ ...prev, ...dataSet.settings }));
      }
      if (dataB.success && dataB.branches) {
        setBranches(dataB.branches);
        if (dataB.branches.length > 0 && !specForm.branchId) {
          setSpecForm((prev) => ({ ...prev, branchId: dataB.branches[0].id }));
        }
      }
      if (dataSpec.success && dataSpec.specialists) {
        setSpecialists(dataSpec.specialists);
        if (!selectedLedgerSpecialistIdRef.current && dataSpec.specialists.length > 0) {
          selectedLedgerSpecialistIdRef.current = dataSpec.specialists[0].id;
          setSelectedLedgerSpecialistId(dataSpec.specialists[0].id);
        }
      }
      if (dataS.success && dataS.services) setServices(dataS.services);
      if (dataO.success && dataO.offers) setOffers(dataO.offers);
      if (dataP.success && dataP.products) setProducts(dataP.products);
      if (dataCust.success && dataCust.customers) setCustomers(dataCust.customers);
      if (dataU.success && dataU.users) setUsers(dataU.users);
      if (dataT.success && dataT.tickets) {
        setTickets(dataT.tickets);
        processIncomingCompletedTickets(dataT.tickets);
      }
      if (dataL.success && dataL.ledgers) {
        setLedgers(dataL.ledgers);
        if (dataL.statement) {
          if (!selectedLedgerSpecialistIdRef.current || dataL.statement.specialist?.id === selectedLedgerSpecialistIdRef.current) {
            setSpecialistStatement(dataL.statement);
          }
        }
        if (dataL.specialistsSummary) setSpecialistsSummary(dataL.specialistsSummary);
      }
      if (dataTreasury.success && dataTreasury.summary) {
        setTreasurySummary(dataTreasury.summary);
        setTreasuryTransactions(dataTreasury.transactions || []);
      }
      if (dataShifts.success && dataShifts.shifts) {
        setShifts(dataShifts.shifts);
      }

      // Bookings & Audio Alarm Check
      if (dataBk.success && dataBk.bookings) {
        setBookings(dataBk.bookings);
        const pendingBookings = dataBk.bookings.filter(
          (b: any) =>
            b.status === "PENDING" &&
            (activeBranchId === "ALL" || b.branchId === activeBranchId)
        );
        const newest = pendingBookings[0];
        if (
          newest &&
          newest.id !== lastAcknowledgedBookingId.current &&
          !isBookingMuted(newest.id) &&
          !alarmBooking
        ) {
          setAlarmBooking(newest);
          startAlarmSound();
        }
      }

      // Booking Watchdog Alerts (Upcoming 15m + Late/Overdue)
      if (dataWatchdog?.success) {
        const upcomingAlerts = dataWatchdog.upcomingAlerts || [];
        const overdueAlerts = dataWatchdog.overdueAlerts || [];
        setWatchdogAlerts({
          upcomingAlerts,
          overdueAlerts,
          reminderLeadMinutes: dataWatchdog.reminderLeadMinutes || 15,
        });
        const totalAlerts = upcomingAlerts.length + overdueAlerts.length;
        if (prevAdminWatchdogRef.current !== -1 && totalAlerts > prevAdminWatchdogRef.current) {
          playWatchdogChime();
        }
        prevAdminWatchdogRef.current = totalAlerts;
      }

      // Percentage Discount Requests (Live Notification for Shimaa, Ahmed Bibo, GM & Owner)
      if (dataDiscounts?.success && dataDiscounts.requests) {
        setDiscountRequests(dataDiscounts.requests);
        const pendingCnt = dataDiscounts.requests.filter((r: any) => r.status === "PENDING").length;
        if (prevPendingDiscountsRef.current !== -1 && pendingCnt > prevPendingDiscountsRef.current) {
          playWatchdogChime();
        }
        prevPendingDiscountsRef.current = pendingCnt;
      }

      // Advance / Refund / Ticket Edit Approval Requests (Live for Big Four)
      if (dataApprovals?.success && Array.isArray(dataApprovals.requests)) {
        setApprovalRequests(dataApprovals.requests);
        const pendingAppCnt = dataApprovals.requests.filter((r: any) => r.status === "PENDING").length;
        if (prevPendingApprovalsRef.current !== -1 && pendingAppCnt > prevPendingApprovalsRef.current) {
          playWatchdogChime();
        }
        prevPendingApprovalsRef.current = pendingAppCnt;
      }

      // Chat Data
      if (dataChat.success) {
        setChatConversations(dataChat.conversations || []);
        const totalUnread = (dataChat.conversations || []).reduce(
          (sum: number, c: any) => sum + (c.unreadCount || 0),
          0
        );
        setUnreadChatTotal(totalUnread);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const fetchSpecialistStatement = async (specId: string) => {
    if (!specId) return;
    try {
      const res = await fetch(`/api/ledgers?specialistId=${specId}&branchId=${activeBranchId}`);
      const data = await res.json();
      if (data.success) {
        if (data.statement) setSpecialistStatement(data.statement);
        if (data.ledgers) setLedgers(data.ledgers);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const parseReceiptItemsList = (val: any): any[] => {
    if (Array.isArray(val)) return val;
    if (typeof val === "string") {
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

  const formatPaymentMethodLabel = (method?: string) => {
    if (!method) return "كاش";
    if (method === "CASH") return "كاش (نقدي)";
    if (method === "CARD" || method === "VISA") return "فيزا / بطاقة";
    if (method === "INSTAPAY") return "إنستا باي";
    if (method === "WALLET") return "محفظة إلكترونية";
    if (method === "PACKAGE") return "باكدج / رصيد";
    return method;
  };

  const processIncomingCompletedTickets = (ticketRows: any[], mergeIntoTicketsState = false) => {
    const completedList = (ticketRows || []).filter((t: any) => t.status === "COMPLETED");
    if (seenCompletedTicketIdsRef.current === null) {
      seenCompletedTicketIdsRef.current = new Set(completedList.map((t: any) => t.id));
      return;
    }
    const newlySettled = completedList.filter((t: any) => {
      if (seenCompletedTicketIdsRef.current!.has(t.id)) return false;
      if (!canSwitchBranches && currentUser?.branchId && t.branchId !== currentUser.branchId) {
        return false;
      }
      return true;
    });
    if (newlySettled.length === 0) return;

    newlySettled.forEach((t: any) => seenCompletedTicketIdsRef.current!.add(t.id));
    if (mergeIntoTicketsState) {
      setTickets((prev) => {
        const existingMap = new Map(prev.map((x: any) => [x.id, x]));
        newlySettled.forEach((t: any) => existingMap.set(t.id, t));
        return Array.from(existingMap.values()).sort(
          (a: any, b: any) =>
            new Date(b.completedAt || b.createdAt).getTime() -
            new Date(a.completedAt || a.createdAt).getTime()
        );
      });
    }

    setLiveReceiptAlerts((prev) => {
      const existingIds = new Set(prev.map((x) => x.id));
      const additions = newlySettled
        .filter((x: any) => !existingIds.has(x.id))
        .map((t: any) => ({
          id: t.id,
          ticketNumber: t.ticketNumber,
          branchName: t.branch?.name || "الفرع",
          customerName: t.customerName || "عميل VIP",
          specialistName: t.specialist?.name || "مباشر كاشير",
          cashierName: t.cashierName || "كاشير الفرع",
          finalAmount: Number(t.finalAmount || 0),
          paymentMethod: t.paymentMethod || "CASH",
          receivedAt: new Date(t.completedAt || Date.now()).toLocaleTimeString("ar-EG", {
            hour: "2-digit",
            minute: "2-digit",
          }),
          rawTicket: t,
        }));
      return [...additions, ...prev].slice(0, 20);
    });

    playWatchdogChime();
    const firstR = newlySettled[0];
    showToast(
      "success",
      `🧾 ريسيت جديد #${firstR.ticketNumber} (${firstR.branch?.name || "الفرع"}) — ${firstR.finalAmount || 0} ج.م • كاشير: ${firstR.cashierName || "الفرع"}`
    );
  };

  const openFullReceiptModal = async (ticketOrAlert: any) => {
    if (!ticketOrAlert) return;
    setShowReceiptBellDropdown(false);
    const candidate = ticketOrAlert.rawTicket || ticketOrAlert;
    const hasItems = candidate.servicesJson !== undefined || candidate.retailJson !== undefined;
    if (hasItems && candidate.ticketNumber) {
      setSelectedFullReceiptModal(candidate);
      return;
    }
    const ticketNum = candidate.ticketNumber;
    if (!ticketNum) {
      setSelectedFullReceiptModal(candidate);
      return;
    }
    const localMatch = tickets.find((t: any) => t.ticketNumber === ticketNum);
    if (localMatch && (localMatch.servicesJson !== undefined || localMatch.retailJson !== undefined)) {
      setSelectedFullReceiptModal(localMatch);
      return;
    }
    try {
      setLoadingFullReceipt(true);
      setSelectedFullReceiptModal(candidate);
      const res = await fetch(`/api/tickets?ticketNumber=${encodeURIComponent(ticketNum)}`, { cache: "no-store" });
      const data = await res.json();
      if (data.success && data.ticket) {
        setSelectedFullReceiptModal(data.ticket);
      }
    } catch {
      // fallback to existing partial data
    } finally {
      setLoadingFullReceipt(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadAllData();
      const interval = setInterval(() => {
        if (typeof document !== "undefined" && document.hidden) return;
        loadAllData();
      }, 8000);
      const fastReceiptPoll = setInterval(async () => {
        if (typeof document !== "undefined" && document.hidden) return;
        try {
          const bq = !canSwitchBranches && currentUser?.branchId ? `&branchId=${encodeURIComponent(currentUser.branchId)}` : "";
          const res = await fetch(`/api/tickets?status=COMPLETED&limit=25${bq}`, { cache: "no-store" });
          const data = await res.json();
          if (data.success && Array.isArray(data.tickets)) {
            processIncomingCompletedTickets(data.tickets, true);
          }
        } catch {
          // ignore transient poll error
        }
      }, 4500);
      const onVis = () => {
        if (typeof document !== "undefined" && !document.hidden) {
          loadAllData();
        }
      };
      document.addEventListener("visibilitychange", onVis);
      return () => {
        clearInterval(interval);
        clearInterval(fastReceiptPoll);
        document.removeEventListener("visibilitychange", onVis);
      };
    }
  }, [currentUser, selectedBranchId, activeBranchId]);

  // Supervisor Ticket Cancellation Handlers (Ahmed / Nada / Sara / Maestro)
  const [processingCancellationId, setProcessingCancellationId] = useState<string | null>(null);

  const handleSupervisorApproveCancel = async (ticketId: string) => {
    try {
      setProcessingCancellationId(ticketId);
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPROVE_CANCELLATION",
          ticketId,
          approvedBy: currentUser?.name || "المشرف العام",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم اعتماد إلغاء التذكرة وإخلاء الكرسي بنجاح ✓");
        loadAllData();
      } else {
        showToast("error", data.error || "فشل الاعتماد");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setProcessingCancellationId(null);
    }
  };

  const handleSupervisorRejectCancel = async (ticketId: string) => {
    const rejectionReason = prompt("يرجى كتابة سبب رفض الإلغاء:");
    if (rejectionReason === null) return;
    try {
      setProcessingCancellationId(ticketId);
      const res = await fetch("/api/tickets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "REJECT_CANCELLATION",
          ticketId,
          rejectedBy: currentUser?.name || "المشرف العام",
          rejectionReason: rejectionReason.trim() || "غير مطابق للسياسة",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("info", "تم رفض طلب الإلغاء وبقاء الفاتورة سارية");
        loadAllData();
      } else {
        showToast("error", data.error || "فشل الرفض");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setProcessingCancellationId(null);
    }
  };

  // Master Kill Switch Toggle
  const handleToggleKillSwitch = async () => {
    if (currentUser?.role !== "owner") {
      showToast("error", "عفواً، خاصية تعطيل النظام بالكامل مخصصة للمالك فقط (Maestro)");
      return;
    }

    const currentLocked = settings?.systemLocked || false;
    const confirmMsg = currentLocked
      ? "هل تريد إلغاء قفل النظام وإعادة تفعيله لجميع المستخدمين؟"
      : "⚠️ تحذير أمني: هل تريد قفل النظام بالكامل وتعطيل دخول جميع الموظفين مؤقتاً؟";

    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemLocked: !currentLocked,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSettings(data.settings);
        showToast(
          "success",
          data.settings.systemLocked
            ? "تم قفل النظام بالكامل بنجاح 🔒"
            : "تم فتح النظام وإلغاء القفل بنجاح 🔓"
        );
      }
    } catch {
      showToast("error", "فشل تحديث حالة القفل");
    }
  };

  // Save General System Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingSettings(true);
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settingsForm),
      });
      const data = await res.json();
      if (data.success) {
        setSettings(data.settings);
        showToast("success", "تم حفظ وتحديث إعدادات الصالون والمنظومة بنجاح 👑💾");
      } else {
        showToast("error", data.error || "فشل حفظ الإعدادات");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setSavingSettings(false);
    }
  };

  // Open Reschedule Modal
  const handleOpenRescheduleModal = (bk: any) => {
    setRescheduleTargetBooking(bk);
    setRescheduleForm({
      bookingDate: bk.bookingDate || new Date().toISOString().split("T")[0],
      timeSlot: bk.timeSlot || "06:00 PM",
      notes: "تم اقتراح موعد بديل لتفادي الزحمة وضمان أفضل خدمة لك 💈",
      notifyCustomer: true,
    });
    setShowRescheduleModal(true);
  };

  // Execute Reschedule Booking
  const handleExecuteReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTargetBooking) return;
    try {
      const res = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: rescheduleTargetBooking.id,
          status: "CONFIRMED",
          bookingDate: rescheduleForm.bookingDate,
          timeSlot: rescheduleForm.timeSlot,
          notes: rescheduleForm.notes,
          notifyCustomer: rescheduleForm.notifyCustomer,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", `تم اعتماد الموعد الجديد بنجاح وإشعار العميل عبر الشات ⏰`);
        setShowRescheduleModal(false);
        setRescheduleTargetBooking(null);
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل تعديل الموعد");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Booking Actions
  const handleUpdateBookingStatus = async (bookingId: string, newStatus: string) => {
    try {
      if (alarmBooking?.id === bookingId) {
        stopAlarmSound(bookingId);
      }
      const res = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setBookings((prev) =>
          prev.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b))
        );
        if (selectedBookingDetails?.id === bookingId) {
          setSelectedBookingDetails((prev: any) => (prev ? { ...prev, status: newStatus } : prev));
        }
        const statusMsg: Record<string, string> = {
          CONFIRMED: "تم تأكيد الحجز وإشعار العميل ✅",
          IN_CHAIR: "تم إجلاس العميل على الكرسي 💺",
          COMPLETED: "تم إتمام الحجز بنجاح 🏆",
          CANCELLED: "تم إلغاء الحجز وإرسال إشعار فوري للعميل ❌",
        };
        showToast("success", statusMsg[newStatus] || "تم تحديث حالة الحجز ✅");
        loadAllData();
      } else {
        showToast("error", data.error || "تعذر تحديث حالة الحجز");
      }
    } catch (e) {
      console.error(e);
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Notify Late Customer or Route +5m Late Booking to First Available Chair
  const handleSpecialBookingAction = async (
    bookingId: string,
    action: "NOTIFY_LATE" | "LATE_FIRST_AVAILABLE"
  ) => {
    try {
      const res = await fetch("/api/bookings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: bookingId, action }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          "success",
          action === "NOTIFY_LATE"
            ? "تم إرسال تنبيه تأخر للعميل (إشعار + شات) ⏳"
            : "تم ترحيل الحجز لأول كرسي متاح وإشعار العميل ⚡"
        );
        if (data.booking && selectedBookingDetails?.id === bookingId) {
          setSelectedBookingDetails(data.booking);
        }
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل تنفيذ الإجراء");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleConfirmAlarmBooking = (bookingId: string) => {
    handleUpdateBookingStatus(bookingId, "CONFIRMED");
    stopAlarmSound(bookingId);
  };

  // Open Chat from Booking
  const handleOpenChatFromBooking = (bk: any) => {
    setActiveTab("chat");
    const conv = {
      key: bk.customer?.phone || bk.customer?.id,
      customerId: bk.customerId,
      customerPhone: bk.customer?.phone,
      customerName: bk.customer?.name,
    };
    handleSelectCustomerChat(conv);
  };

  // Toggle User Active Status
  const handleToggleUserActive = async (userId: string, currentStatus: boolean) => {
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: userId, isActive: !currentStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, isActive: !currentStatus } : u))
        );
      } else {
        showToast("error", data.error || "فشل تعديل حالة الحساب");
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Open Edit User Modal
  const handleOpenEditUser = (u: any) => {
    setEditingUser(u);
    setUserForm({
      name: u.name,
      username: u.username,
      password: "",
      pin: u.pin || "157230",
      role: u.role,
      branchId: u.branchId || "",
      phone: u.phone || "",
      isActive: u.isActive !== undefined ? u.isActive : true,
    });
    setShowUserModal(true);
  };

  // Open Create User Modal
  const handleOpenCreateUser = () => {
    setEditingUser(null);
    setUserForm({
      name: "",
      username: "",
      password: "",
      pin: "157230",
      role: "cashier",
      branchId: branches[0]?.id || "",
      phone: "",
      isActive: true,
    });
    setShowUserModal(true);
  };

  // Save or Update User
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingUser) {
        const payload: any = {
          id: editingUser.id,
          name: userForm.name,
          username: userForm.username,
          phone: userForm.phone,
          role: userForm.role,
          branchId: userForm.branchId || null,
          pin: userForm.pin,
          isActive: userForm.isActive,
        };
        if (userForm.password.trim()) {
          payload.password = userForm.password.trim();
        }

        const res = await fetch("/api/users", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data.success) {
          const branchObj = branches.find((b) => b.id === userForm.branchId);
          setUsers((prev) =>
            prev.map((u) =>
              u.id === editingUser.id
                ? {
                    ...u,
                    ...data.user,
                    branchName: branchObj?.name || "إشراف عام على كل الفروع",
                  }
                : u
            )
          );
          setShowUserModal(false);
          setEditingUser(null);
          showToast("success", "تم حفظ وتحديث بيانات المستخدم بنجاح! ✅");
        } else {
          showToast("error", data.error || "فشل تعديل المستخدم");
        }
      } else {
        const res = await fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(userForm),
        });
        const data = await res.json();
        if (data.success) {
          await loadAllData();
          setShowUserModal(false);
          showToast("success", "تم إضافة المستخدم بنجاح! ✅");
        } else {
          showToast("error", data.error || "فشل إضافة المستخدم");
        }
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Offers Actions
  const handleOpenCreateOffer = () => {
    setEditingOffer(null);
    setOfferForm({
      titleAr: "",
      badge: "",
      price: "",
      oldPrice: "",
      discountPercent: "",
      image: "",
      description: "",
      features: "",
      branchId: activeBranchId !== "ALL" ? activeBranchId : "",
      isActive: true,
      sortOrder: (offers.length || 0) + 1,
    });
    setShowOfferModal(true);
  };

  const handleOpenEditOffer = (offer: any) => {
    setEditingOffer(offer);
    let featuresStr = "";
    try {
      const parsed = JSON.parse(offer.features || "[]");
      featuresStr = Array.isArray(parsed) ? parsed.join("\n") : "";
    } catch {
      featuresStr = offer.features || "";
    }

    setOfferForm({
      titleAr: offer.titleAr,
      badge: offer.badge || "",
      price: offer.price,
      oldPrice: offer.oldPrice || "",
      discountPercent: offer.discountPercent || "",
      image: offer.image || "/offers/offer-vip-1000.jpg",
      description: offer.description || "",
      features: featuresStr,
      branchId: offer.branchId || "",
      isActive: offer.isActive,
      sortOrder: offer.sortOrder || 1,
    });
    setShowOfferModal(true);
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const featuresArr = offerForm.features
        .split("\n")
        .map((f) => f.trim())
        .filter(Boolean);

      const payload = {
        titleAr: offerForm.titleAr,
        badge: offerForm.badge,
        price: Number(offerForm.price || 0),
        oldPrice: offerForm.oldPrice ? Number(offerForm.oldPrice) : null,
        discountPercent: offerForm.discountPercent ? Number(offerForm.discountPercent) : null,
        image: offerForm.image?.trim() || "/offers/offer-vip-1000.jpg",
        description: offerForm.description,
        features: featuresArr,
        branchId: offerForm.branchId || null,
        isActive: offerForm.isActive,
        sortOrder: Number(offerForm.sortOrder || 1),
      };

      if (editingOffer) {
        const res = await fetch("/api/offers", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: editingOffer.id, ...payload }),
        });
        const data = await res.json();
        if (data.success) {
          setOffers((prev) =>
            prev.map((o) => (o.id === editingOffer.id ? { ...o, ...data.offer } : o))
          );
          setShowOfferModal(false);
          setEditingOffer(null);
          showToast("success", "تم تعديل العرض الملكي بنجاح! 👑");
        } else {
          showToast("error", data.error || "فشل تعديل العرض");
        }
      } else {
        const res = await fetch("/api/offers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (data.success) {
          setOffers((prev) => [...prev, data.offer]);
          setShowOfferModal(false);
          showToast("success", "تم إضافة العرض الملكي الجديد بنجاح! 👑");
        } else {
          showToast("error", data.error || "فشل إضافة العرض");
        }
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleDeleteOffer = async (id: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا العرض الملكي نهائياً؟")) return;
    try {
      const res = await fetch(`/api/offers?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setOffers((prev) => prev.filter((o) => o.id !== id));
        showToast("success", "تم حذف العرض بنجاح 🗑️");
      } else {
        showToast("error", data.error || "فشل الحذف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleToggleOfferActive = async (offer: any) => {
    try {
      const res = await fetch("/api/offers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: offer.id, isActive: !offer.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        setOffers((prev) =>
          prev.map((o) => (o.id === offer.id ? { ...o, isActive: !offer.isActive } : o))
        );
      }
    } catch {}
  };

  // Chat Tab Actions
  const handleSelectCustomerChat = async (conv: any) => {
    setActiveChatCustomer(conv);
    try {
      const res = await fetch(
        `/api/chat?customerPhone=${encodeURIComponent(
          conv.customerPhone || ""
        )}&customerId=${encodeURIComponent(conv.customerId || "")}`
      );
      const data = await res.json();
      if (data.success) {
        setChatMessages(data.messages || []);
        // Mark read
        await fetch("/api/chat", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerPhone: conv.customerPhone,
            customerId: conv.customerId,
          }),
        });
        setChatConversations((prev) =>
          prev.map((c) => (c.key === conv.key ? { ...c, unreadCount: 0 } : c))
        );
      }
    } catch {}
  };

  const handleSendAdminReply = async (textToSend?: string) => {
    const text = (textToSend || chatReplyText).trim();
    if (!text || !activeChatCustomer) return;
    try {
      setChatSending(true);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sender: "SALON",
          senderName: `${currentUser?.name || "إدارة مجموعة الباشا VIP"} 👑`,
          message: text,
          customerPhone: activeChatCustomer.customerPhone,
          customerId: activeChatCustomer.customerId,
          customerName: activeChatCustomer.customerName,
          branchId: activeBranchId !== "ALL" ? activeBranchId : null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setChatMessages((prev) => [...prev, data.chatMessage]);
        setChatReplyText("");
      }
    } catch {
      showToast("error", "فشل إرسال الرد");
    } finally {
      setChatSending(false);
    }
  };

  // Specialist Actions
  const handleSaveSpecialist = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = "/api/specialists";
      const method = editingSpecialist ? "PATCH" : "POST";
      const body = editingSpecialist
        ? { id: editingSpecialist.id, ...specForm }
        : specForm;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (data.success) {
        await loadAllData();
        setShowSpecialistModal(false);
        setEditingSpecialist(null);
        showToast("success", "تم حفظ بيانات المتخصص بنجاح ✂️");
      } else {
        showToast("error", data.error || "فشل حفظ بيانات المتخصص");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleDeleteSpecialist = async (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من حذف المتخصص "${name}" نهائياً من السيستم؟`)) return;
    try {
      const res = await fetch(`/api/specialists?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
        showToast("success", `تم حذف المتخصص "${name}" بنجاح 🗑️`);
      } else {
        showToast("error", data.error || "فشل حذف المتخصص");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleOpenShiftModal = (spec: any) => {
    setStatusTargetSpecialist(spec);
    setNewShiftStatus(spec.status || "AVAILABLE");
    setShiftStatusReason(spec.statusReason || "");
    setShowShiftStatusModal(true);
  };

  const handleSaveShiftStatus = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!statusTargetSpecialist) return;
    try {
      const res = await fetch("/api/specialists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: statusTargetSpecialist.id,
          status: newShiftStatus,
          statusReason: shiftStatusReason.trim() || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
        setShowShiftStatusModal(false);
        setStatusTargetSpecialist(null);
        showToast("success", "تم تحديث حالة الوردية والحضور بنجاح 🟢");
      } else {
        showToast("error", data.error || "فشل تحديث حالة الوردية");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleQuickSetStatus = async (spec: any, status: string, reason: string) => {
    try {
      const res = await fetch("/api/specialists", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: spec.id,
          status,
          statusReason: reason,
        }),
      });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
      }
    } catch {}
  };

  const handleRecordPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutSpecialist) return;

    try {
      const res = await fetch("/api/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          specialistId: payoutSpecialist.id,
          branchId: payoutSpecialist.branchId,
          type: payoutType,
          amount: Number(payoutAmount),
          notes: payoutNotes,
          recordedBy: currentUser?.name || "المالك (Maestro)",
        }),
      });

      const data = await res.json();
      if (data.success) {
        await loadAllData();
        setShowPayoutModal(false);
        showToast("success", "تم تسجيل المعاملة المالية في سجل المتخصص والخزينة بنجاح! 💵");
      } else {
        showToast("error", data.error || "فشل تسجيل الحركة المالية");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Service Actions
  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceForm.nameAr.trim() || !serviceForm.price) {
      showToast("error", "اسم الخدمة والسعر مطلوبان");
      return;
    }
    try {
      const url = "/api/services";
      const method = editingService ? "PATCH" : "POST";
      const payload = {
        ...serviceForm,
        price: Number(serviceForm.price),
        durationMinutes: Number(serviceForm.durationMinutes || 30),
      };
      const body = editingService ? { id: editingService.id, ...payload } : payload;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (data.success) {
        await loadAllData();
        setShowServiceModal(false);
        setEditingService(null);
        showToast("success", "تم حفظ بيانات الخدمة بنجاح 💈");
      } else {
        showToast("error", data.error || "فشل حفظ الخدمة");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Compress large camera photos cleanly via HTML5 Canvas before uploading
  const compressImageForUpload = async (file: File): Promise<File | Blob> => {
    if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.size <= 350 * 1024) {
      return file;
    }
    return new Promise((resolve) => {
      try {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          try {
            const maxDim = 1280;
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              const ratio = Math.min(maxDim / width, maxDim / height);
              width = Math.round(width * ratio);
              height = Math.round(height * ratio);
            }
            const canvas = document.createElement("canvas");
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(file);
            ctx.drawImage(img, 0, 0, width, height);
            canvas.toBlob(
              (blob) => {
                if (blob && blob.size > 0) resolve(blob);
                else resolve(file);
              },
              "image/jpeg",
              0.84
            );
          } catch {
            resolve(file);
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
        };
        img.src = objectUrl;
      } catch {
        resolve(file);
      }
    });
  };

  // Upload image and return persistent URL (ImgBB with instant Postgres DB fallback)
  const handleUploadFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onSuccess: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setUploadingImage(true);
      const prepared = await compressImageForUpload(file);
      const formData = new FormData();
      formData.append("image", prepared, file.name || "upload.jpg");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (data.success && data.url) {
        onSuccess(data.url);
        showToast("success", "تم رفع الصورة وحفظها بنجاح 📷✅");
      } else {
        showToast("error", data.error || "فشل رفع الصورة");
      }
    } catch {
      showToast("error", "تعذر الاتصال بخادم رفع الصور");
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleOpenEditService = (srv: any) => {
    setEditingService(srv);
    setServiceForm({
      nameAr: srv.nameAr || "",
      category: srv.category || "HAIR",
      price: srv.price || 150,
      durationMinutes: srv.durationMinutes || 30,
      description: srv.description || "",
      image: srv.image || "",
      sortOrder: srv.sortOrder || 0,
      isActive: srv.isActive !== false,
    });
    setShowServiceModal(true);
  };

  const handleDeleteService = async (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من حذف الخدمة "${name}" نهائياً من السيستم؟`)) return;
    try {
      const res = await fetch(`/api/services?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
        showToast("success", `تم حذف الخدمة "${name}" بنجاح 🗑️`);
      } else {
        showToast("error", data.error || "فشل حذف الخدمة");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleToggleServiceActive = async (srv: any) => {
    try {
      const res = await fetch("/api/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: srv.id, isActive: !srv.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
      }
    } catch {}
  };

  const handleToggleServiceFavorite = async (srv: any) => {
    try {
      const res = await fetch("/api/services", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: srv.id, isFavorite: !srv.isFavorite }),
      });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
        showToast("success", !srv.isFavorite ? `⭐ تم تثبيت "${srv.nameAr}" في المفضلة` : `تم إزالة "${srv.nameAr}" من المفضلة`);
      }
    } catch {}
  };

  // ─────────────────────────────────────────────────────────────
  // Product & Raw Materials Handlers (CRUD & Live ImgBB)
  // ─────────────────────────────────────────────────────────────
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      nameAr: "",
      category: "STYLING",
      price: 180,
      costPrice: 100,
      stockQty: 50,
      minStockAlert: 10,
      image: "",
      barcode: "",
      branchId: activeBranchId !== "ALL" ? activeBranchId : "",
      isActive: true,
    });
    setShowProductModal(true);
  };

  const handleOpenEditProduct = (prod: any) => {
    setEditingProduct(prod);
    setProductForm({
      nameAr: prod.nameAr || "",
      category: prod.category || "STYLING",
      price: prod.price || 0,
      costPrice: prod.costPrice || 0,
      stockQty: prod.stockQty !== undefined ? prod.stockQty : 50,
      minStockAlert: prod.minStockAlert !== undefined ? prod.minStockAlert : 10,
      image: prod.image || "",
      barcode: prod.barcode || "",
      branchId: prod.branchId || "",
      isActive: prod.isActive !== false,
    });
    setShowProductModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.nameAr.trim()) {
      showToast("error", "اسم المنتج أو الخامة مطلوب");
      return;
    }

    try {
      const isEditing = Boolean(editingProduct);
      const url = "/api/products";
      const method = isEditing ? "PATCH" : "POST";
      const payload = isEditing ? { id: editingProduct.id, ...productForm } : productForm;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        showToast(
          "success",
          isEditing ? "تم تحديث بيانات المنتج / الخامة بنجاح ✅" : "تمت إضافة المنتج / الخامة بنجاح إلى المخزن 🛍️"
        );
        setShowProductModal(false);
        setEditingProduct(null);
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل حفظ المنتج");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!confirm(`هل أنت متأكد من حذف الصنف "${name}" نهائياً من المخزن؟`)) return;
    try {
      const res = await fetch(`/api/products?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        showToast("success", `تم حذف الصنف "${name}" بنجاح 🗑️`);
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل حذف الصنف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleAdjustStock = async (prod: any, diff: number) => {
    const newQty = Math.max(0, (prod.stockQty || 0) + diff);
    try {
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: prod.id, stockQty: newQty }),
      });
      const data = await res.json();
      if (data.success) {
        setProducts((prev) =>
          prev.map((p) => (p.id === prod.id ? { ...p, stockQty: newQty } : p))
        );
        showToast("info", `تم تحديث رصيد (${prod.nameAr}) إلى ${newQty} عبوة`);
      }
    } catch {
      showToast("error", "فشل تحديث المخزون");
    }
  };

  // ─────────────────────────────────────────────────────────────
  // Treasury & Expense Handlers
  // ─────────────────────────────────────────────────────────────
  const handleSaveExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expenseForm.amount || !expenseForm.description.trim()) {
      showToast("error", "المبلغ والبيان مطلوبان لتسجيل المصروف");
      return;
    }
    try {
      const res = await fetch("/api/treasury", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...expenseForm,
          recordedBy: currentUser?.name || "المالك (Maestro)",
          branchId: expenseForm.branchId || (activeBranchId !== "ALL" ? activeBranchId : branches[0]?.id),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم تسجيل المصروف بالخزينة بنجاح 🧾");
        setShowExpenseModal(false);
        setExpenseForm({
          amount: 0,
          category: "SUPPLIES",
          paymentMethod: "CASH",
          description: "",
          recipientName: "",
          branchId: "",
        });
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل تسجيل المصروف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleOpenAdminCloseShift = async () => {
    try {
      const res = await fetch(`/api/shifts?branchId=${activeBranchId}`);
      const data = await res.json();
      if (data.success) {
        setAdminShiftStats(data.liveStats);
        setAdminOpenShift(data.openShift);
        setAdminShiftForm({
          actualCash: data.liveStats?.expectedCash || 0,
          handedTo: isWomenTheme
            ? "أ / ندى المحمدي (مديرة فرع حمام الباشا VIP) 🧖‍♀️"
            : isMenTheme
            ? "أ / أحمد عبد الرحيم (مدير فرع صالون دقن الباشا) 💈"
            : "أ/ حمزة عباس (المايسترو - المالك) 👑",
          notes: "",
        });
        setShowAdminCloseShiftModal(true);
      }
    } catch {
      showToast("error", "تعذر جلب بيانات الوردية الحالية");
    }
  };

  const handleAdminExecuteCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedBranchId =
      adminOpenShift?.branchId ||
      (activeBranchId && activeBranchId !== "ALL" ? activeBranchId : branches[0]?.id) ||
      null;
    try {
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "CLOSE",
          shiftId: adminOpenShift?.id || null,
          branchId: resolvedBranchId,
          cashierName: adminOpenShift?.cashierName || adminOpenShift?.openedBy || currentUser?.name || "الإدارة",
          actualCash: Number(adminShiftForm.actualCash),
          handedTo: adminShiftForm.handedTo,
          notes: adminShiftForm.notes,
          expectedCash: adminShiftStats?.expectedCash || 0,
          ticketsCount: adminShiftStats?.ticketsCount || 0,
          servicesTotal: adminShiftStats?.servicesTotal || 0,
          retailTotal: adminShiftStats?.retailTotal || 0,
          cashCollected: adminShiftStats?.cashCollected || 0,
          visaCollected: adminShiftStats?.visaCollected || 0,
          instapayCollected: adminShiftStats?.instapayCollected || 0,
          vodafoneCollected: adminShiftStats?.vodafoneCollected || 0,
          advancesPayouts: adminShiftStats?.advancesPayouts || 0,
          expensesTotal: adminShiftStats?.expensesTotal || 0,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", `تم اعتماد وإقفال الوردية بنجاح وتسليم النقدية إلى (${adminShiftForm.handedTo}) 🔒`);
        setShowAdminCloseShiftModal(false);
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل إقفال الوردية");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Branch Discount Approval Handler (for Shimaa, Ahmed Bibo, GM & Owner)
  const handleReviewDiscountRequest = async (
    reqId: string,
    decision: "ACCEPT" | "MODIFY" | "REJECT",
    customPercent?: number
  ) => {
    try {
      const res = await fetch("/api/discounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reqId,
          decision,
          approvedPercent: customPercent,
          reviewedByUserId: currentUser?.id,
          reviewedByName: currentUser?.name || "الإدارة",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          decision === "REJECT" ? "info" : "success",
          decision === "REJECT"
            ? "تم رفض طلب الخصم وإبلاغ الكاشير ❌"
            : `✅ تم اعتماد الخصم (${data.discountRequest?.approvedPercent}%) وإشعار الكاشير فوراً!`
        );
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل معالجة طلب الخصم");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Big Four Approval Handler for Advances, Ticket Refunds, and Post-Issue Ticket Edits
  const handleReviewApprovalRequest = async (
    reqId: string,
    decision: "ACCEPT" | "MODIFY" | "REJECT",
    customAmount?: number
  ) => {
    try {
      setReviewingApprovalId(reqId);
      const res = await fetch("/api/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: reqId,
          decision,
          actorUserId: currentUser?.id,
          approvedAmount: customAmount,
          managerNotes: approvalNotesMap[reqId]?.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          decision === "REJECT" ? "info" : "success",
          data.message ||
            (decision === "REJECT"
              ? "تم رفض الطلب وإشعار الكاشير ❌"
              : "✅ تم اعتماد الطلب وإتاحة التنفيذ للكاشير فوراً!")
        );
        await loadAllData();
      } else {
        showToast("error", data.error || "فشل معالجة طلب الموافقة");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setReviewingApprovalId(null);
    }
  };

  // Branch Actions
  const handleSaveBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branchForm),
      });
      const data = await res.json();
      if (data.success) {
        await loadAllData();
        setShowBranchModal(false);
        setBranchForm({
          name: "",
          code: "",
          address: "",
          phone: "01121537537",
          whatsapp: "01121537537",
        });
        showToast("success", "تم إضافة الفرع الجديد بنجاح 📍");
      } else {
        showToast("error", data.error || "فشل إضافة الفرع");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  const handleLogout = () => {
    clearStaffSession();
    router.push("/login");
  };

  // Category ID Definitions
  const menCategoryIds = [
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

  const womenCategoryIds = [
    "LADIES_SPA",
    "LADIES_HAIR",
    "EXTENSIONS",
    "LADIES_COLOR",
    "LADIES_TREATMENT",
    "BROWS_LASHES",
    "LADIES_SKIN_CARE",
    "LADIES_FACIAL",
    "BODY_MASKS",
    "MAKEUP",
    "WAX_SWEET",
    "NAILS",
    "LADIES_MASSAGE",
    "LADIES_SKIN",
  ];

  const newSkinCategoryIds = [
    "NEWSKIN_PEDICURE",
    "NEWSKIN_MICRO",
    "NEWSKIN_DERMA",
    "NEWSKIN_LASER",
  ];

  const isServiceForNewSkin = (srv: any) =>
    newSkinCategoryIds.includes(srv.category) ||
    srv.nameAr?.includes("ليزر") ||
    srv.nameAr?.includes("ديرما") ||
    srv.nameAr?.includes("ميكرو") ||
    srv.nameAr?.includes("مايكرو") ||
    srv.nameAr?.includes("Skin") ||
    srv.nameAr?.includes("كير إن كيف") || srv.nameAr?.includes("Care in Cave");

  const isServiceForWomen = (srv: any) =>
    !isServiceForNewSkin(srv) && (
      womenCategoryIds.includes(srv.category) ||
      srv.nameAr?.includes("سيدات") ||
      srv.nameAr?.includes("حريمي") ||
      srv.nameAr?.includes("عرائس") ||
      srv.nameAr?.includes("عروسة") ||
      srv.nameAr?.includes("سويت") ||
      srv.nameAr?.includes("ميكاب")
    );

  const isServiceForMen = (srv: any) =>
    !isServiceForWomen(srv) &&
    !isServiceForNewSkin(srv) &&
    (menCategoryIds.includes(srv.category) ||
      srv.category === "MASSAGE" ||
      srv.nameAr?.includes("رجالي") ||
      srv.nameAr?.includes("دقن") ||
      srv.nameAr?.includes("حلاقة"));

  // 1. Filtered Services by Branch / Gender
  const filteredServices = isNewSkinTheme
    ? services.filter(isServiceForNewSkin)
    : isWomenTheme
    ? services.filter(isServiceForWomen)
    : isMenTheme
    ? services.filter(isServiceForMen)
    : services;

  // 2. Filtered Specialists by Branch
  const filteredSpecialists = isNewSkinTheme
    ? specialists.filter((s) => s.branchId === activeBranchId || (newSkinBranch && s.branchId === newSkinBranch.id))
    : isWomenTheme
    ? specialists.filter((s) => s.branchId === activeBranchId || (hammamBranch && s.branchId === hammamBranch.id))
    : isMenTheme
    ? specialists.filter((s) => s.branchId === activeBranchId || (daknBranch && s.branchId === daknBranch.id))
    : specialists;

  // 3. Filtered Products & Supplies by Branch
  const filteredProducts = isNewSkinTheme
    ? products.filter((p) => p.branchId === activeBranchId || (newSkinBranch && p.branchId === newSkinBranch.id) || !p.branchId)
    : isWomenTheme
    ? products.filter((p) => p.branchId === activeBranchId || (hammamBranch && p.branchId === hammamBranch.id))
    : isMenTheme
    ? products.filter((p) => p.branchId === activeBranchId || (daknBranch && p.branchId === daknBranch.id) || !p.branchId)
    : products;

  // 4. Filtered Bookings by Tab / Status / Branch
  const filteredBookings = bookings.filter((bk) => {
    const matchBranch = activeBranchId === "ALL" || bk.branchId === activeBranchId;
    const matchStatus =
      bookingFilterStatus === "ALL" || bk.status === bookingFilterStatus;
    return matchBranch && matchStatus;
  });

  // 5. Filtered Offers
  const filteredOffers = isWomenTheme
    ? offers.filter((o) => o.branchId === activeBranchId || o.badge?.includes("حمام") || o.titleAr?.includes("حمام") || o.titleAr?.includes("سيدات"))
    : isMenTheme
    ? offers.filter((o) => o.branchId === activeBranchId || (!o.badge?.includes("حمام") && !o.titleAr?.includes("حمام") && !o.titleAr?.includes("سيدات")))
    : offers;

  // 6. Filtered Users (Branch Manager sees only their branch staff; Maestro is visible & editable for owners/GMs)
  const filteredUsers = users.filter((u) => {
    if (isBranchManager) {
      return u.branchId === activeBranchId;
    }
    return true;
  });

  // 7. Filtered Tickets
  const filteredTickets = tickets.filter(
    (t) => activeBranchId === "ALL" || t.branchId === activeBranchId
  );

  // 8. Filtered Chat
  const filteredChatConversations = chatConversations.filter(
    (c) => activeBranchId === "ALL" || c.branchId === activeBranchId || !c.branchId
  );

  // Calculate Metrics
  const totalRevenue = filteredTickets.reduce((sum, t) => sum + (t.finalAmount || 0), 0);
  const totalClientsServed = filteredTickets.filter((t) => t.status === "COMPLETED").length;
  const totalRetailSales = filteredTickets.reduce((sum, t) => sum + (t.retailTotal || 0), 0);

  // Visible Navigation Tabs
  const visibleTabs = currentUser?.role === "warehouse_manager"
    ? [
        { id: "inventory", label: "المخزن العام وتكويد الباركود 📦", icon: ShoppingBag },
        { id: "attendance", label: "بصمة الحضور والانصراف ⏰", icon: Clock },
      ]
    : currentUser?.role === "booking_dispatcher"
    ? [
        {
          id: "bookings",
          label: `إدارة الحجوزات المركزية 📅 ${
            filteredBookings.filter((b) => b.status === "PENDING").length > 0
              ? `(${filteredBookings.filter((b) => b.status === "PENDING").length})`
              : ""
          }`,
          icon: Calendar,
        },
        {
          id: "chat",
          label: `شات العملاء 💬 ${unreadChatTotal > 0 ? `(${unreadChatTotal})` : ""}`,
          icon: MessageSquare,
        },
        { id: "customers", label: "قاعدة العملاء 👥", icon: Users },
        { id: "attendance", label: "بصمة الحضور والانصراف ⏰", icon: Clock },
      ]
    : currentUser?.role === "marketing"
    ? [
        {
          id: "services",
          label: isWomenTheme ? "خدمات السبا والأسعار 🧖‍♀️" : "الخدمات والأسعار 💈",
          icon: Award,
        },
        { id: "offers", label: "العروض الملكية والبكجات 👑", icon: Sparkles },
        { id: "customers", label: "قاعدة العملاء والحملات 👥", icon: Users },
        {
          id: "chat",
          label: `شات العملاء 💬 ${unreadChatTotal > 0 ? `(${unreadChatTotal})` : ""}`,
          icon: MessageSquare,
        },
        { id: "attendance", label: "بصمة الحضور والانصراف ⏰", icon: Clock },
      ]
    : [
    { id: "overview", label: "نظرة عامة 📊", icon: LayoutDashboard },
    { id: "treasury", label: "الخزنة والحسابات 💰", icon: DollarSign },
    {
      id: "bookings",
      label: `الحجوزات 📅 ${
        filteredBookings.filter((b) => b.status === "PENDING").length > 0
          ? `(${filteredBookings.filter((b) => b.status === "PENDING").length})`
          : ""
      }`,
      icon: Calendar,
    },
    ...(canSwitchBranches
      ? [
          {
            id: "discounts",
            label: `الخصومات 🏷️ ${
              discountRequests.filter((r) => r.status === "PENDING").length > 0
                ? `(${discountRequests.filter((r) => r.status === "PENDING").length})`
                : ""
            }`,
            icon: Tag,
          },
          { id: "reports", label: "التقارير الشاملة 📈", icon: FileText },
          { id: "buffet", label: "البوفيه وجاري المالك ☕", icon: Coffee },
        ]
      : [{ id: "reports", label: "التقارير 📈", icon: FileText }]),
    { id: "offers", label: "العروض 👑", icon: Sparkles },
    {
      id: "chat",
      label: `شات العملاء 💬 ${unreadChatTotal > 0 ? `(${unreadChatTotal})` : ""}`,
      icon: MessageSquare,
    },
    {
      id: "specialists",
      label: isWomenTheme ? "خبيرات السبا والأجور 🧖‍♀️" : "المتخصصين وكشف الأجور ✂️",
      icon: Scissors,
    },
    {
      id: "services",
      label: isWomenTheme ? "خدمات السبا والأسعار 🧖‍♀️" : "الخدمات والأسعار 💈",
      icon: Award,
    },
    {
      id: "inventory",
      label: isWomenTheme ? "مخزن ومستحضرات السبا 🛍️" : "المخزن والتجميل 🛍️",
      icon: ShoppingBag,
    },
    { id: "attendance", label: "بصمة الحضور والانصراف ⏰", icon: Clock },
    ...(isOwnerOrGM
      ? [
          { id: "hr", label: "أرشيف العاملين والتوظيف 📁", icon: FolderArchive },
        ]
      : []),
    { id: "customers", label: "قاعدة العملاء 👥", icon: Users },
    ...(isOwnerOrGM
      ? [
          { id: "cctv", label: "كاميرات المراقبة الحية 📹", icon: Video },
          { id: "users", label: "الصلاحيات والمستخدمين 🔒", icon: ShieldCheck },
          { id: "branches", label: "الفروع 📍", icon: MapPin },
          { id: "settings", label: "الإعدادات ⚙️", icon: Settings },
        ]
      : isOpsManager
      ? []
      : [{ id: "users", label: "طاقم عمل الفرع 👥", icon: ShieldCheck }]),
  ];

  return (
    <div
      className={`min-h-screen overflow-x-clip text-slate-100 flex flex-col font-sans transition-colors duration-500 relative ${
        isWomenTheme
          ? "bg-[#0c040a] selection:bg-rose-500 selection:text-white"
          : "bg-[#07070b] selection:bg-amber-500 selection:text-black"
      }`}
      dir="rtl"
    >
      {/* Dynamic Ambient Background Glows */}
      {isWomenTheme ? (
        <>
          <div className="absolute w-[500px] h-[500px] bg-rose-600/15 blur-[140px] rounded-full pointer-events-none -top-20 -right-20 animate-pulse" />
          <div className="absolute w-[500px] h-[500px] bg-pink-500/10 blur-[140px] rounded-full pointer-events-none top-96 -left-20" />
          <div className="absolute w-[400px] h-[400px] bg-fuchsia-600/10 blur-[130px] rounded-full pointer-events-none bottom-20 right-1/3" />
        </>
      ) : (
        <>
          <div className="absolute w-96 h-96 bg-amber-500/10 blur-[130px] rounded-full pointer-events-none -top-10 -right-10" />
          <div className="absolute w-96 h-96 bg-amber-600/5 blur-[120px] rounded-full pointer-events-none top-80 -left-10" />
        </>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1. AUDIO ALARM BANNER (NEW PENDING BOOKINGS)
         ───────────────────────────────────────────────────────────── */}
      {alarmBooking && (
        <div className="bg-gradient-to-r from-rose-600 via-amber-600 to-rose-600 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-3 animate-pulse shadow-2xl z-50 border-b-2 border-amber-300">
          <div className="flex items-center gap-2.5 font-black text-xs sm:text-sm">
            <BellRing className="w-5 h-5 animate-bounce text-amber-200 shrink-0" />
            <span>
              🔔 جرس تنبيه عاجل: حجز موعد جديد بانتظار التأكيد! رقم #{alarmBooking.bookingNumber} للعميل (
              {alarmBooking.customer?.name || "عميل VIP"}) بمبلغ {alarmBooking.totalAmount} ج.م (
              {alarmBooking.branch?.name})
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleConfirmAlarmBooking(alarmBooking.id)}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-lg flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>عرض وتأكيد الموعد ✅</span>
            </button>
            <button
              onClick={() => stopAlarmSound(alarmBooking.id)}
              className="px-3.5 py-2 rounded-xl bg-black/60 hover:bg-black/80 text-white border border-white/20 font-bold text-xs transition flex items-center gap-1"
            >
              <VolumeX className="w-4 h-4 text-amber-300" />
              <span>كتم التنبيه 🔇</span>
            </button>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          1.5 URGENT LATE / UPCOMING BOOKING WATCHDOG STRIP
         ───────────────────────────────────────────────────────────── */}
      {(watchdogAlerts.overdueAlerts.length > 0 || watchdogAlerts.upcomingAlerts.length > 0) &&
        activeTab !== "bookings" && (
          <div className="bg-gradient-to-r from-rose-950/95 via-amber-950/90 to-rose-950/95 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 z-40 border-b border-rose-500/40 shadow-lg text-xs">
            <div className="flex items-center gap-2 font-black">
              <AlertTriangle className="w-4 h-4 text-amber-400 animate-bounce shrink-0" />
              <span>
                🚨 تنبيه المواعيد: {watchdogAlerts.overdueAlerts.length > 0 ? `${watchdogAlerts.overdueAlerts.length} عميل متأخر / موعد فائت` : ""}
                {watchdogAlerts.overdueAlerts.length > 0 && watchdogAlerts.upcomingAlerts.length > 0 ? " • " : ""}
                {watchdogAlerts.upcomingAlerts.length > 0 ? `${watchdogAlerts.upcomingAlerts.length} موعد يقترب خلال ${watchdogAlerts.reminderLeadMinutes} د` : ""}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("bookings")}
              className="py-1 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer transition"
            >
              فتح الحجوزات واتخاذ إجراء 🔍
            </button>
          </div>
        )}

      {/* ─────────────────────────────────────────────────────────────
          1.7 LIVE CASHIER PERCENTAGE DISCOUNT APPROVAL BANNER
         ───────────────────────────────────────────────────────────── */}
      {canSwitchBranches &&
        discountRequests.filter((r) => r.status === "PENDING").length > 0 && (
          <div className="bg-gradient-to-r from-amber-950/95 via-[#2a1506] to-amber-950/95 text-white px-4 py-3 z-40 border-b-2 border-amber-400 shadow-2xl space-y-2.5 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-black text-amber-300">
                <Tag className="w-4 h-4 animate-bounce" />
                <span>
                  🏷️ طلبات خصم عاجلة من الكاشير بانتظار موافقتك (
                  {discountRequests.filter((r) => r.status === "PENDING").length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("discounts")}
                className="py-1 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-amber-200 font-bold text-[11px] cursor-pointer"
              >
                فتح سجل الخصومات بالكامل ↗
              </button>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {discountRequests
                .filter((r) => r.status === "PENDING")
                .map((req) => {
                  const chosenPct = modifyPercentMap[req.id] ?? req.requestedPercent;
                  let items: any[] = [];
                  try {
                    items = JSON.parse(req.itemsSummary || "[]");
                  } catch {}
                  return (
                    <div
                      key={`banner-disc-${req.id}`}
                      className="p-3 rounded-2xl bg-black/55 border border-amber-500/45 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono font-black text-amber-400">#{req.ticketNumber}</span> •{" "}
                          <strong className="text-white">{req.branch?.name}</strong> • الكاشير:{" "}
                          <strong className="text-sky-300">{req.cashierName}</strong>
                        </div>
                        <span className="py-0.5 px-2 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black">
                          طلب خصم {req.requestedPercent}% ({req.discountAmount} ج) • كود: {req.discountCodeUsed}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300">
                        العميل: <strong className="text-white">{req.customerName}</strong> • الإجمالي قبل الخصم:{" "}
                        <strong className="font-mono text-emerald-300">{req.originalAmount} ج</strong>
                        {items.length > 0 && (
                          <span className="block text-[10px] text-slate-400 mt-0.5">
                            البنود: {items.map((it: any) => `${it.name} (${it.price}ج)`).join("، ")}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => handleReviewDiscountRequest(req.id, "ACCEPT")}
                          className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black cursor-pointer"
                        >
                          قبول {req.requestedPercent}% ✅
                        </button>
                        <div className="flex items-center gap-1 bg-black/60 border border-white/15 rounded-xl px-2 py-1">
                          <span className="text-[10px] text-slate-400">تعديل إلى:</span>
                          <select
                            value={chosenPct}
                            onChange={(e) =>
                              setModifyPercentMap((prev) => ({
                                ...prev,
                                [req.id]: Number(e.target.value),
                              }))
                            }
                            className="bg-transparent text-amber-300 font-mono font-black text-xs focus:outline-none"
                          >
                            {[5, 10, 15, 20, 25, 30].map((p) => (
                              <option key={p} value={p} className="bg-[#12121a]">
                                {p}%
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleReviewDiscountRequest(req.id, "MODIFY", chosenPct)}
                            className="py-0.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer"
                          >
                            اعتماد ✏️
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleReviewDiscountRequest(req.id, "REJECT")}
                          className="py-1.5 px-3 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-500/40 font-bold cursor-pointer"
                        >
                          رفض ❌
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

      {/* ─────────────────────────────────────────────────────────────
          1.75 LIVE CASHIER ADVANCE / REFUND / TICKET-EDIT APPROVAL BANNER
         ───────────────────────────────────────────────────────────── */}
      {canSwitchBranches &&
        approvalRequests.filter((r) => r.status === "PENDING").length > 0 && (
          <div className="bg-gradient-to-r from-sky-950/95 via-[#0f172a] to-rose-950/95 text-white px-4 py-3 z-40 border-b-2 border-sky-400 shadow-2xl space-y-2.5 text-xs">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2 font-black text-sky-300">
                <Bell className="w-4 h-4 animate-bounce" />
                <span>
                  🛡️ طلبات موافقة الأربعة الكبار (سُلف نقدية • استرجاع شيك • تعديل شيك) بانتظار قرارك (
                  {approvalRequests.filter((r) => r.status === "PENDING").length})
                </span>
              </div>
              <span className="text-[11px] text-slate-300">
                بعد قرارك يظهر زر التنفيذ مباشرة عند الكاشير
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {approvalRequests
                .filter((r) => r.status === "PENDING")
                .map((req) => {
                  const isAdvance = req.requestType === "ADVANCE_REQUEST";
                  const isRefund = req.requestType === "TICKET_REFUND";
                  const chosenAmount =
                    modifyAdvanceAmountMap[req.id] ?? Number(req.requestedAmount ?? 0);
                  const isBusy = reviewingApprovalId === req.id;

                  return (
                    <div
                      key={`banner-app-${req.id}`}
                      className={`p-3 rounded-2xl bg-black/60 border space-y-2 ${
                        isAdvance
                          ? "border-sky-500/50"
                          : isRefund
                          ? "border-rose-500/50"
                          : "border-cyan-500/50"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span
                            className={`px-2 py-0.5 rounded-full font-black text-[10px] mr-1 ${
                              isAdvance
                                ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                                : isRefund
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                            }`}
                          >
                            {isAdvance
                              ? "💸 طلب سلفة نقدية"
                              : isRefund
                              ? "↩️ استرجاع شيك"
                              : "✏️ تعديل شيك"}
                          </span>{" "}
                          {req.ticketNumber && (
                            <span className="font-mono font-black text-amber-400">
                              #{req.ticketNumber}
                            </span>
                          )}{" "}
                          • <strong className="text-white">{req.branch?.name || "الفرع"}</strong> •
                          الكاشير: <strong className="text-sky-300">{req.cashierName}</strong>
                        </div>
                        <span className="py-0.5 px-2.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono font-black">
                          {isAdvance
                            ? `طلب: ${req.requestedAmount ?? 0} ج`
                            : isRefund
                            ? `-${req.originalAmount ?? 0} ج`
                            : `${req.originalAmount ?? 0} ← ${req.proposedAmount ?? 0} ج`}
                        </span>
                      </div>

                      <div className="text-[11px] text-slate-300 space-y-0.5">
                        {isAdvance ? (
                          <div>
                            المتخصص: <strong className="text-white">{req.specialistName || "—"}</strong>
                          </div>
                        ) : (
                          <div>
                            العميل: <strong className="text-white">{req.customerName || "—"}</strong>
                          </div>
                        )}
                        <div className="text-slate-400">السبب: {req.reason}</div>
                      </div>

                      <input
                        type="text"
                        value={approvalNotesMap[req.id] || ""}
                        onChange={(e) =>
                          setApprovalNotesMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="ملاحظة اختيارية للكاشير (سبب الرفض أو التعديل)..."
                        className="w-full py-1 px-2.5 rounded-lg bg-black/50 border border-white/10 text-[11px] text-white"
                      />

                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReviewApprovalRequest(req.id, "ACCEPT")}
                          className="py-1.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black cursor-pointer disabled:opacity-50"
                        >
                          {isAdvance
                            ? `اعتماد ${req.requestedAmount ?? 0} ج ✅`
                            : isRefund
                            ? "اعتماد الاسترجاع ✅"
                            : "اعتماد التعديل ✅"}
                        </button>

                        {isAdvance && (
                          <div className="flex items-center gap-1 bg-black/60 border border-white/15 rounded-xl px-2 py-1">
                            <span className="text-[10px] text-slate-400">تعديل إلى:</span>
                            <input
                              type="number"
                              min={1}
                              value={chosenAmount}
                              onChange={(e) =>
                                setModifyAdvanceAmountMap((prev) => ({
                                  ...prev,
                                  [req.id]: Number(e.target.value),
                                }))
                              }
                              className="w-16 bg-transparent text-amber-300 font-mono font-black text-xs text-center focus:outline-none"
                            />
                            <span className="text-[10px] text-slate-400">ج</span>
                            <button
                              type="button"
                              disabled={isBusy || chosenAmount <= 0}
                              onClick={() =>
                                handleReviewApprovalRequest(req.id, "MODIFY", chosenAmount)
                              }
                              className="py-0.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] cursor-pointer disabled:opacity-50"
                            >
                              تعديل واعتماد ✏️
                            </button>
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleReviewApprovalRequest(req.id, "REJECT")}
                          className="py-1.5 px-3 rounded-xl bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-500/40 font-bold cursor-pointer disabled:opacity-50"
                        >
                          رفض ❌
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

      {/* ─────────────────────────────────────────────────────────────
          1.85 LIVE INSTANT RECEIPT NOTIFICATIONS STRIP (MGMT: AHMED BIBO, SHIMAA, GM, OWNER)
         ───────────────────────────────────────────────────────────── */}
      {liveReceiptAlerts.length > 0 && (
        <div className="bg-gradient-to-r from-emerald-950/95 via-[#071f17] to-emerald-950/95 text-white px-4 py-2.5 z-40 border-b-2 border-emerald-400 shadow-2xl space-y-2 text-xs">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 font-black text-emerald-300">
              <Receipt className="w-4 h-4 animate-bounce shrink-0" />
              <span>
                🔔 إشعار لحظي للإدارة: صدور {liveReceiptAlerts.length} ريسيت / فاتورة كاشير جديدة
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLiveReceiptAlerts([])}
              className="py-1 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-[11px] cursor-pointer"
            >
              تحديد الكل كمقروء ✓
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {liveReceiptAlerts.slice(0, 6).map((rc) => (
              <div
                key={`live-rc-${rc.id}`}
                className="p-2.5 rounded-2xl bg-black/55 border border-emerald-500/40 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono font-black text-emerald-300">#{rc.ticketNumber}</span>
                    <span className="text-[10px] text-amber-300 font-black truncate">{rc.branchName}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{rc.receivedAt}</span>
                  </div>
                  <div className="text-[11px] text-slate-200 truncate">
                    {rc.customerName} • {rc.specialistName} • الكاشير: <strong className="text-sky-300">{rc.cashierName}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono font-black text-emerald-400 text-xs">{rc.finalAmount} ج</span>
                  <button
                    type="button"
                    onClick={() => openFullReceiptModal(rc)}
                    className="py-1 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] cursor-pointer"
                    title="معاينة الشيك بالتفصيل الكامل داخل اللوحة"
                  >
                    عرض الشيك كامل 🧾
                  </button>
                  <Link
                    href={`/receipt?ticket=${encodeURIComponent(rc.ticketNumber)}`}
                    target="_blank"
                    className="p-1 rounded-lg bg-white/10 hover:bg-white/20 text-emerald-200 text-[10px] font-black"
                    title="فتح رابط الريسيت في تبويب مستقل"
                  >
                    ↗
                  </Link>
                  <button
                    type="button"
                    onClick={() => setLiveReceiptAlerts((prev) => prev.filter((x) => x.id !== rc.id))}
                    className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-400 cursor-pointer"
                    title="إخفاء"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          2. TOP HEADER
         ───────────────────────────────────────────────────────────── */}
      <header
        className={`px-4 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-40 backdrop-blur-md border-b transition-colors duration-300 ${
          isWomenTheme
            ? "bg-[#150612]/95 border-rose-500/35 shadow-lg shadow-rose-950/20"
            : "bg-[#0f0f16]/95 border-amber-500/30 shadow-lg shadow-black/40"
        }`}
      >
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-2xl overflow-hidden border-2 shadow-md bg-black shrink-0 transition-transform hover:scale-105 ${
              isWomenTheme
                ? "border-rose-400 shadow-rose-500/30 ring-2 ring-pink-500/20"
                : "border-amber-400 shadow-amber-500/20"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                isWomenTheme
                  ? "/hammam-logo.jpg"
                  : isMenTheme
                  ? "/dakn-logo.jpg"
                  : (settingsForm.logoUrl || "/dakn-logo.jpg")
              }
              alt="Logo"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className={`text-sm sm:text-base font-black ${isWomenTheme ? "text-rose-300" : "text-amber-400"}`}>
                {isWomenTheme
                  ? "لوحة إدارة فرع حمام الباشا VIP (صالون وسبا حريمي) 🧖‍♀️✨"
                  : isMenTheme
                  ? "لوحة إدارة فرع صالون دقن الباشا VIP (صالون حلاقة رجالي) 💈👑"
                  : "لوحة إدارة مجموعة صالونات وسبا الباشا VIP (المركزية) 👑"}
              </h2>
              <span
                className={`py-0.5 px-2 rounded-full text-[10px] font-black border ${
                  isWomenTheme
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                }`}
              >
                {currentUser?.username === "maestro"
                  ? "المطور والمالك الأساسي (Maestro) 👑"
                  : currentUser?.role === "owner" || currentUser?.role === "general_manager"
                  ? "المدير العام والمالك 🏢👑"
                  : isWomenTheme
                  ? "مديرة الفرع 🧖‍♀️"
                  : "مدير الفرع 💈"}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-bold">
              مرحباً بك، أ / {currentUser?.name}
            </p>
          </div>
        </div>

        {/* Top Controls: Branch Switch (Owner/GM Only) or Locked Branch Badge (Managers), Kill Switch, POS, QR, Logout */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <PwaInstallButton variant="compact" />
          {/* Branch Control (Owner, GM & Operations Managers for Dakn + Hammam) */}
          {canSwitchBranches ? (
            <select
              value={activeBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className={`py-1.5 px-3 rounded-xl bg-[#181822] border text-xs font-black focus:outline-none transition ${
                isNewSkinTheme
                  ? "border-teal-500/40 text-teal-300 focus:border-teal-400"
                  : isWomenTheme
                  ? "border-rose-500/40 text-rose-300 focus:border-rose-400"
                  : "border-amber-500/40 text-amber-300 focus:border-amber-400"
              }`}
            >
              <option value="ALL">
                {isOpsManager ? "🏢 فرعي دقن الباشا وحمام الباشا معاً" : "🏢 إجمالي كل الفروع (المركزية)"}
              </option>
              {visibleBranchesForSwitcher.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : (
            <div
              className={`py-1.5 px-3 rounded-xl border text-xs font-black flex items-center gap-1.5 shadow-md ${
                isNewSkinTheme
                  ? "bg-teal-500/15 border-teal-500/40 text-teal-300 shadow-teal-950/30"
                  : isWomenTheme
                  ? "bg-rose-500/15 border-rose-500/40 text-rose-300 shadow-rose-950/30"
                  : "bg-amber-500/15 border-amber-500/40 text-amber-300 shadow-amber-950/30"
              }`}
              title="فرعك المصرح به حصرياً - غير متاح تبديل الفرع"
            >
              <Lock className={`w-3.5 h-3.5 ${isNewSkinTheme ? "text-teal-400" : isWomenTheme ? "text-rose-400" : "text-amber-400"}`} />
              <span>{branches.find((b) => b.id === activeBranchId)?.name || currentUser?.branch?.name || "فرعك المعتمد"}</span>
              <span className="text-[10px] opacity-75">(فرعك المصرح به 🔒)</span>
            </div>
          )}

          {/* Master Kill Switch Toggle Button (Maestro Power) */}
          {currentUser?.role === "owner" && (
            <button
              onClick={handleToggleKillSwitch}
              className={`py-1.5 px-3 rounded-xl text-xs font-black transition flex items-center gap-1.5 border ${
                settings?.systemLocked
                  ? "bg-rose-600 text-white border-rose-400 animate-pulse"
                  : "bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
              }`}
              title="التحكم الأمني في قفل النظام بالكامل"
            >
              {settings?.systemLocked ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>النظام مغلق 🔒</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>النظام مفعّل 🔓</span>
                </>
              )}
            </button>
          )}

          {/* POS Shortcut (Visible on both Mobile & Desktop; carries selected branch for immediate switch) */}
          <Link
            href={activeBranchId && activeBranchId !== "ALL" ? `/pos?branchId=${encodeURIComponent(activeBranchId)}` : "/pos"}
            className={`py-1.5 px-3 rounded-xl font-black text-xs transition inline-flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0 ${
              isWomenTheme
                ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/20"
                : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20"
            }`}
          >
            <span>نقطة البيع POS 💰</span>
          </Link>

          {/* Quick Printer Diagnostics Button */}
          <button
            onClick={() => setShowPrinterDiagnosticsModal(true)}
            className={`py-1.5 px-3 rounded-xl border text-xs font-black transition flex items-center gap-1.5 shadow-md cursor-pointer ${
              isWomenTheme
                ? "bg-slate-900 hover:bg-slate-800 text-rose-300 border-rose-500/30"
                : "bg-slate-900 hover:bg-slate-800 text-amber-300 border-amber-500/30"
            }`}
            title="مركز الفحص الذكي وإدارة طابعات الفواتير والـ POS"
          >
            <Printer className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">فاحص الطابعة 🖨️</span>
          </button>

          {/* Live Receipts Notification Bell & Drawer */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowReceiptBellDropdown((prev) => !prev)}
              className={`relative p-2 rounded-xl border transition cursor-pointer flex items-center gap-1.5 text-xs font-black ${
                liveReceiptAlerts.length > 0
                  ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200 animate-pulse"
                  : "bg-white/5 border-white/10 hover:bg-white/10 text-slate-200"
              }`}
              title="سجل إشعارات الشيكات والريسيتات المحصلة لحظياً"
            >
              {liveReceiptAlerts.length > 0 ? (
                <BellRing className="w-4 h-4 text-emerald-300" />
              ) : (
                <Bell className="w-4 h-4 text-amber-300" />
              )}
              <span className="hidden md:inline">الشيكات</span>
              {liveReceiptAlerts.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-black font-mono">
                  {liveReceiptAlerts.length}
                </span>
              )}
            </button>

            {showReceiptBellDropdown && (
              <div className="absolute left-0 top-full mt-2 w-[340px] sm:w-[390px] max-h-[72vh] overflow-y-auto rounded-3xl bg-[#11131d] border border-emerald-500/35 shadow-2xl p-3.5 z-50 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <div className="font-black text-emerald-300 flex items-center gap-1.5">
                    <Receipt className="w-4 h-4" />
                    <span>إشعارات وسجل الريسيتات المحصلة</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {liveReceiptAlerts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setLiveReceiptAlerts([])}
                        className="text-[10px] text-slate-400 hover:text-white font-bold cursor-pointer"
                      >
                        تصفير الجرس ✓
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowReceiptBellDropdown(false)}
                      className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-400 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {liveReceiptAlerts.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-black text-emerald-400 uppercase">
                      🔔 شيكات جديدة ({liveReceiptAlerts.length})
                    </div>
                    {liveReceiptAlerts.map((rc) => (
                      <button
                        key={`bell-new-${rc.id}`}
                        type="button"
                        onClick={() => openFullReceiptModal(rc)}
                        className="w-full text-right p-2.5 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-between gap-2 cursor-pointer transition"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-black text-emerald-300">#{rc.ticketNumber}</span>
                            <span className="text-[10px] text-amber-300 font-bold truncate">{rc.branchName}</span>
                          </div>
                          <div className="text-[11px] text-slate-300 truncate">
                            {rc.customerName} • {rc.specialistName} • كاشير: {rc.cashierName}
                          </div>
                        </div>
                        <div className="text-left shrink-0">
                          <div className="font-mono font-black text-emerald-300">{rc.finalAmount} ج.م</div>
                          <div className="text-[10px] text-emerald-200 font-bold">عرض الشيك 🧾</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[10px] font-black text-slate-400">
                    أحدث الشيكات المحصلة بالنظام:
                  </div>
                  {tickets.filter((t) => t.status === "COMPLETED").slice(0, 10).length === 0 ? (
                    <div className="py-6 text-center text-slate-500 text-[11px]">
                      لا توجد شيكات محصلة مسجلة حالياً
                    </div>
                  ) : (
                    tickets
                      .filter((t) => t.status === "COMPLETED")
                      .slice(0, 10)
                      .map((t) => (
                        <button
                          key={`bell-hist-${t.id}`}
                          type="button"
                          onClick={() => openFullReceiptModal(t)}
                          className="w-full text-right p-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 flex items-center justify-between gap-2 cursor-pointer transition"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-black text-amber-300">#{t.ticketNumber}</span>
                              <span className="text-[10px] text-slate-400 truncate">{t.branch?.name || "الفرع"}</span>
                            </div>
                            <div className="text-[11px] text-slate-300 truncate">
                              {t.customerName || "عميل صالون"} • {t.specialist?.name || "مباشر"} • كاشير: {t.cashierName || "الفرع"}
                            </div>
                          </div>
                          <div className="text-left shrink-0">
                            <div className="font-mono font-black text-white">{t.finalAmount} ج.م</div>
                            <div className="text-[10px] text-sky-300 font-bold">عرض كامل 🧾</div>
                          </div>
                        </button>
                      ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Card 2 QR */}
          <button
            onClick={() => setShowQrModal(true)}
            className={`p-2 rounded-xl transition ${
              isWomenTheme
                ? "bg-white/5 hover:bg-rose-500/10 text-rose-300"
                : "bg-white/5 hover:bg-white/10 text-amber-300"
            }`}
            title="كارت الـ 2 QR"
          >
            <QrCode className="w-4 h-4" />
          </button>

          <button
            onClick={loadAllData}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 transition"
            title="تحديث البيانات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleLogout}
            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition text-xs font-bold"
            title="خروج"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ─────────────────────────────────────────────────────────────
          3. NAVIGATION TABS (RESPONSIVE & CLEAN MULTI-ROW WRAP)
         ───────────────────────────────────────────────────────────── */}
      <div
        className={`border-b px-3 sm:px-6 py-2.5 transition-colors duration-300 ${
          isWomenTheme
            ? "bg-[#12050f] border-rose-500/25"
            : "bg-[#0e0e14] border-amber-500/20"
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5 max-w-7xl mx-auto">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isCurrent = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-1.5 px-3 rounded-xl transition flex items-center gap-1.5 text-xs font-bold ${
                  isCurrent
                    ? isWomenTheme
                      ? "bg-gradient-to-r from-rose-500 via-pink-500 to-rose-600 text-white font-black shadow-md shadow-rose-500/30 ring-1 ring-pink-300/50 scale-105"
                      : "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/25 ring-1 ring-amber-400 scale-105"
                    : isWomenTheme
                    ? "text-slate-400 hover:text-rose-200 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/25"
                    : "text-slate-400 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/5"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. MAIN CONTENT AREA
         ───────────────────────────────────────────────────────────── */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* ========================================================
            TAB 1: OVERVIEW & SALES KPIS
           ======================================================== */}
        {activeTab === "overview" && (
          <div className="space-y-6 animate-fade-in">
            {/* Supervisor Cancellation Approval Banner */}
            {(() => {
              const pendingCancelTickets = filteredTickets.filter(
                (t) => t.notes && t.notes.includes("⚠️ [طلب إلغاء معلق للمشرف:") && t.status !== "CANCELLED"
              );
              if (pendingCancelTickets.length === 0) return null;
              return (
                <div className="p-4 sm:p-5 rounded-3xl bg-rose-950/40 border-2 border-rose-500/50 space-y-3 shadow-2xl">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-500/20 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center text-lg font-bold">
                        ⚠️
                      </div>
                      <div>
                        <h4 className="font-black text-rose-200 text-sm">
                          طلبات إلغاء فواتير معلقة بانتظار اعتماد المشرف ({pendingCancelTickets.length}):
                        </h4>
                        <p className="text-[11px] text-slate-300">
                          قام الكاشير بطلب إلغاء أو تعديل الفواتير التالية. الصلاحية حصراً للمشرف العام والمدير للاعتماد أو الرفض.
                        </p>
                      </div>
                    </div>
                    <span className="py-1 px-3 rounded-full bg-rose-500/20 text-rose-300 text-xs font-mono font-bold animate-pulse">
                      {pendingCancelTickets.length} تذكرة معلقة
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {pendingCancelTickets.map((ticket) => {
                      const match = ticket.notes?.match(/⚠️ \[طلب إلغاء معلق للمشرف:\s*(.*?)\s*\]/);
                      const reason = match ? match[1] : "طلب إلغاء من الكاشير";
                      return (
                        <div
                          key={ticket.id}
                          className="p-3.5 rounded-2xl bg-[#14141e] border border-rose-500/30 space-y-2 text-xs flex flex-col justify-between"
                        >
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="font-mono font-black text-amber-400">#{ticket.ticketNumber}</span>
                                <strong className="text-white block pt-0.5 text-sm">{ticket.customerName}</strong>
                                <span className="text-[10px] text-slate-400">
                                  {ticket.branch?.name || "فرع الصالون"} • كرسي #{ticket.chairNumber || "-"}
                                </span>
                              </div>
                              <span className="font-mono font-black text-rose-400 text-base">{ticket.finalAmount} ج.م</span>
                            </div>

                            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-200">
                              <span className="font-bold">السبب المذكور:</span> {reason}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                            <button
                              type="button"
                              disabled={processingCancellationId === ticket.id}
                              onClick={() => handleSupervisorApproveCancel(ticket.id)}
                              className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition shadow cursor-pointer disabled:opacity-50 text-center"
                            >
                              ✓ اعتماد الإلغاء
                            </button>
                            <button
                              type="button"
                              disabled={processingCancellationId === ticket.id}
                              onClick={() => handleSupervisorRejectCancel(ticket.id)}
                              className="flex-1 py-2 px-3 rounded-xl bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/40 font-bold text-xs transition cursor-pointer disabled:opacity-50 text-center"
                            >
                              ✕ رفض الإلغاء
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`p-4 rounded-3xl border space-y-2 transition-colors ${
                isWomenTheme ? "bg-[#180815] border-rose-500/35 shadow-rose-950/30" : "bg-[#14141e] border-amber-500/30"
              }`}>
                <span className="text-xs text-slate-400 font-bold block">إجمالي الإيرادات</span>
                <p className={`text-2xl font-black font-mono ${isWomenTheme ? "text-rose-300" : "text-amber-400"}`}>
                  {totalRevenue.toLocaleString()} ج.م
                </p>
                <span className="text-[10px] text-emerald-400 font-bold">شامل الخدمات والمبيعات</span>
              </div>

              <div className={`p-4 rounded-3xl border space-y-2 transition-colors ${
                isWomenTheme ? "bg-[#180815] border-rose-500/35 shadow-rose-950/30" : "bg-[#14141e] border-amber-500/30"
              }`}>
                <span className="text-xs text-slate-400 font-bold block">
                  {isWomenTheme ? "العميلات المخدومات" : "العملاء المخدومين"}
                </span>
                <p className="text-2xl font-black text-white font-mono">{totalClientsServed}</p>
                <span className={`text-[10px] font-bold ${isWomenTheme ? "text-pink-300" : "text-amber-300"}`}>
                  {isWomenTheme ? "تذاكر سبا ومغربي مكتملة 🧖‍♀️" : "تذاكر حلاقة مكتملة 💈"}
                </span>
              </div>

              <div className={`p-4 rounded-3xl border space-y-2 transition-colors ${
                isWomenTheme ? "bg-[#180815] border-rose-500/35 shadow-rose-950/30" : "bg-[#14141e] border-amber-500/30"
              }`}>
                <span className="text-xs text-slate-400 font-bold block">
                  {isWomenTheme ? "مبيعات مستحضرات السبا" : "مبيعات مستحضرات التجميل"}
                </span>
                <p className="text-2xl font-black text-emerald-400 font-mono">
                  {totalRetailSales.toLocaleString()} ج.م
                </p>
                <span className="text-[10px] text-slate-400 font-bold">
                  {isWomenTheme ? "زيوت، طمي، وصابون بلدي ومخمرية" : "منتجات العناية بالكرسي والكاشير"}
                </span>
              </div>

              <div className={`p-4 rounded-3xl border space-y-2 transition-colors ${
                isWomenTheme ? "bg-[#180815] border-rose-500/35 shadow-rose-950/30" : "bg-[#14141e] border-amber-500/30"
              }`}>
                <span className="text-xs text-slate-400 font-bold block">الحجوزات القادمة</span>
                <p className={`text-2xl font-black font-mono ${isWomenTheme ? "text-pink-300" : "text-amber-300"}`}>
                  {filteredBookings.length}
                </p>
                <span className="text-[10px] text-rose-400 font-bold">
                  {filteredBookings.filter((b) => b.status === "PENDING").length} بانتظار التأكيد
                </span>
              </div>
            </div>

            {/* Quick Links & Shortcuts */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className={`p-5 rounded-3xl border space-y-3 ${
                isWomenTheme ? "bg-[#180815] border-rose-500/30" : "bg-[#12121a] border-white/5"
              }`}>
                <h4 className={`font-black text-sm ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`}>
                  {activeBranchId !== "ALL"
                    ? `📍 بيانات الفرع الحالي (${branches.find((b) => b.id === activeBranchId)?.name || "الفرع"}):`
                    : "📍 فروع مجموعة الباشا المفعّلة:"}
                </h4>
                <div className="space-y-2 text-xs">
                  {branches
                    .filter((b) => activeBranchId === "ALL" || b.id === activeBranchId)
                    .map((b) => (
                      <div key={b.id} className="p-2.5 rounded-xl bg-white/5 border border-white/5 space-y-1">
                        <strong className="text-white block">{b.name}</strong>
                        <p className="text-slate-400 text-[11px]">{b.address}</p>
                        <p className={`font-mono text-[11px] ${isWomenTheme ? "text-rose-300" : "text-amber-300"}`}>
                          هاتف: {b.phone}
                        </p>
                      </div>
                    ))}
                </div>
              </div>

              <div className={`p-5 rounded-3xl border space-y-3 ${
                isWomenTheme ? "bg-[#180815] border-rose-500/30" : "bg-[#12121a] border-white/5"
              }`}>
                <h4 className={`font-black text-sm ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`}>
                  👑 العروض الملكية النشطة:
                </h4>
                <p className="text-xs text-slate-300 font-bold">
                  يوجد حالياً <strong className={`font-mono ${isWomenTheme ? "text-rose-300" : "text-amber-300"}`}>{filteredOffers.length}</strong> عروض وباكدجات
                  مفعّلة على صفحة الحجز، بما فيها باكدجات {isWomenTheme ? "السبا والعرائس والحمام المغربي" : "العرسان والاسترخاء"} بخصومات تصل إلى 46%.
                </p>
                <button
                  onClick={() => setActiveTab("offers")}
                  className={`py-2 px-4 rounded-xl font-black text-xs transition ${
                    isWomenTheme
                      ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/25"
                      : "bg-amber-500 hover:bg-amber-400 text-slate-950"
                  }`}
                >
                  إدارة العروض والباكدجات 👑
                </button>
              </div>

              <div className={`p-5 rounded-3xl border space-y-3 ${
                isWomenTheme ? "bg-[#180815] border-rose-500/30" : "bg-[#12121a] border-white/5"
              }`}>
                <h4 className={`font-black text-sm ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`}>
                  💬 الشات المباشر مع العملاء:
                </h4>
                <p className="text-xs text-slate-300">
                  تواصل فوري ولحظي مع الزبائن للرد على استفسارات المواعيد، عروض {isWomenTheme ? "العرائس والحمام" : "العرسان"} وتعديل الحجوزات.
                </p>
                <button
                  onClick={() => setActiveTab("chat")}
                  className="py-2 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-xs transition flex items-center gap-1.5"
                >
                  <MessageSquare className={`w-3.5 h-3.5 ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`} />
                  <span>فتح نافذة المحادثات 💬</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB: TREASURY, CASH REGISTER & SHIFT HANDOVERS (الخزنة والحسابات وإقفال الوردية)
           ======================================================== */}
        {activeTab === "treasury" && (
          <div className="space-y-6 animate-fade-in">
            {/* Treasury Header & Control Actions */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <span>
                    {isWomenTheme
                      ? "خزنة ودرج حمام الباشا وإقفال الوردية 💰"
                      : isMenTheme
                      ? "خزنة ودرج صالون دقن الباشا وإقفال الوردية 💰"
                      : "الخزنة المركزية وحسابات الفروع وإقفال الورديات 💰"}
                  </span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-mono font-bold border ${
                    isWomenTheme ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                  }`}>
                    مباشر لحظي
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isWomenTheme
                    ? "متابعة إيرادات الحمام المغربي والسبا، مبيعات الزيوت والماسكات، نقدية الدرج، وتسليم الوردية 🌸"
                    : "متابعة شاملة لإيرادات الحلاقة، مبيعات المنتجات، النقدية بالدرج، وسجل تسليم الورديات للمالك 👑"}
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(true)}
                  className="py-2 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition flex items-center gap-1.5 border border-white/10 cursor-pointer shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-400" />
                  <span>تسجيل مصروف / نثريات 🧾</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenAdminCloseShift}
                  className="py-2 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 shadow-lg shadow-emerald-500/20 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>إقفال وتسليم الوردية 🔒</span>
                </button>
              </div>
            </div>

            {/* Period Filter Buttons */}
            <div className="flex items-center gap-1.5 p-1 bg-black/40 rounded-2xl border border-white/10 w-fit flex-wrap">
              {[
                { id: "TODAY", label: "اليوم 📅" },
                { id: "YESTERDAY", label: "أمس ⏪" },
                { id: "WEEK", label: "هذا الأسبوع 📊" },
                { id: "MONTH", label: "هذا الشهر 🗓️" },
                { id: "ALL", label: "كل الفترات ♾️" },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setTreasuryPeriod(p.id)}
                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                    treasuryPeriod === p.id
                      ? "bg-amber-500 text-slate-950 font-black shadow-md"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* 5 Financial Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {/* 1. Total Inflow */}
              <div className="p-4 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-2 relative overflow-hidden shadow-lg">
                <span className="text-xs text-slate-400 font-bold block">إجمالي الإيرادات (Inflow)</span>
                <p className="text-2xl font-black text-amber-400 font-mono">
                  {(treasurySummary?.totalRevenue || 0).toLocaleString()} ج.م
                </p>
                <div className="text-[10px] text-slate-400 space-y-0.5 pt-1 border-t border-white/5 font-medium">
                  <div className="flex justify-between">
                    <span>حلاقة وبكجات:</span>
                    <span className="text-amber-300 font-mono font-bold">{treasurySummary?.servicesRevenue || 0} ج</span>
                  </div>
                  <div className="flex justify-between">
                    <span>مبيعات منتجات:</span>
                    <span className="text-cyan-300 font-mono font-bold">{treasurySummary?.retailRevenue || 0} ج</span>
                  </div>
                  {treasurySummary?.tipsTotal > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>إكراميات Tips:</span>
                      <span className="font-mono font-bold">+{treasurySummary.tipsTotal} ج</span>
                    </div>
                  )}
                </div>
              </div>

              {/* 2. Cash Collected */}
              <div className="p-4 rounded-3xl bg-[#14141e] border border-emerald-500/30 space-y-2 relative overflow-hidden shadow-lg">
                <span className="text-xs text-slate-400 font-bold block">النقدية الكاش المحصلة</span>
                <p className="text-2xl font-black text-emerald-400 font-mono">
                  {(treasurySummary?.cashRevenue || 0).toLocaleString()} ج.م
                </p>
                <span className="text-[10px] text-emerald-300 font-bold block pt-1 border-t border-white/5">
                  💵 المقبوض نقداً بالدرج
                </span>
              </div>

              {/* 3. Electronic Payments */}
              <div className="p-4 rounded-3xl bg-[#14141e] border border-sky-500/30 space-y-2 relative overflow-hidden shadow-lg">
                <span className="text-xs text-slate-400 font-bold block">الدفع الإلكتروني (فيزا/محافظ)</span>
                <p className="text-2xl font-black text-sky-400 font-mono">
                  {(
                    (treasurySummary?.visaRevenue || 0) +
                    (treasurySummary?.instapayRevenue || 0) +
                    (treasurySummary?.vodafoneRevenue || 0)
                  ).toLocaleString()}{" "}
                  ج.م
                </p>
                <div className="text-[10px] text-slate-400 space-y-0.5 pt-1 border-t border-white/5 font-medium">
                  <div className="flex justify-between">
                    <span>فيزا 💳:</span>
                    <span className="text-sky-300 font-mono">{treasurySummary?.visaRevenue || 0} ج</span>
                  </div>
                  <div className="flex justify-between">
                    <span>انستاباي 📱:</span>
                    <span className="text-purple-300 font-mono">{treasurySummary?.instapayRevenue || 0} ج</span>
                  </div>
                  <div className="flex justify-between">
                    <span>فودافون كاش 🔴:</span>
                    <span className="text-rose-300 font-mono">{treasurySummary?.vodafoneRevenue || 0} ج</span>
                  </div>
                </div>
              </div>

              {/* 4. Outflows: Advances, Salaries & Expenses */}
              <div className="p-4 rounded-3xl bg-[#14141e] border border-rose-500/30 space-y-2 relative overflow-hidden shadow-lg">
                <span className="text-xs text-slate-400 font-bold block">المسحوبات والمصروفات</span>
                <p className="text-2xl font-black text-rose-400 font-mono">
                  {(
                    (treasurySummary?.specialistPayouts || 0) +
                    (treasurySummary?.specialistAdvances || 0) +
                    (treasurySummary?.generalExpenses || 0)
                  ).toLocaleString()}{" "}
                  ج.م
                </p>
                <div className="text-[10px] text-slate-400 space-y-0.5 pt-1 border-t border-white/5 font-medium">
                  <div className="flex justify-between">
                    <span>سلف متخصصين:</span>
                    <span className="text-rose-300 font-mono">{treasurySummary?.specialistAdvances || 0} ج</span>
                  </div>
                  <div className="flex justify-between">
                    <span>أجور ومستحقات:</span>
                    <span className="text-amber-300 font-mono">{treasurySummary?.specialistPayouts || 0} ج</span>
                  </div>
                  <div className="flex justify-between">
                    <span>نثريات وخامات:</span>
                    <span className="text-slate-300 font-mono">{treasurySummary?.generalExpenses || 0} ج</span>
                  </div>
                </div>
              </div>

              {/* 5. Net Cash In Drawer */}
              <div className="p-4 rounded-3xl bg-gradient-to-b from-amber-500/20 via-[#14141e] to-[#101018] border-2 border-amber-400 space-y-2 relative overflow-hidden shadow-2xl">
                <span className="text-xs text-amber-300 font-black block">صافي النقدية بالدرج (العهدة)</span>
                <p className="text-2xl font-black text-amber-300 font-mono">
                  {(treasurySummary?.netCashInDrawer || 0).toLocaleString()} ج.م
                </p>
                <span className="text-[10px] text-slate-300 font-bold block pt-1 border-t border-amber-500/20">
                  🪙 المطلوب تسليمه عند الإقفال
                </span>
              </div>
            </div>

            {/* Split Sections: 1. Live Financial Transactions / 2. Closed Shifts Handover Register */}
            <div className="space-y-6">
              {/* SECTION A: Real-Time Financial Ledger */}
              <div className="p-5 rounded-3xl bg-[#14141e] border border-amber-500/25 space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <span>سجل حركات الخزينة والإيرادات اللحظية 📑</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-white/5 text-amber-300 font-mono font-bold">
                        {treasuryTransactions.length} حركة مسجلة
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      كل إيراد حلاقة، مبيعات منتجات، سلفة أجور، ومصروف نثريات مسجل بالوقت وطريقة الدفع
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400">
                        <th className="py-2.5 px-3">التاريخ والوقت</th>
                        <th className="py-2.5 px-3">نوع الحركة</th>
                        <th className="py-2.5 px-3">البيان والتفاصيل</th>
                        <th className="py-2.5 px-3">الفرع</th>
                        <th className="py-2.5 px-3">طريقة الدفع</th>
                        <th className="py-2.5 px-3 font-mono">المبلغ</th>
                        <th className="py-2.5 px-3">المسجل بواسطة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {treasuryTransactions.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-8 text-center text-slate-500 font-bold">
                            لا توجد حركات مالية مسجلة خلال هذه الفترة
                          </td>
                        </tr>
                      ) : (
                        treasuryTransactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-white/5 transition">
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                              {new Date(tx.date).toLocaleDateString("ar-EG", {
                                month: "numeric",
                                day: "numeric",
                              })}{" "}
                              •{" "}
                              {new Date(tx.date).toLocaleTimeString("ar-EG", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                  tx.type === "INCOME_TICKET"
                                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                    : tx.type === "SALARY_PAYOUT"
                                    ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                    : tx.type === "ADVANCE_WITHDRAWAL"
                                    ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                    : "bg-purple-500/15 text-purple-300 border-purple-500/30"
                                }`}
                              >
                                {tx.badge}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-bold text-white max-w-xs truncate">
                              {tx.title}
                              {tx.details?.retailTotal > 0 && (
                                <span className="text-[10px] text-cyan-300 block font-normal">
                                  منها منتجات: {tx.details.retailTotal} ج.م • حلاقة: {tx.details.servicesTotal} ج.م
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-slate-400 text-[11px] whitespace-nowrap">
                              {tx.branchName || "الصالون العام"}
                            </td>
                            <td className="py-3 px-3 font-bold text-[11px] whitespace-nowrap">
                              {tx.paymentMethod === "CASH" && "💵 كاش نقدي"}
                              {tx.paymentMethod === "CARD" && "💳 فيزا / ماستر"}
                              {tx.paymentMethod === "INSTAPAY" && "📱 انستاباي"}
                              {tx.paymentMethod === "VODAFONE_CASH" && "🔴 فودافون كاش"}
                            </td>
                            <td className="py-3 px-3 font-mono font-black text-sm whitespace-nowrap">
                              <span className={tx.isCredit ? "text-emerald-400" : "text-rose-400"}>
                                {tx.isCredit ? "+" : "-"}
                                {tx.amount.toLocaleString()} ج.م
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-400 text-[11px] whitespace-nowrap">
                              {tx.recordedBy}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* SECTION A2: Issued Checks Review, Edit & Refund (Big Four Only) */}
              <div className="p-5 rounded-3xl bg-[#14141e] border border-rose-500/25 shadow-xl">
                <TicketManagePanel
                  currentUser={currentUser}
                  branchId={activeBranchId}
                  specialists={specialists}
                  services={services}
                  products={products}
                  onRefreshParent={() => loadAllData()}
                  onNotify={(type, msg) => showToast(type, msg)}
                  onViewReceipt={(t) => openFullReceiptModal(t)}
                />
              </div>

              {/* SECTION B: Closed Shifts & Cash Handover Archive (مين استلم الفلوس) */}
              <div className="p-5 rounded-3xl bg-[#14141e] border border-amber-500/25 space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <div>
                    <h4 className="text-sm font-black text-white flex items-center gap-2">
                      <span>سجل إقفال الورديات وتسليم النقدية 🔒 (مين استلم الفلوس)</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/30">
                        {shifts.length} وردية مقفلة
                      </span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      بيان رسمي معتمد بكل وردية أقفلت، المبالغ المسلمة، واسم الشخص الذي استلم النقدية باليد
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400">
                        <th className="py-2.5 px-3">رقم الوردية</th>
                        <th className="py-2.5 px-3">الفرع والكاشير</th>
                        <th className="py-2.5 px-3">وقت الإقفال</th>
                        <th className="py-2.5 px-3 font-mono">الحلاقة والمنتجات</th>
                        <th className="py-2.5 px-3 font-mono">الكاش المتوقع</th>
                        <th className="py-2.5 px-3 font-mono">الكاش الفعلي</th>
                        <th className="py-2.5 px-3 font-mono">الفارق</th>
                        <th className="py-2.5 px-3">تم تسليم النقدية إلى</th>
                        <th className="py-2.5 px-3">الملاحظات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {shifts.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-500 font-bold">
                            لا توجد ورديات مقفلة ومسلمة حتى الآن
                          </td>
                        </tr>
                      ) : (
                        shifts.map((s) => (
                          <tr key={s.id} className="hover:bg-white/5 transition">
                            <td className="py-3 px-3 font-mono font-black text-amber-300 whitespace-nowrap">
                              #{s.shiftNumber}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="font-bold text-white block">{s.cashierName}</span>
                              <span className="text-[10px] text-slate-400">{s.branch?.name}</span>
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                              {s.closedAt
                                ? new Date(s.closedAt).toLocaleDateString("ar-EG") +
                                  " • " +
                                  new Date(s.closedAt).toLocaleTimeString("ar-EG", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })
                                : "مفتوحة حالياً 🟢"}
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-300 text-[11px] whitespace-nowrap">
                              حلاقة: {s.servicesTotal} ج | منتجات: {s.retailTotal} ج
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-300 font-bold whitespace-nowrap">
                              {s.expectedCash} ج.م
                            </td>
                            <td className="py-3 px-3 font-mono font-black text-amber-400 whitespace-nowrap">
                              {s.actualCash} ج.م
                            </td>
                            <td className="py-3 px-3 font-mono font-bold whitespace-nowrap">
                              {s.difference === 0 ? (
                                <span className="text-emerald-400">متطابق ✅</span>
                              ) : s.difference < 0 ? (
                                <span className="text-rose-400">عجز: {s.difference} ج</span>
                              ) : (
                                <span className="text-emerald-300">زيادة: +{s.difference} ج</span>
                              )}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span className="px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 font-black text-xs inline-block">
                                👑 {s.handedTo || "أ/ حمزة عباس (المايسترو)"}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-400 text-[11px] max-w-xs truncate">
                              {s.notes || "تم التسليم بالكامل دون ملاحظات"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 2: BOOKINGS & APPOINTMENTS (WITH DIRECT ACTIONS & CONFIRMATION)
           ======================================================== */}
        {activeTab === "bookings" && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">جدول الحجوزات والمواعيد</h3>
                <p className="text-xs text-slate-400">
                  تأكيد مواعيد الحجز الجديدة، بدء الجلسة على الكرسي، أو التواصل المباشر مع العميل 📅
                </p>
              </div>

              {/* Status Filter + New Booking for Big Four / Managers */}
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {(isBigFourRole(currentUser?.role) ||
                  currentUser?.role === "manager" ||
                  currentUser?.role === "booking_dispatcher") && (
                  <button
                    type="button"
                    onClick={() => setShowAdminNewBookingModal(true)}
                    className="py-1.5 px-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:brightness-110 text-slate-950 font-black flex items-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة حجز لعميل 📅</span>
                  </button>
                )}
                <div className="flex items-center gap-1.5 overflow-x-auto">
                {["ALL", "PENDING", "CONFIRMED", "IN_CHAIR", "COMPLETED", "CANCELLED"].map((st) => (
                  <button
                    key={st}
                    onClick={() => setBookingFilterStatus(st)}
                    className={`py-1.5 px-3 rounded-xl font-bold transition whitespace-nowrap ${
                      bookingFilterStatus === st
                        ? "bg-amber-500 text-slate-950 font-black"
                        : "bg-white/5 hover:bg-white/10 text-slate-400"
                    }`}
                  >
                    {st === "ALL" && "الكل"}
                    {st === "PENDING" && "بانتظار التأكيد 🔔"}
                    {st === "CONFIRMED" && "مؤكد ✅"}
                    {st === "IN_CHAIR" && "على الكرسي 💺"}
                    {st === "COMPLETED" && "مكتمل 🏆"}
                    {st === "CANCELLED" && "ملغي ❌"}
                  </button>
                ))}
                </div>
              </div>
            </div>

            {/* Booking Watchdog Radar (Upcoming & Overdue Alerts) */}
            {(watchdogAlerts.upcomingAlerts.length > 0 || watchdogAlerts.overdueAlerts.length > 0) && (
              <div className="p-4 rounded-3xl bg-gradient-to-r from-rose-500/15 via-amber-500/10 to-rose-500/15 border-2 border-rose-500/45 shadow-lg space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-black text-rose-300">
                    <Bell className="w-4 h-4 animate-bounce text-amber-400" />
                    <span>
                      🚨 رادار المواعيد والتنبيهات ({watchdogAlerts.upcomingAlerts.length} قادم خلال{" "}
                      {watchdogAlerts.reminderLeadMinutes}د • {watchdogAlerts.overdueAlerts.length} متأخر / فائت)
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {watchdogAlerts.upcomingAlerts.map((al) => (
                    <div
                      key={`adm-up-${al.id}`}
                      className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-black text-amber-300 block">
                          ⏰ يقترب خلال {al.diffMinutes ?? 15} دقيقة • #{al.bookingNumber}
                        </span>
                        <span className="text-white font-bold block">
                          {al.customerName} ({al.customerPhone}) — {al.timeSlot}
                          {al.specialistName ? ` • ✂️ ${al.specialistName}` : " • ⚡ أول كرسي"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {al.customerPhone && (
                          <a
                            href={`tel:${al.customerPhone}`}
                            className="py-1 px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[11px]"
                          >
                            📞 اتصال
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const found = bookings.find((b) => b.id === al.id) || al;
                            setSelectedBookingDetails(found);
                          }}
                          className="py-1 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer"
                        >
                          التفاصيل 🔍
                        </button>
                      </div>
                    </div>
                  ))}

                  {watchdogAlerts.overdueAlerts.map((al) => (
                    <div
                      key={`adm-ov-${al.id}`}
                      className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/45 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-black text-rose-300 block">
                          {al.isPastDay
                            ? `⚠️ موعد فائت من يوم (${al.bookingDate}) لم يُغلق`
                            : `⏳ تأخر +5د عن موعد (${al.timeSlot})${al.chairsBusy ? " • الكراسي مشغولة" : ""}`}
                          {" "}• #{al.bookingNumber}
                        </span>
                        <span className="text-white font-bold block">
                          {al.customerName} ({al.customerPhone}) — {al.branchName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {al.customerPhone && (
                          <a
                            href={`tel:${al.customerPhone}`}
                            className="py-1 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-[11px]"
                          >
                            📞 اتصال
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSpecialBookingAction(al.id, "NOTIFY_LATE")}
                          className="py-1 px-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-[11px] cursor-pointer"
                        >
                          ⏳ تنبيه العميل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSpecialBookingAction(al.id, "LATE_FIRST_AVAILABLE")}
                          className="py-1 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer"
                        >
                          ⚡ ترحيل لأول كرسي
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const found = bookings.find((b) => b.id === al.id);
                            if (found) handleOpenRescheduleModal(found);
                          }}
                          className="py-1 px-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 font-bold text-[11px] cursor-pointer"
                        >
                          ⏱️ تأجيل
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateBookingStatus(al.id, "CANCELLED")}
                          className="py-1 px-2 rounded-xl bg-rose-900/60 hover:bg-rose-800 text-rose-100 font-bold text-[11px] cursor-pointer"
                        >
                          إلغاء ❌
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
                    <th className="p-3.5">رقم الحجز</th>
                    <th className="p-3.5">العميل</th>
                    <th className="p-3.5">الفرع</th>
                    <th className="p-3.5">الخدمات المطلوبة</th>
                    <th className="p-3.5">المتخصص</th>
                    <th className="p-3.5">التاريخ والوقت</th>
                    <th className="p-3.5">المبلغ</th>
                    <th className="p-3.5">الحالة</th>
                    <th className="p-3.5 text-center">الإجراءات والتحكم</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredBookings.map((bk) => {
                    const bkServices = parseBookingServices(bk.serviceIds);
                    const timing = computeBookingTiming(
                      bk.bookingDate,
                      bk.timeSlot,
                      watchdogAlerts.reminderLeadMinutes || 15
                    );
                    const isOverdueRow =
                      (bk.status === "PENDING" || bk.status === "CONFIRMED") && timing.isOverdue;
                    const isUpcomingRow =
                      (bk.status === "PENDING" || bk.status === "CONFIRMED") &&
                      timing.isUpcoming15Min &&
                      !isOverdueRow;
                    return (
                    <tr
                      key={bk.id}
                      onClick={() => setSelectedBookingDetails(bk)}
                      className={`hover:bg-white/5 transition cursor-pointer ${
                        isOverdueRow ? "bg-rose-500/10" : isUpcomingRow ? "bg-amber-500/5" : ""
                      }`}
                    >
                      <td className="p-3.5 font-mono font-black text-amber-400 whitespace-nowrap">
                        <div>#{bk.bookingNumber}</div>
                        {isOverdueRow && (
                          <span className="mt-1 inline-block py-0.5 px-1.5 rounded-md bg-rose-600 text-white text-[9px] font-sans font-black">
                            {timing.isPastDay ? "⚠️ فائت" : "⏳ متأخر +5د"}
                          </span>
                        )}
                        {isUpcomingRow && (
                          <span className="mt-1 inline-block py-0.5 px-1.5 rounded-md bg-amber-500 text-slate-950 text-[9px] font-sans font-black">
                            ⏰ بعد {timing.diffMinutes ?? 15} د
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-bold text-white">
                        {bk.customer?.name}
                        <span className="block text-[10px] text-slate-400 font-mono">
                          {bk.customer?.phone}
                        </span>
                        {bk.createdByName && (
                          <span className="mt-0.5 inline-block py-0.5 px-1.5 rounded bg-amber-500/15 border border-amber-500/30 text-[9px] text-amber-300 font-bold">
                            👤 حجز: {bk.createdByName}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5">{bk.branch?.name}</td>
                      <td className="p-3.5 max-w-[220px]">
                        {bkServices.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {bkServices.slice(0, 2).map((s: any, idx: number) => (
                              <span
                                key={`${bk.id}-svc-${idx}`}
                                className="py-0.5 px-2 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-200 text-[10px] font-bold"
                              >
                                {s.nameAr || s.name || "خدمة"}
                              </span>
                            ))}
                            {bkServices.length > 2 && (
                              <span className="py-0.5 px-1.5 rounded-lg bg-white/10 text-slate-300 text-[10px] font-bold">
                                +{bkServices.length - 2} أخرى
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-500">خدمة عامة</span>
                        )}
                        {bk.notes && (
                          <span className="block text-[10px] text-slate-400 truncate mt-0.5">
                            📝 {bk.notes}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-amber-300 font-bold">
                        {bk.specialist?.name || "أي متخصص متاح"}
                      </td>
                      <td className="p-3.5 font-mono whitespace-nowrap">
                        {bk.bookingDate} • {bk.timeSlot}
                      </td>
                      <td className="p-3.5 font-mono font-bold text-white whitespace-nowrap">{bk.totalAmount} ج</td>
                      <td className="p-3.5">
                        <span
                          className={`py-0.5 px-2.5 rounded-full text-[10px] font-black border whitespace-nowrap ${
                            bk.status === "PENDING"
                              ? "bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse"
                              : bk.status === "CONFIRMED"
                              ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              : bk.status === "IN_CHAIR"
                              ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                              : bk.status === "WAITING_LOUNGE"
                              ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                              : bk.status === "COMPLETED"
                              ? "bg-blue-500/20 text-blue-300 border-blue-500/40"
                              : "bg-slate-500/20 text-slate-400 border-slate-500/40"
                          }`}
                        >
                          {bk.status === "PENDING" && "بانتظار التأكيد 🔔"}
                          {bk.status === "CONFIRMED" && "مؤكد ✅"}
                          {bk.status === "IN_CHAIR" && "على الكرسي 💺"}
                          {bk.status === "WAITING_LOUNGE" && "صالة الانتظار 🛋️"}
                          {bk.status === "COMPLETED" && "مكتمل 🏆"}
                          {bk.status === "CANCELLED" && "ملغي ❌"}
                          {bk.status === "NO_SHOW" && "لم يحضر ⚠️"}
                        </span>
                      </td>
                      <td className="p-3.5" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setSelectedBookingDetails(bk)}
                            className="py-1 px-2.5 rounded-lg bg-white/10 hover:bg-amber-500/20 text-white hover:text-amber-300 border border-white/15 text-[10px] font-black transition flex items-center gap-1 cursor-pointer"
                            title="عرض كافة تفاصيل الحجز والخدمات والإشعارات"
                          >
                            <Eye className="w-3 h-3" />
                            <span>التفاصيل</span>
                          </button>

                          {isOverdueRow && (
                            <button
                              type="button"
                              onClick={() => handleSpecialBookingAction(bk.id, "NOTIFY_LATE")}
                              className="py-1 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-500/40 text-[10px] font-black transition cursor-pointer"
                              title="إرسال تنبيه تأخر للعميل (إشعار + شات)"
                            >
                              ⏳ تنبيه تأخر
                            </button>
                          )}
                          {bk.status === "PENDING" && (
                            <>
                              <button
                                onClick={() => handleUpdateBookingStatus(bk.id, "CONFIRMED")}
                                className="py-1 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] transition flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>تأكيد الموعد ✅</span>
                              </button>
                              <button
                                onClick={() => handleOpenRescheduleModal(bk)}
                                className="py-1 px-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-black text-[10px] transition flex items-center gap-1 cursor-pointer"
                                title="اقتراح أو تعديل موعد بديل للعميل وإشعاره بالشات"
                              >
                                <Clock className="w-3 h-3" />
                                <span>موعد بديل ⏱️</span>
                              </button>
                            </>
                          )}

                          {bk.status === "CONFIRMED" && (
                            <>
                              <button
                                onClick={() => handleUpdateBookingStatus(bk.id, "IN_CHAIR")}
                                className="py-1 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] transition flex items-center gap-1"
                              >
                                <Scissors className="w-3 h-3" />
                                <span>بدء بالكرسي 💺</span>
                              </button>
                              <button
                                onClick={() => handleOpenRescheduleModal(bk)}
                                className="py-1 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-sky-300 border border-sky-500/30 text-[10px] font-bold transition flex items-center gap-1 cursor-pointer"
                                title="تعديل وقت الموعد بناءً على طلب العميل"
                              >
                                <Clock className="w-3 h-3" />
                                <span>تعديل الموعد ⏱️</span>
                              </button>
                            </>
                          )}

                          {bk.status === "IN_CHAIR" && (
                            <button
                              onClick={() => handleUpdateBookingStatus(bk.id, "COMPLETED")}
                              className="py-1 px-2.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white font-black text-[10px] transition"
                            >
                              اكتمل 🏆
                            </button>
                          )}

                          <button
                            onClick={() => handleOpenChatFromBooking(bk)}
                            className="py-1 px-2 rounded-lg bg-white/5 hover:bg-amber-500/20 text-amber-300 border border-amber-500/20 text-[10px] font-bold transition flex items-center gap-1"
                            title="محادثة العميل"
                          >
                            <MessageSquare className="w-3 h-3" />
                            <span>شات 💬</span>
                          </button>

                          {bk.status !== "CANCELLED" && bk.status !== "COMPLETED" && (
                            <button
                              onClick={() => handleUpdateBookingStatus(bk.id, "CANCELLED")}
                              className="py-1 px-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-[10px] font-bold transition"
                              title="إلغاء الموعد"
                            >
                              إلغاء ❌
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 3: ROYAL OFFERS & PACKAGES (DYNAMIC FLYERS MANAGEMENT)
           ======================================================== */}
        {activeTab === "offers" && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">
                  {isWomenTheme
                    ? "عروض وباكدجات حمام الباشا والسبا النسائي (White Friday & VIP) 🧖‍♀️✨"
                    : isMenTheme
                    ? "عروض وباكدجات صالون دقن الباشا الملكية (White Friday & VIP) 💈👑"
                    : "العروض والباكدجات الملكية الحصرية (كافة الفروع)"}
                </h3>
                <p className="text-xs text-slate-400">
                  {isWomenTheme
                    ? "إدارة عروض الحمام المغربي، السويت، الهيدروفيشل، وباقات العرائس المعلنة على صفحة الحجز 🌸"
                    : "إدارة العروض المعلنة على صفحة الحجز، باكدجات العرسان والعناية، والخصومات والأسعار 👑"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowCrossBranchPackages((prev) => !prev)}
                  className={`py-2.5 px-4 rounded-2xl font-black text-xs transition flex items-center gap-1.5 shadow-md cursor-pointer border ${
                    showCrossBranchPackages
                      ? "bg-purple-500 text-white border-purple-400 shadow-purple-500/30"
                      : "bg-purple-500/15 hover:bg-purple-500/25 text-purple-200 border-purple-500/40"
                  }`}
                >
                  <Layers className="w-4 h-4" />
                  <span>
                    {showCrossBranchPackages
                      ? "عرض جميع العروض العادية ↩"
                      : `🎁 باكدجات مشتركة بين الفروع (${offers.filter((o) => o.isCrossBranch).length})`}
                  </span>
                </button>

                <button
                  onClick={handleOpenCreateOffer}
                  className={`py-2.5 px-4 rounded-2xl font-black text-xs transition flex items-center gap-1.5 shadow-md shrink-0 cursor-pointer ${
                    isWomenTheme
                      ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/25"
                      : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20"
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>{isWomenTheme ? "إضافة عرض سبا جديد 🧖‍♀️" : "إضافة عرض جديد 👑"}</span>
                </button>
              </div>
            </div>

            {showCrossBranchPackages ? (
              <CrossBranchPackagesPanel
                currentUser={currentUser}
                branches={branches}
                specialists={specialists}
                showToast={showToast}
                onRefreshParent={() => loadAllData()}
              />
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredOffers.map((offer) => {
                let featuresList: string[] = [];
                try {
                  featuresList = JSON.parse(offer.features || "[]");
                } catch {
                  featuresList = [];
                }

                return (
                  <div
                    key={offer.id}
                    className="rounded-3xl bg-[#14141e] border-2 border-amber-500/30 overflow-hidden flex flex-col shadow-xl group hover:border-amber-400 transition"
                  >
                    {/* Flyer Banner Preview */}
                    <div className="relative h-48 w-full bg-black overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={offer.image || "/offers/offer-vip-1000.jpg"}
                        alt={offer.titleAr}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

                      {offer.badge && (
                        <span className="absolute top-3 right-3 py-1 px-3 rounded-full bg-amber-500 text-slate-950 font-black text-[11px] shadow-lg">
                          {offer.badge}
                        </span>
                      )}

                      <span
                        className={`absolute top-3 left-3 py-1 px-2.5 rounded-full text-[10px] font-black ${
                          offer.isActive
                            ? "bg-emerald-500/90 text-slate-950"
                            : "bg-rose-500/90 text-white"
                        }`}
                      >
                        {offer.isActive ? "نشط ومتاح 🟢" : "معطل 🔴"}
                      </span>

                      <div className="absolute bottom-3 right-3 left-3 flex items-end justify-between">
                        <div>
                          <span className="text-[10px] font-bold text-amber-300 block">
                            {offer.branch?.name || "متاح في جميع الفروع 📍"}
                          </span>
                          <h4 className="font-black text-sm text-white drop-shadow-md">
                            {offer.titleAr}
                          </h4>
                        </div>
                        <div className="text-left font-mono">
                          {offer.oldPrice && (
                            <span className="text-xs text-rose-400 line-through block">
                              {offer.oldPrice} ج
                            </span>
                          )}
                          <span className="text-base font-black text-amber-400">
                            {offer.price} ج.م
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Features & Description */}
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      {offer.description && (
                        <p className="text-xs text-slate-300 leading-relaxed font-medium">
                          {offer.description}
                        </p>
                      )}

                      {featuresList.length > 0 && (
                        <ul className="space-y-1 text-[11px] text-slate-300 border-t border-white/5 pt-2">
                          {featuresList.slice(0, 4).map((f, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              <span className="text-amber-400 font-bold">✓</span>
                              <span className="truncate">{f}</span>
                            </li>
                          ))}
                          {featuresList.length > 4 && (
                            <li className="text-[10px] text-amber-400 font-bold">
                              + {featuresList.length - 4} مميزات ملكية أخرى...
                            </li>
                          )}
                        </ul>
                      )}

                      {/* Control Buttons */}
                      <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                        <button
                          onClick={() => handleToggleOfferActive(offer)}
                          className={`py-1.5 px-3 rounded-xl text-[11px] font-bold transition border ${
                            offer.isActive
                              ? "bg-rose-500/10 text-rose-300 border-rose-500/20 hover:bg-rose-500/20"
                              : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/20"
                          }`}
                        >
                          {offer.isActive ? "تعطيل 🚫" : "تفعيل 🟢"}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditOffer(offer)}
                            className="p-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition text-xs font-bold flex items-center gap-1"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>تعديل</span>
                          </button>

                          <button
                            onClick={() => handleDeleteOffer(offer.id)}
                            className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            )}
          </div>
        )}

        {/* ========================================================
            TAB 4: IN-APP LIVE CHAT WITH CUSTOMERS
           ======================================================== */}
        {activeTab === "chat" && (
          <div className="space-y-4 animate-fade-in">
            <div>
              <h3 className="text-base font-black text-white">
                الشات المباشر وتواصل العملاء اللحظي 💬
              </h3>
              <p className="text-xs text-slate-400">
                متابعة استفسارات الزبائن، تأكيد المواعيد، وتنسيق باكدجات العرسان لحظة بلحظة 📱
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-[600px] rounded-3xl border border-amber-500/30 overflow-hidden bg-[#12121a]">
              {/* Left Column: Conversations List */}
              <div className="border-l border-white/10 flex flex-col overflow-hidden bg-[#0e0e14]">
                <div className="p-3.5 border-b border-white/10 bg-black/40">
                  <span className="text-xs font-black text-amber-400">المحادثات النشطة</span>
                </div>

                <div className="flex-1 overflow-y-auto divide-y divide-white/5">
                  {chatConversations.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-500">
                      لا توجد محادثات واردة حتى الآن
                    </div>
                  ) : (
                    chatConversations.map((conv) => {
                      const isSelected = activeChatCustomer?.key === conv.key;
                      return (
                        <div
                          key={conv.key}
                          onClick={() => handleSelectCustomerChat(conv)}
                          className={`p-3.5 cursor-pointer transition flex items-start justify-between gap-2 ${
                            isSelected
                              ? "bg-amber-500/15 border-r-4 border-amber-400"
                              : "hover:bg-white/5"
                          }`}
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h5 className="font-black text-xs text-white truncate">
                                {conv.customerName || "عميل VIP"}
                              </h5>
                              {conv.unreadCount > 0 && (
                                <span className="w-4 h-4 rounded-full bg-rose-600 text-white font-mono text-[9px] font-bold flex items-center justify-center animate-pulse">
                                  {conv.unreadCount}
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-amber-300 font-mono font-bold">
                              {conv.customerPhone || "بدون هاتف"}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate max-w-[180px]">
                              {conv.lastMessage}
                            </p>
                          </div>
                          <span className="text-[9px] text-slate-500 font-mono shrink-0">
                            {new Date(conv.lastTime).toLocaleTimeString("ar-EG", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Right Column: Active Conversation */}
              <div className="md:col-span-2 flex flex-col h-full bg-[#101018]">
                {activeChatCustomer ? (
                  <>
                    {/* Chat Header */}
                    <div className="p-3.5 border-b border-amber-500/30 bg-black/40 flex items-center justify-between">
                      <div>
                        <h4 className="font-black text-sm text-amber-400">
                          {activeChatCustomer.customerName || "عميل VIP"}
                        </h4>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {activeChatCustomer.customerPhone}
                        </p>
                      </div>

                      {/* Quick Reply Chips */}
                      <div className="hidden sm:flex items-center gap-1.5 text-[10px]">
                        <button
                          onClick={() =>
                            handleSendAdminReply(
                              "أهلاً بك يا فندم! تم تأكيد موعدك ونحن بانتظارك في الصالون لتقديم أرقى تجربة ملكية 👑"
                            )
                          }
                          className="py-1 px-2.5 rounded-full bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition"
                        >
                          تأكيد الموعد ✅
                        </button>
                        <button
                          onClick={() =>
                            handleSendAdminReply(
                              "فرع مدينة نصر: 28 شارع مصطفى حمام، متفرع من عباس العقاد، أمام أبو العز السوري مباشرة 📍"
                            )
                          }
                          className="py-1 px-2.5 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition"
                        >
                          عنوان مدينة نصر 📍
                        </button>
                      </div>
                    </div>

                    {/* Chat Messages Body */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#0a0a0f]">
                      {chatMessages.map((m) => {
                        const isSalon = m.sender === "SALON";
                        return (
                          <div
                            key={m.id}
                            className={`flex gap-2 ${isSalon ? "justify-end" : "justify-start"}`}
                          >
                            <div
                              className={`max-w-[75%] rounded-2xl p-3 text-xs space-y-1 shadow-md ${
                                isSalon
                                  ? "bg-amber-500 text-slate-950 font-bold rounded-tl-none"
                                  : "bg-[#181826] border border-amber-500/30 text-slate-200 rounded-tr-none"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <span className={isSalon ? "text-slate-900 font-black" : "text-amber-400 font-bold"}>
                                  {m.senderName}
                                </span>
                                <span className="opacity-70 font-mono text-[9px]">
                                  {new Date(m.createdAt).toLocaleTimeString("ar-EG", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </span>
                              </div>
                              <p className="leading-relaxed whitespace-pre-wrap">{m.message}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Chat Input */}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleSendAdminReply();
                      }}
                      className="p-3 bg-[#12121a] border-t border-amber-500/30 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={chatReplyText}
                        onChange={(e) => setChatReplyText(e.target.value)}
                        placeholder="اكتب رد الصالون المباشر للعميل..."
                        className="flex-1 py-2.5 px-3.5 rounded-xl bg-black/60 border border-amber-500/30 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        disabled={chatSending || !chatReplyText.trim()}
                        className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <Send className="w-3.5 h-3.5 rotate-180" />
                        <span>إرسال</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-2 text-slate-500">
                    <MessageSquare className="w-12 h-12 text-slate-700" />
                    <p className="text-sm font-bold text-slate-400">
                      اختر محادثة من القائمة للرد على العميل
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 5: SPECIALISTS & PAYROLL
           ======================================================== */}
        {activeTab === "specialists" && (
          <div className="space-y-6 animate-fade-in">
            {/* Tab Header & View Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-white/10">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Scissors className={`w-5 h-5 ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`} />
                  <span>
                    {isWomenTheme
                      ? "طاقم خبيرات السبا والحمام المغربي والمستحقات المالية 🧖‍♀️"
                      : isMenTheme
                      ? "طاقم كباتن وحلاقي صالون دقن الباشا (كراسي الحلاقة) 💈"
                      : "طاقم المتخصصين والحسابات والمستحقات المالية (كافة الفروع)"}
                  </span>
                </h3>
                <p className="text-xs text-slate-400">
                  {isWomenTheme
                    ? "إدارة محطات السبا والحمام المغربي، حضور الورديات، كشف الحساب التفصيلي، وصرف العمولات 🌸"
                    : "إدارة كراسي العمل، حضور الورديات، كشف الحساب التفصيلي، صرف الأجور، ونسب العمولات والسلف ✂️"}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Sub-view switcher */}
                <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-black/60 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setSpecialistSubView("CARDS")}
                    className={`py-1.5 px-3.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                      specialistSubView === "CARDS"
                        ? isWomenTheme
                          ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/20"
                          : "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>{isWomenTheme ? "بطاقات الخبيرات 🧖‍♀️" : "بطاقات الحلاقين والورديات ✂️"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSpecialistSubView("STATEMENT");
                      if (!selectedLedgerSpecialistIdRef.current && filteredSpecialists.length > 0) {
                        handleSelectLedgerSpecialist(filteredSpecialists[0].id);
                      }
                    }}
                    className={`py-1.5 px-3.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 ${
                      specialistSubView === "STATEMENT"
                        ? isWomenTheme
                          ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-md shadow-rose-500/20"
                          : "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>كشف الحساب والمستحقات 📑</span>
                  </button>
                </div>

                {specialistSubView === "CARDS" && (
                  <button
                    onClick={() => {
                      setEditingSpecialist(null);
                      setSpecForm({
                        name: "",
                        phone: "",
                        title: isWomenTheme ? "خبيرة حمام مغربي وسبا" : "خبير حلاقة وتصفيف",
                        branchId: activeBranchId !== "ALL" ? activeBranchId : branches[0]?.id || "",
                        chairNumber: 1,
                        payType: "SALARY_PLUS_COMMISSION",
                        baseSalary: 6000,
                        commissionRate: 20,
                        photo: isWomenTheme ? "/ladies/spec-amina.jpg" : "",
                        username: "",
                        password: "",
                      });
                      setShowSpecialistModal(true);
                    }}
                    className={`py-2 px-3.5 rounded-2xl font-black text-xs transition flex items-center gap-1.5 shadow-md shrink-0 ${
                      isWomenTheme
                        ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/25"
                        : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20"
                    }`}
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isWomenTheme ? "إضافة خبيرة سبا جديدة 🧖‍♀️" : "إضافة متخصص جديد ✂️"}</span>
                  </button>
                )}
              </div>
            </div>

            {/* ─────────────────────────────────────────────────────────────
                VIEW A: SPECIALIST CARDS & SHIFTS
               ───────────────────────────────────────────────────────────── */}
            {specialistSubView === "CARDS" && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredSpecialists.map((spec) => {
                  const summary = specialistsSummary.find((s) => s.specialist?.id === spec.id);
                  const balanceDue = summary ? summary.balanceDue : 0;

                  return (
                    <div
                      key={spec.id}
                      className="p-5 rounded-3xl bg-[#14141e] border-2 border-amber-500/30 space-y-4 shadow-xl flex flex-col justify-between hover:border-amber-400 transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400 bg-black shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={spec.photo || "/logo.jpg"}
                              alt={spec.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-black text-sm text-white truncate">{spec.name}</h4>
                            <p className="text-[11px] text-slate-400 truncate">{spec.title}</p>
                            <span className="text-[10px] text-amber-300 font-bold block pt-0.5">
                              {spec.branch?.name} • كرسي #{spec.chairNumber}
                            </span>
                          </div>
                        </div>

                        {/* Shift Attendance Status & Reasons */}
                        <div className="p-3 rounded-2xl bg-black/60 border border-white/5 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-slate-400 font-bold">حالة الوردية والحضور:</span>
                            <span
                              className={`text-[10px] font-black py-0.5 px-2.5 rounded-full border ${
                                spec.status === "AVAILABLE"
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                  : spec.status === "WITH_CLIENT"
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                  : spec.status === "BREAK"
                                  ? "bg-sky-500/20 text-sky-300 border-sky-500/40"
                                  : spec.status === "OFF_DUTY"
                                  ? "bg-slate-700/80 text-slate-300 border-slate-600"
                                  : spec.status === "DAY_OFF"
                                  ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                                  : "bg-rose-500/20 text-rose-300 border-rose-500/40"
                              }`}
                            >
                              {spec.status === "AVAILABLE" && "حاضر وبدأ الوردية 🟢"}
                              {spec.status === "WITH_CLIENT" && "على الكرسي مع عميل 💺"}
                              {spec.status === "BREAK" && "استراحة مؤقتة ☕"}
                              {spec.status === "OFF_DUTY" && "انتهت الوردية ومشي 🏠"}
                              {spec.status === "DAY_OFF" && "إجازة رسمية 🏖️"}
                              {spec.status === "ABSENT" && "غائب / معطل 🔴"}
                            </span>
                          </div>

                          {spec.statusReason && (
                            <p className="text-[10px] text-amber-300/90 bg-amber-500/5 px-2.5 py-1 rounded-xl border border-amber-500/15">
                              📌 السبب: {spec.statusReason}
                            </p>
                          )}

                          {/* Quick Shift Controls */}
                          <div className="flex items-center gap-1 pt-1 border-t border-white/5">
                            <button
                              type="button"
                              onClick={() => handleQuickSetStatus(spec, "AVAILABLE", "حاضر وبدأ الوردية")}
                              className={`flex-1 py-1 px-1 rounded-lg text-[10px] font-bold transition border ${
                                spec.status === "AVAILABLE"
                                  ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm"
                                  : "bg-white/5 hover:bg-emerald-500/20 text-emerald-300 border-white/5"
                              }`}
                              title="تفعيل وحضور - بدأ الوردية"
                            >
                              بدأ 🟢
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickSetStatus(spec, "WITH_CLIENT", "على الكرسي مع عميل")}
                              className={`flex-1 py-1 px-1 rounded-lg text-[10px] font-bold transition border ${
                                spec.status === "WITH_CLIENT"
                                  ? "bg-amber-500 text-slate-950 border-amber-400 shadow-sm"
                                  : "bg-white/5 hover:bg-amber-500/20 text-amber-300 border-white/5"
                              }`}
                              title="على الكرسي حالياً"
                            >
                              كرسي 💺
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickSetStatus(spec, "BREAK", "استراحة راحة")}
                              className={`flex-1 py-1 px-1 rounded-lg text-[10px] font-bold transition border ${
                                spec.status === "BREAK"
                                  ? "bg-sky-500 text-slate-950 border-sky-400 shadow-sm"
                                  : "bg-white/5 hover:bg-sky-500/20 text-sky-300 border-white/5"
                              }`}
                              title="استراحة مؤقتة"
                            >
                              استراحة ☕
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenShiftModal(spec)}
                              className="py-1 px-2 rounded-lg text-[10px] font-bold bg-white/5 hover:bg-white/10 text-amber-300 border border-white/10"
                              title="تحديد سبب التعطيل أو إجازة أو نهاية الوردية"
                            >
                              تعطيل/إجازة ⚙️
                            </button>
                          </div>
                        </div>

                        {/* Payroll Breakdown */}
                        <div className="p-3 rounded-2xl bg-black/40 border border-white/5 space-y-1.5 text-xs">
                          <div className="flex justify-between">
                            <span className="text-slate-400">نظام الأجر:</span>
                            <span className="font-bold text-amber-300">{spec.payType}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">الراتب الأساسي:</span>
                            <span className="font-mono text-white">{spec.baseSalary} ج.م</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">نسبة العمولة:</span>
                            <span className="font-mono text-amber-400 font-bold">{spec.commissionRate}%</span>
                          </div>
                        </div>

                        {/* Live Balance Due Badge */}
                        <div className="p-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-between">
                          <span className="text-slate-300 text-[11px] font-bold">الرصيد المستحق حالياً:</span>
                          <span
                            className={`font-mono font-black text-xs ${
                              balanceDue > 0
                                ? "text-emerald-400"
                                : balanceDue < 0
                                ? "text-rose-400"
                                : "text-amber-300"
                            }`}
                          >
                            {balanceDue > 0 ? `+${balanceDue} ج.م` : `${balanceDue} ج.م`}
                          </span>
                        </div>
                      </div>

                      {/* Actions: Statement Button + Payout, Edit, Delete */}
                      <div className="space-y-2 pt-2 border-t border-white/10">
                        <button
                          type="button"
                          onClick={() => {
                            handleSelectLedgerSpecialist(spec.id);
                            setSpecialistSubView("STATEMENT");
                          }}
                          className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 font-black text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>كشف الحساب والمستحقات التفصيلي 📑</span>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setPayoutSpecialist(spec);
                              setPayoutType("SALARY_PAYOUT");
                              setPayoutAmount(balanceDue > 0 ? balanceDue : 500);
                              setPayoutNotes("صرف وتصفية مستحقات المتخصص");
                              setShowPayoutModal(true);
                            }}
                            className="flex-1 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold text-xs transition"
                          >
                            صرف مستحقات 💸
                          </button>
                          <button
                            onClick={() => {
                              setPayoutSpecialist(spec);
                              setPayoutType("ADVANCE_WITHDRAWAL");
                              setPayoutAmount(200);
                              setPayoutNotes("سلفة كاش تحت الحساب");
                              setShowPayoutModal(true);
                            }}
                            className="py-2 px-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold text-xs transition"
                            title="تسجيل سلفة نقدية"
                          >
                            سلفة 📉
                          </button>
                          <button
                            onClick={() => {
                              setEditingSpecialist(spec);
                              setSpecForm({
                                name: spec.name,
                                phone: spec.phone || "",
                                title: spec.title,
                                branchId: spec.branchId,
                                chairNumber: spec.chairNumber,
                                payType: spec.payType,
                                baseSalary: spec.baseSalary,
                                commissionRate: spec.commissionRate,
                                photo: spec.photo || "",
                                username: "",
                                password: "",
                              });
                              setShowSpecialistModal(true);
                            }}
                            className="p-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition"
                            title="تعديل بيانات المتخصص"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteSpecialist(spec.id, spec.name)}
                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition"
                            title="حذف المتخصص نهائياً"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ─────────────────────────────────────────────────────────────
                VIEW B: STATEMENT OF ACCOUNT & FINANCIAL LEDGER (كشف الحساب)
               ───────────────────────────────────────────────────────────── */}
            {specialistSubView === "STATEMENT" && (
              <div className="space-y-6">
                {/* Specialist Selector & Action Bar */}
                <div className="p-4 rounded-3xl bg-[#14141e] border-2 border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setSpecialistSubView("CARDS")}
                      className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-bold transition flex items-center gap-1.5 border border-white/5"
                    >
                      <span>العودة للبطاقات ✂️</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <label className="text-xs font-bold text-slate-400">اختر المتخصص:</label>
                      <select
                        value={selectedLedgerSpecialistId}
                        onChange={(e) => {
                          handleSelectLedgerSpecialist(e.target.value);
                        }}
                        className="py-2 px-3 rounded-xl bg-black/60 border border-amber-500/40 text-amber-300 text-xs font-bold focus:outline-none"
                      >
                        {filteredSpecialists.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.name} • كرسي #{sp.chairNumber} ({sp.branch?.name})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="py-2 px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition flex items-center gap-1.5 border border-white/10 cursor-pointer shadow-sm"
                    >
                      <Printer className="w-3.5 h-3.5 text-amber-400" />
                      <span>طباعة كشف الحساب 🖨️</span>
                    </button>

                    {(() => {
                      const curSpec = specialists.find((s) => s.id === selectedLedgerSpecialistId);
                      if (!curSpec) return null;
                      const summary = specialistsSummary.find((s) => s.specialist?.id === curSpec.id);
                      const due = summary ? summary.balanceDue : 0;

                      return (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutSpecialist(curSpec);
                              setPayoutType("SALARY_PAYOUT");
                              setPayoutAmount(due > 0 ? due : 500);
                              setPayoutNotes(`تصفية وصرف مستحقات ${curSpec.name}`);
                              setShowPayoutModal(true);
                            }}
                            className="py-2 px-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition flex items-center gap-1.5 shadow-md shadow-emerald-500/20 cursor-pointer"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            <span>صرف وتصفية المستحقات 💸</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutSpecialist(curSpec);
                              setPayoutType("ADVANCE_WITHDRAWAL");
                              setPayoutAmount(200);
                              setPayoutNotes(`سلفة نقدية على الحساب لـ ${curSpec.name}`);
                              setShowPayoutModal(true);
                            }}
                            className="py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>سلفة كاش 📉</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutSpecialist(curSpec);
                              setPayoutType("BONUS");
                              setPayoutAmount(100);
                              setPayoutNotes(`مكافأة تميز وإتقان لـ ${curSpec.name}`);
                              setShowPayoutModal(true);
                            }}
                            className="py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <span>مكافأة 🌟</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPayoutSpecialist(curSpec);
                              setPayoutType("DEDUCTION");
                              setPayoutAmount(50);
                              setPayoutNotes(`خصم أو جزاء على ${curSpec.name}`);
                              setShowPayoutModal(true);
                            }}
                            className="py-2 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                            title="تسجيل خصم مالي"
                          >
                            <span>خصم ⚠️</span>
                          </button>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Selected Specialist Profile & Contract Summary */}
                {(() => {
                  const curSpec = specialists.find((s) => s.id === selectedLedgerSpecialistId);
                  if (!curSpec) return null;
                  const summary = specialistsSummary.find((s) => s.specialist?.id === curSpec.id);
                  const netDue = summary ? summary.balanceDue : specialistStatement?.netDue || 0;

                  return (
                    <div className="space-y-4">
                      {/* Specialist Profile Banner */}
                      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#161622] via-[#101018] to-[#161622] border-2 border-amber-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xl">
                        <div className="flex items-center gap-4">
                          <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-amber-400 bg-black shrink-0 shadow-lg">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={curSpec.photo || "/logo.jpg"}
                              alt={curSpec.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-lg font-black text-white">{curSpec.name}</h3>
                              <span className="py-0.5 px-2 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-black">
                                كرسي #{curSpec.chairNumber}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 font-bold">{curSpec.title} • {curSpec.branch?.name}</p>
                            <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                              📞 {curSpec.phone || "لا يوجد هاتف مسجل"}
                            </p>
                          </div>
                        </div>

                        {/* Contract Specs Badge */}
                        <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-black/50 border border-white/5 text-xs">
                          <div>
                            <span className="text-slate-400 block text-[10px]">نظام التعاقد:</span>
                            <span className="font-bold text-amber-300">{curSpec.payType}</span>
                          </div>
                          <div className="h-6 w-px bg-white/10 mx-1" />
                          <div>
                            <span className="text-slate-400 block text-[10px]">الراتب الأساسي:</span>
                            <span className="font-mono text-white font-bold">{curSpec.baseSalary} ج.م</span>
                          </div>
                          <div className="h-6 w-px bg-white/10 mx-1" />
                          <div>
                            <span className="text-slate-400 block text-[10px]">نسبة العمولة:</span>
                            <span className="font-mono text-amber-400 font-black">{curSpec.commissionRate}%</span>
                          </div>
                        </div>
                      </div>

                      {/* 5 Financial Statement KPI Cards */}
                      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                        {/* 1. Net Balance Due */}
                        <div className="col-span-2 lg:col-span-1 p-4 rounded-3xl bg-[#14141e] border-2 border-amber-500/40 space-y-1 shadow-lg relative overflow-hidden">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-black text-amber-300">الرصيد الصافي المتبقي له:</span>
                            <Wallet className="w-4 h-4 text-amber-400" />
                          </div>
                          <div className="pt-1">
                            <span
                              className={`text-2xl font-mono font-black ${
                                netDue > 0
                                  ? "text-emerald-400"
                                  : netDue < 0
                                  ? "text-rose-400"
                                  : "text-slate-300"
                              }`}
                            >
                              {netDue > 0 ? `+${netDue}` : netDue} ج.م
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5 font-bold">
                              {netDue > 0
                                ? "مستحق له بالذمة المالية 🟢"
                                : netDue < 0
                                ? "مديونية / سحب زائد 🔴"
                                : "تمت التصفية بالكامل ⚖️"}
                            </span>
                          </div>
                        </div>

                        {/* 2. Total Commissions Earned */}
                        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 space-y-1 shadow-md">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">عمولات حلاقة وبكجات:</span>
                            <TrendingUp className="w-4 h-4 text-emerald-400" />
                          </div>
                          <div className="pt-1">
                            <span className="text-xl font-mono font-black text-emerald-300">
                              +{summary?.totalCommissions || specialistStatement?.totalCommissions || 0} ج.م
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              مكتسبة من تذاكر الحلاقة
                            </span>
                          </div>
                        </div>

                        {/* 3. Tips & Bonuses */}
                        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 space-y-1 shadow-md">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">إكراميات ومكافآت:</span>
                            <Sparkles className="w-4 h-4 text-amber-400" />
                          </div>
                          <div className="pt-1">
                            <span className="text-xl font-mono font-black text-amber-300">
                              +{((summary?.totalBonuses || 0) + (specialistStatement?.totalTips || 0))} ج.م
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              Tips زبائن ومكافآت إدارة
                            </span>
                          </div>
                        </div>

                        {/* 4. Total Advances Withdrawn */}
                        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 space-y-1 shadow-md">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">سلف مسحوبة:</span>
                            <ArrowDownLeft className="w-4 h-4 text-rose-400" />
                          </div>
                          <div className="pt-1">
                            <span className="text-xl font-mono font-black text-rose-400">
                              -{summary?.totalAdvances || specialistStatement?.totalAdvances || 0} ج.م
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              سلف كاش منصرفة من الدرج
                            </span>
                          </div>
                        </div>

                        {/* 5. Total Salaries / Payouts Settled */}
                        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 space-y-1 shadow-md">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-300">مستحقات مسددة:</span>
                            <CheckCircle2 className="w-4 h-4 text-sky-400" />
                          </div>
                          <div className="pt-1">
                            <span className="text-xl font-mono font-black text-sky-300">
                              -{summary?.totalPayouts || specialistStatement?.totalPayouts || 0} ج.م
                            </span>
                            <span className="block text-[10px] text-slate-400 mt-0.5">
                              رواتب وتصفيات مسلمة له
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Detailed Statement Table with Running Balance */}
                      <div className="p-5 rounded-3xl bg-[#14141e] border border-white/10 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-sm font-black text-white flex items-center gap-2">
                              <FileText className="w-4 h-4 text-amber-400" />
                              <span>حركات كشف الحساب التفصيلي (Ledger Transactions)</span>
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              سجل كامل لجميع العمولات المستحقة، السلف، المكافآت، والمسدد من الخزينة
                            </p>
                          </div>
                          <span className="text-xs font-mono font-bold text-slate-400">
                            إجمالي الحركات: {ledgers.filter((l) => l.specialistId === curSpec.id).length}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-right text-xs">
                            <thead>
                              <tr className="border-b border-white/10 text-slate-400 text-[11px]">
                                <th className="py-2.5 px-3">تاريخ ووقت الحركة</th>
                                <th className="py-2.5 px-3">نوع العملية</th>
                                <th className="py-2.5 px-3">البيان ورقم التذكرة</th>
                                <th className="py-2.5 px-3">دائن (+) له</th>
                                <th className="py-2.5 px-3">مدين (-) عليه</th>
                                <th className="py-2.5 px-3">بواسطة</th>
                                <th className="py-2.5 px-3">ملاحظات</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {(() => {
                                const specLedgers = ledgers.filter((l) => l.specialistId === curSpec.id);
                                if (specLedgers.length === 0) {
                                  return (
                                    <tr>
                                      <td colSpan={7} className="py-8 text-center text-slate-500 font-bold">
                                        لا توجد حركات مالية مسجلة في كشف حساب هذا المتخصص حتى الآن 📑
                                      </td>
                                    </tr>
                                  );
                                }

                                return specLedgers.map((item) => {
                                  const isCredit =
                                    item.type === "COMMISSION_EARNED" ||
                                    item.type === "BONUS" ||
                                    item.type === "TIP_EARNED";

                                  return (
                                    <tr key={item.id} className="hover:bg-white/[0.02] transition">
                                      <td className="py-3 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                                        {new Date(item.date).toLocaleDateString("ar-EG")} •{" "}
                                        {new Date(item.date).toLocaleTimeString("ar-EG", {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}
                                      </td>
                                      <td className="py-3 px-3 whitespace-nowrap">
                                        <span
                                          className={`py-0.5 px-2.5 rounded-full text-[10px] font-black border inline-block ${
                                            item.type === "COMMISSION_EARNED"
                                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                              : item.type === "TIP_EARNED"
                                              ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                                              : item.type === "BONUS"
                                              ? "bg-purple-500/15 text-purple-300 border-purple-500/30"
                                              : item.type === "ADVANCE_WITHDRAWAL"
                                              ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                                              : item.type === "SALARY_PAYOUT"
                                              ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                                              : "bg-orange-500/15 text-orange-300 border-orange-500/30"
                                          }`}
                                        >
                                          {item.type === "COMMISSION_EARNED" && "عمولة حلاقة وبكج ✂️"}
                                          {item.type === "TIP_EARNED" && "إكرامية زبون 💰"}
                                          {item.type === "BONUS" && "مكافأة إدارة 🌟"}
                                          {item.type === "ADVANCE_WITHDRAWAL" && "سلفة نقدية 📉"}
                                          {item.type === "SALARY_PAYOUT" && "صرف أجر / راتب 💸"}
                                          {item.type === "DEDUCTION" && "خصم مالي ⚠️"}
                                        </span>
                                      </td>
                                      <td className="py-3 px-3 text-slate-200 font-bold whitespace-nowrap">
                                        {item.ticketId ? (
                                          <span className="font-mono text-amber-300">
                                            تذكرة #{item.ticketId.slice(-6)}
                                          </span>
                                        ) : (
                                          item.notes || "حركة نقدية بالخزينة"
                                        )}
                                      </td>
                                      <td className="py-3 px-3 font-mono font-bold whitespace-nowrap">
                                        {isCredit ? (
                                          <span className="text-emerald-400">+{item.amount} ج.م</span>
                                        ) : (
                                          <span className="text-slate-600">-</span>
                                        )}
                                      </td>
                                      <td className="py-3 px-3 font-mono font-bold whitespace-nowrap">
                                        {!isCredit ? (
                                          <span className="text-rose-400">-{item.amount} ج.م</span>
                                        ) : (
                                          <span className="text-slate-600">-</span>
                                        )}
                                      </td>
                                      <td className="py-3 px-3 text-slate-400 text-[11px] whitespace-nowrap">
                                        {item.recordedBy || "المايسترو (المالك)"}
                                      </td>
                                      <td className="py-3 px-3 text-slate-400 text-[11px] max-w-xs truncate">
                                        {item.notes || "لا توجد ملاحظات"}
                                      </td>
                                    </tr>
                                  );
                                });
                              })()}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Staff Comparison Balances Register */}
                      <div className="p-5 rounded-3xl bg-[#14141e] border border-white/10 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="text-sm font-black text-white flex items-center gap-2">
                              <Users className="w-4 h-4 text-amber-400" />
                              <span>كشف مقارن لأرصدة ومستحقات جميع المتخصصين</span>
                            </h4>
                            <p className="text-[11px] text-slate-400">
                              نظرة شاملة لرواتب، عمولات، وسلف كافة الحلاقين بالصالون
                            </p>
                          </div>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-right text-xs">
                            <thead>
                              <tr className="border-b border-white/10 text-slate-400 text-[11px]">
                                <th className="py-2.5 px-3">المتخصص والكرسي</th>
                                <th className="py-2.5 px-3">الفرع</th>
                                <th className="py-2.5 px-3">نظام الأجر</th>
                                <th className="py-2.5 px-3">إجمالي المكتسب (+)</th>
                                <th className="py-2.5 px-3">إجمالي السلف (-)</th>
                                <th className="py-2.5 px-3">المسدد والمنصرف (-)</th>
                                <th className="py-2.5 px-3">صافي المستحق له الآن</th>
                                <th className="py-2.5 px-3 text-center">إجراءات</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                              {specialistsSummary.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="py-6 text-center text-slate-500">
                                    جاري تحميل أرصدة المتخصصين...
                                  </td>
                                </tr>
                              ) : (
                                specialistsSummary.map((row) => (
                                  <tr
                                    key={row.specialist?.id}
                                    className={`hover:bg-white/[0.02] transition ${
                                      row.specialist?.id === selectedLedgerSpecialistId ? "bg-amber-500/5" : ""
                                    }`}
                                  >
                                    <td className="py-3 px-3 font-bold text-white whitespace-nowrap flex items-center gap-2">
                                      <div className="w-8 h-8 rounded-xl overflow-hidden border border-amber-400/40 bg-black shrink-0">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                          src={row.specialist?.photo || "/logo.jpg"}
                                          alt={row.specialist?.name}
                                          className="w-full h-full object-cover"
                                        />
                                      </div>
                                      <div>
                                        <span className="block">{row.specialist?.name}</span>
                                        <span className="text-[10px] text-slate-400">
                                          كرسي #{row.specialist?.chairNumber}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3 text-slate-300 text-[11px] whitespace-nowrap">
                                      {row.specialist?.branch?.name || "حدائق القبة"}
                                    </td>
                                    <td className="py-3 px-3 text-amber-300 text-[11px] whitespace-nowrap">
                                      {row.specialist?.payType}
                                    </td>
                                    <td className="py-3 px-3 font-mono font-bold text-emerald-400 whitespace-nowrap">
                                      +{row.totalEarned} ج.م
                                    </td>
                                    <td className="py-3 px-3 font-mono font-bold text-rose-400 whitespace-nowrap">
                                      -{row.totalAdvances} ج.م
                                    </td>
                                    <td className="py-3 px-3 font-mono font-bold text-sky-400 whitespace-nowrap">
                                      -{row.totalPayouts} ج.م
                                    </td>
                                    <td className="py-3 px-3 font-mono font-black text-sm whitespace-nowrap">
                                      <span
                                        className={
                                          row.balanceDue > 0
                                            ? "text-emerald-400"
                                            : row.balanceDue < 0
                                            ? "text-rose-400"
                                            : "text-amber-300"
                                        }
                                      >
                                        {row.balanceDue > 0 ? `+${row.balanceDue}` : row.balanceDue} ج.م
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-center whitespace-nowrap">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          handleSelectLedgerSpecialist(row.specialist?.id);
                                          setSpecialistSubView("STATEMENT");
                                        }}
                                        className="py-1 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold transition"
                                      >
                                        عرض الكشف 📑
                                      </button>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            TAB 6: SERVICES CATALOG (FULLY DYNAMIC & EDITABLE)
           ======================================================== */}
        {activeTab === "services" && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">
                  {isNewSkinTheme
                    ? "قائمة خدمات مركز كير إن كيف VIP (حجرة الاسكين & حجرة الليزر 💎)"
                    : isWomenTheme
                    ? "قائمة خدمات حمام الباشا والسبا النسائي (صالون وسبا العرائس 🧖‍♀️)"
                    : isMenTheme
                    ? "قائمة خدمات صالون دقن الباشا (حلاقة وأناقة الرجل 💈)"
                    : "دليل الخدمات التجميلية لكافة الفروع (دقن الباشا & حمام الباشا & كير إن كيف)"}
                </h3>
                <p className="text-xs text-slate-400">
                  {isNewSkinTheme
                    ? "إدارة خدمات مركز كير إن كيف: باديكير سبا، مايكروبليدينج، ديرمابن، وجلسات إزالة الشعر بالليزر 💎"
                    : isWomenTheme
                    ? "إضافة وتعديل باقات الحمام المغربي، السويت، الهيدروفيشل، المساج، وتصفيف السيدات والعرائس ✨"
                    : isMenTheme
                    ? "إضافة وتعديل خدمات قص الشعر، حلاقة الذقن، تنظيف البشرة، وبروتين الرجال 💈"
                    : "إدارة وتسعير خدمات الصالون الرجالي والسبا النسائي ومركز البشرة والليزر وتفعيلها على اللاندينج"}
                </p>
              </div>

              <button
                onClick={() => {
                  setEditingService(null);
                  setServiceForm({
                    nameAr: "",
                    category: isNewSkinTheme ? "NEWSKIN_PEDICURE" : isWomenTheme ? "LADIES_SPA" : "HAIR",
                    price: "",
                    durationMinutes: "",
                    description: "",
                    image: "",
                    sortOrder: (services.length || 0) + 1,
                    isActive: true,
                  });
                  setShowServiceModal(true);
                }}
                className={`py-2.5 px-4 rounded-2xl font-black text-xs transition flex items-center gap-1.5 shrink-0 ${
                  isWomenTheme
                    ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-md shadow-rose-500/30"
                    : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20"
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>{isWomenTheme ? "إضافة خدمة سبا جديدة 🧖‍♀️" : "إضافة خدمة حلاقة جديدة 💈"}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredServices.map((srv) => (
                <div
                  key={srv.id}
                  className={`rounded-3xl border-2 overflow-hidden flex flex-col justify-between shadow-xl transition group ${
                    isWomenTheme
                      ? "bg-[#180815] border-rose-500/35 hover:border-rose-400 shadow-rose-950/40"
                      : "bg-[#14141e] border-amber-500/30 hover:border-amber-400"
                  }`}
                >
                  {/* Service Image Banner Preview */}
                  <div className="relative h-32 w-full bg-black overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        srv.image ||
                        (isWomenTheme
                          ? "/ladies/ladies-moroccan-bath.jpg"
                          : "/services/service-fade.webp")
                      }
                      alt={srv.nameAr}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                    
                    <span className={`absolute top-2.5 right-2.5 py-0.5 px-2.5 rounded-xl bg-black/75 backdrop-blur-md text-[10px] font-bold border border-white/10 ${
                      isWomenTheme ? "text-rose-300" : "text-amber-300"
                    }`}>
                      {srv.category}
                    </span>
                    <span className="absolute top-2.5 left-2.5 py-0.5 px-2.5 rounded-xl text-[10px] font-bold bg-black/75 backdrop-blur-md text-slate-300 border border-white/10 font-mono">
                      {srv.durationMinutes || 30} دقيقة
                    </span>
                    <span className={`absolute bottom-2.5 right-2.5 py-0.5 px-2 rounded-full text-[10px] font-black ${
                      srv.isActive !== false ? "bg-emerald-500/90 text-slate-950" : "bg-rose-500/90 text-white"
                    }`}>
                      {srv.isActive !== false ? "نشط ومتاح 🟢" : "معطل 🔴"}
                    </span>
                  </div>

                  <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <h4 className={`font-black text-sm text-white transition ${
                          isWomenTheme ? "group-hover:text-rose-300" : "group-hover:text-amber-300"
                        }`}>{srv.nameAr}</h4>
                        <span className={`font-mono text-sm font-black ${
                          isWomenTheme ? "text-rose-400" : "text-amber-400"
                        }`}>{srv.price} ج.م</span>
                      </div>
                      {srv.description && (
                        <p className="text-xs text-slate-400 line-clamp-2 mt-1 leading-relaxed">{srv.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-3 mt-2">
                      <button
                        onClick={() => handleToggleServiceActive(srv)}
                        className={`py-1.5 px-3 rounded-xl text-[11px] font-bold transition border ${
                          srv.isActive !== false
                            ? "bg-rose-500/10 text-rose-300 border-rose-500/20 hover:bg-rose-500/20"
                            : "bg-emerald-500/10 text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/20"
                        }`}
                      >
                        {srv.isActive !== false ? "تعطيل 🚫" : "تفعيل 🟢"}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleServiceFavorite(srv)}
                          className={`p-1.5 rounded-xl border transition cursor-pointer ${
                            srv.isFavorite
                              ? "bg-amber-500 text-slate-950 border-amber-400"
                              : "bg-white/5 hover:bg-amber-500/20 text-slate-400 hover:text-amber-300 border-white/10"
                          }`}
                          title={srv.isFavorite ? "إزالة من قائمة المفضلة" : "تثبيت في المفضلة للكاشير والمختص"}
                        >
                          <Star className="w-3.5 h-3.5" fill={srv.isFavorite ? "currentColor" : "none"} />
                        </button>
                        <button
                          onClick={() => handleOpenEditService(srv)}
                          className={`py-1.5 px-3 rounded-xl border text-xs font-bold flex items-center gap-1 transition ${
                            isWomenTheme
                              ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30"
                              : "bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border-amber-500/30"
                          }`}
                        >
                          <Edit className="w-3.5 h-3.5" />
                          <span>تعديل</span>
                        </button>
                        <button
                          onClick={() => handleDeleteService(srv.id, srv.nameAr)}
                          className="p-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition"
                          title="حذف الخدمة"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 7: CENTRAL WAREHOUSE & XPRINTER BARCODES
           ======================================================== */}
        {activeTab === "inventory" && (
          <CentralWarehouseTab
            branches={branches}
            activeBranchId={activeBranchId}
            userRole={currentUser?.role || "owner"}
            isWomenTheme={isWomenTheme}
            onRefreshData={loadAllData}
          />
        )}

        {/* ========================================================
            LEGACY TAB 7: HIDDEN
           ======================================================== */}
        {false && (
          <div className="space-y-6 animate-fade-in">
            {/* Tab Header & Action */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <span>
                    {isWomenTheme
                      ? "مخزن مستحضرات وخامات حمام الباشا (السبا والعناية بالسيدات 🛍️)"
                      : isMenTheme
                      ? "مخزن بضاعة وخامات صالون دقن الباشا (العناية بالرجل 💈)"
                      : "بضاعة التجميل والمخزن والخامات التشغيلية (كافة الفروع) 🛍️"}
                  </span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full font-mono font-bold border ${
                    isWomenTheme ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-amber-500/20 text-amber-300 border-amber-500/30"
                  }`}>
                    {filteredProducts.length} صنف مسجل
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {isWomenTheme
                    ? "متابعة مخزون الطمي المغربي، الصابون البلدي، المخمرية، الزيوت والماسكات ومستحضرات السبا ✨"
                    : "إدارة شاملة لمنتجات البيع المباشر للزبائن وخامات ومستلزمات الحلاقة والتشغيل بالصالون 💈"}
                </p>
              </div>

              <button
                type="button"
                onClick={handleOpenAddProduct}
                className={`py-2.5 px-4 rounded-2xl font-black text-xs transition flex items-center justify-center gap-2 shadow-lg shrink-0 cursor-pointer ${
                  isWomenTheme
                    ? "bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-400 hover:to-pink-400 text-white shadow-rose-500/25"
                    : "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-amber-500/20"
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>إضافة منتج أو خامة جديدة ➕</span>
              </button>
            </div>

            {/* Filter Pills & Search Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Type Switcher */}
              <div className="flex items-center gap-1.5 p-1 bg-black/40 rounded-2xl border border-white/10 flex-wrap">
                <button
                  type="button"
                  onClick={() => setProductTypeFilter("ALL")}
                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                    productTypeFilter === "ALL"
                      ? isWomenTheme
                        ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white font-black shadow-md"
                        : "bg-amber-500 text-slate-950 font-black shadow-md"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  الكل ({filteredProducts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setProductTypeFilter("RETAIL")}
                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    productTypeFilter === "RETAIL"
                      ? isWomenTheme
                        ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white font-black shadow-md"
                        : "bg-amber-500 text-slate-950 font-black shadow-md"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <span>🛍️ منتجات بيع للعملاء</span>
                  <span className="font-mono text-[10px]">
                    ({filteredProducts.filter((p) => !["SUPPLIES", "COLOR_SUPPLIES", "PROTEIN_SUPPLIES", "ACCESSORIES"].includes(p.category)).length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setProductTypeFilter("SUPPLIES")}
                  className={`py-1.5 px-3 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                    productTypeFilter === "SUPPLIES"
                      ? isWomenTheme
                        ? "bg-gradient-to-r from-rose-500 to-pink-500 text-white font-black shadow-md"
                        : "bg-amber-500 text-slate-950 font-black shadow-md"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <span>{isWomenTheme ? "🧖‍♀️ خامات ومستلزمات السبا" : "💈 خامات ومستلزمات تشغيل"}</span>
                  <span className="font-mono text-[10px]">
                    ({filteredProducts.filter((p) => ["SUPPLIES", "COLOR_SUPPLIES", "PROTEIN_SUPPLIES", "ACCESSORIES"].includes(p.category)).length})
                  </span>
                </button>
              </div>

              {/* Search Box */}
              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="بحث باسم المنتج، الباركود، الفئة..."
                  className={`w-full py-2 pr-9 pl-3 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none font-sans ${
                    isWomenTheme ? "focus:border-rose-400" : "focus:border-amber-400"
                  }`}
                />
              </div>
            </div>

            {/* Products & Supplies Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts
                .filter((p) => {
                  const isSupply = ["SUPPLIES", "COLOR_SUPPLIES", "PROTEIN_SUPPLIES", "ACCESSORIES"].includes(p.category);
                  if (productTypeFilter === "RETAIL" && isSupply) return false;
                  if (productTypeFilter === "SUPPLIES" && !isSupply) return false;
                  if (productSearch.trim()) {
                    const q = productSearch.toLowerCase();
                    const matchName = p.nameAr?.toLowerCase().includes(q);
                    const matchCode = p.barcode?.toLowerCase().includes(q);
                    const matchCat = p.category?.toLowerCase().includes(q);
                    if (!matchName && !matchCode && !matchCat) return false;
                  }
                  return true;
                })
                .map((prod) => {
                  const isSupply = ["SUPPLIES", "COLOR_SUPPLIES", "PROTEIN_SUPPLIES", "ACCESSORIES"].includes(prod.category);
                  const isLowStock = (prod.stockQty || 0) <= (prod.minStockAlert || 5);
                  const isOutOfStock = (prod.stockQty || 0) <= 0;

                  return (
                    <div
                      key={prod.id}
                      className="rounded-3xl bg-[#14141e] border border-amber-500/25 overflow-hidden flex flex-col justify-between hover:border-amber-400/50 transition group shadow-lg"
                    >
                      {/* Product Image & Badges */}
                      <div className="relative h-40 w-full bg-black overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={
                            prod.image ||
                            (isSupply
                              ? "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=500&auto=format&fit=crop&q=80"
                              : "https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=500&auto=format&fit=crop&q=80")
                          }
                          alt={prod.nameAr}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#14141e] via-transparent to-black/30" />

                        {/* Type & Category Badges */}
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black border backdrop-blur-md ${
                              isSupply
                                ? "bg-cyan-500/20 text-cyan-300 border-cyan-400/40"
                                : "bg-amber-500/20 text-amber-300 border-amber-400/40"
                            }`}
                          >
                            {isSupply ? "خامة تشغيل 💈" : "منتج زبون 🛍️"}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-black/70 text-[9px] font-bold text-slate-300 border border-white/10">
                            {prod.category}
                          </span>
                        </div>

                        {/* Branch badge */}
                        {prod.branch && (
                          <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/80 text-[9px] font-bold text-amber-300 border border-amber-500/30">
                            📍 {prod.branch.name}
                          </span>
                        )}
                      </div>

                      {/* Content */}
                      <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="font-black text-sm text-white group-hover:text-amber-300 transition leading-snug">
                            {prod.nameAr}
                          </h4>
                          {prod.barcode && (
                            <span className="font-mono text-[10px] text-slate-400 block mt-0.5">
                              باركود: {prod.barcode}
                            </span>
                          )}
                        </div>

                        {/* Financials: Sell Price & Cost Price */}
                        <div className="p-2.5 rounded-2xl bg-black/50 border border-white/5 space-y-1.5 text-xs">
                          {!isSupply ? (
                            <>
                              <div className="flex justify-between items-center">
                                <span className="text-slate-400">سعر البيع للزبون:</span>
                                <span className="font-mono font-black text-amber-400 text-sm">
                                  {prod.price} ج.م
                                </span>
                              </div>
                              <div className="flex justify-between items-center text-[11px] text-slate-400">
                                <span>التكلفة: {prod.costPrice || 0} ج.م</span>
                                <span className="text-emerald-400 font-bold">
                                  الربح: {Math.max(0, (prod.price || 0) - (prod.costPrice || 0))} ج.م
                                </span>
                              </div>
                            </>
                          ) : (
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">سعر الشراء / التكلفة:</span>
                              <span className="font-mono font-black text-cyan-300 text-sm">
                                {prod.costPrice || 0} ج.م
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Stock Quantity & Quick Adjustment */}
                        <div className="space-y-1.5 pt-1">
                          <div className="flex justify-between items-center">
                            <span className="text-[11px] text-slate-400">الرصيد بالمخزن:</span>
                            <span
                              className={`text-xs font-mono font-black px-2 py-0.5 rounded-lg border ${
                                isOutOfStock
                                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                  : isLowStock
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                                  : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              }`}
                            >
                              {isOutOfStock ? "نفذ (0 عبوة)" : `${prod.stockQty} عبوة`}
                            </span>
                          </div>

                          {/* Quick Adjust Buttons */}
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, -1)}
                              className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-mono font-bold transition border border-white/5 cursor-pointer"
                              title="سحب عبوة (-1)"
                            >
                              -1
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, 1)}
                              className="flex-1 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-emerald-300 text-xs font-mono font-bold transition border border-white/5 cursor-pointer"
                              title="إضافة عبوة (+1)"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdjustStock(prod, 10)}
                              className="flex-1 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-xs font-mono font-bold transition border border-amber-500/20 cursor-pointer"
                              title="إضافة دستة (+10)"
                            >
                              +10
                            </button>
                          </div>
                        </div>

                        {/* Card Actions */}
                        <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => handleOpenEditProduct(prod)}
                            className="flex-1 py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-black flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Edit className="w-3.5 h-3.5" />
                            <span>تعديل الصنف ✏️</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id, prod.nameAr)}
                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition cursor-pointer"
                            title="حذف الصنف من المخزن"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 7.5: BUFFET, HOSPITALITY & OWNER CURRENT ACCOUNT (BIG FOUR)
           ======================================================== */}
        {activeTab === "buffet" && isBigFourRole(currentUser?.role) && (
          <BuffetOwnerAdminTab
            currentUser={currentUser}
            selectedBranchId={selectedBranchId}
            showToast={showToast}
          />
        )}

        {/* ========================================================
            TAB 8: CUSTOMERS CRM & MARKETING
           ======================================================== */}
        {activeTab === "customers" && (
          <CustomerCrmTab
            currentUser={currentUser}
            branches={branches}
            offers={offers}
            showToast={showToast}
            onCustomersChanged={() => loadAllData()}
          />
        )}

        {/* ========================================================
            TAB 9: USERS & RBAC ACCESS CONTROL (FULL EDITING ADDED)
           ======================================================== */}
        {activeTab === "users" && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">
                  {isBranchManager
                    ? `طاقم عمل فرعك المعتمد (${branches.find((b) => b.id === activeBranchId)?.name || "فرعك"}) 👥`
                    : "طاقم العمل والمستخدمين والصلاحيات 🔒"}
                </h3>
                <p className="text-xs text-slate-400">
                  {isBranchManager
                    ? "كشف حسابات وأكواد طاقم العمل المصرح لهم بالدخول والعمل في هذا الفرع"
                    : "إدارة وتعديل حسابات المديرين، الكاشير، المتخصصين والعمال مع إمكانية التعديل الشامل والتعطيل الفوري 🔒"}
                </p>
              </div>

              {isOwnerOrGM && (
                <button
                  onClick={handleOpenCreateUser}
                  className="py-2.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 shadow-md shadow-amber-500/20 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة مستخدم جديد 👤</span>
                </button>
              )}
            </div>

            <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
                    <th className="p-3.5">المستخدم</th>
                    <th className="p-3.5">اسم الدخول</th>
                    <th className="p-3.5">الدور والصلاحية</th>
                    <th className="p-3.5">الفرع</th>
                    <th className="p-3.5">PIN السري</th>
                    <th className="p-3.5">الحالة</th>
                    <th className="p-3.5 text-center">التحكم والتعديل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-white/5 transition">
                      <td className="p-3.5 font-black text-white">{u.name}</td>
                      <td className="p-3.5 font-mono text-amber-300 font-bold">{u.username}</td>
                      <td className="p-3.5 font-bold">
                        <span className={`py-1 px-2.5 rounded-lg text-[10px] font-black border ${
                          u.role === "owner"
                            ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                            : u.role === "general_manager"
                            ? "bg-purple-500/20 text-purple-300 border-purple-500/40"
                            : u.role === "manager"
                            ? "bg-blue-500/20 text-blue-300 border-blue-500/40"
                            : u.role === "cashier"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                            : "bg-pink-500/20 text-pink-300 border-pink-500/40"
                        }`}>
                          {u.role === "owner" && (u.username === "maestro" ? "المالك / مدير النظام (Maestro) 👑" : "المدير العام والمالك 🏢👑")}
                          {u.role === "general_manager" && "المدير العام 🏢"}
                          {u.role === "operations_manager" && "مدير عمليات (دقن + حمام) 👔"}
                          {u.role === "sales" && "طقم السيلز والحجوزات 📅"}
                          {u.role === "booking_dispatcher" && "مسئول الحجوزات المركزي 📅"}
                          {u.role === "warehouse_manager" && "مسئول المخزن العام 📦"}
                          {u.role === "manager" && "مدير فرع 👔"}
                          {u.role === "cashier" && "كاشير POS 💳"}
                          {u.role === "specialist" && "متخصص / خبيرة ✂️"}
                          {u.role === "buffet" && "بوفيه وضيافة ☕"}
                          {u.role === "worker" && "عامل ضيافة ☕"}
                          {!["owner", "general_manager", "operations_manager", "sales", "booking_dispatcher", "warehouse_manager", "manager", "cashier", "specialist", "buffet", "worker"].includes(u.role) && u.role}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-400">{u.branchName}</td>
                      <td className="p-3.5 font-mono text-slate-400 font-bold">••••••</td>
                      <td className="p-3.5">
                        <span
                          className={`py-0.5 px-2 rounded-full text-[10px] font-black ${
                            u.isActive
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                              : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          }`}
                        >
                          {u.isActive ? "نشط 🟢" : "معطل 🔴"}
                        </span>
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditUser(u)}
                            className="py-1 px-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold transition flex items-center gap-1"
                          >
                            <Edit className="w-3 h-3" />
                            <span>تعديل ✏️</span>
                          </button>

                          <button
                            onClick={() => handleToggleUserActive(u.id, u.isActive)}
                            className={`py-1 px-2.5 rounded-xl text-[11px] font-bold transition border ${
                              u.isActive
                                ? "bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/30"
                                : "bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                            }`}
                          >
                            {u.isActive ? "تعطيل 🚫" : "تفعيل 🟢"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 10: MULTI-BRANCH SYSTEM
           ======================================================== */}
        {activeTab === "branches" && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white">فروع مجموعة الباشا والتوسعات المستقبلية</h3>
                <p className="text-xs text-slate-400">
                  إمكانية إضافة عدد غير محدود من الفروع ديناميكياً مع تخصيص كراسيها وموظفيها 📍
                </p>
              </div>

              <button
                onClick={() => setShowBranchModal(true)}
                className="py-2.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 shadow-md shadow-amber-500/20 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة فرع جديد 📍</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {branches.map((b) => (
                <div key={b.id} className="p-5 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-base text-amber-400">{b.name}</h4>
                    <span className="font-mono text-xs font-bold text-slate-400">{b.code}</span>
                  </div>
                  <p className="text-xs text-slate-300">{b.address}</p>
                  <p className="text-xs font-mono text-amber-300 font-bold">الهاتف والواتساب: {b.phone}</p>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
                    <span className="text-slate-400 font-bold">🔐 كود خصم الفرع للكاشير:</span>
                    {editingBranchCodeId === b.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={editingBranchCodeVal}
                          onChange={(e) => setEditingBranchCodeVal(e.target.value.toUpperCase())}
                          className="w-28 py-1 px-2 rounded-lg bg-black/70 border border-amber-400 text-amber-300 font-mono font-black text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!editingBranchCodeVal.trim()) return;
                            const res = await fetch("/api/branches", {
                              method: "PATCH",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ id: b.id, discountCode: editingBranchCodeVal.trim() }),
                            });
                            const data = await res.json();
                            if (data.success) {
                              showToast("success", `تم تحديث كود خصم ${b.name} إلى ${editingBranchCodeVal.trim()}`);
                              setEditingBranchCodeId(null);
                              await loadAllData();
                            }
                          }}
                          className="py-1 px-2 rounded-lg bg-emerald-500 text-slate-950 font-black text-[10px] cursor-pointer"
                        >
                          حفظ ✅
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="py-0.5 px-2.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/35 font-mono font-black">
                          {b.discountCode || "BASHA10"}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBranchCodeId(b.id);
                            setEditingBranchCodeVal(b.discountCode || "BASHA10");
                          }}
                          className="text-[11px] text-sky-300 hover:underline cursor-pointer"
                        >
                          تعديل
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================
            TAB 11: SYSTEM SETTINGS
           ======================================================== */}
        {activeTab === "settings" && (
          <div className="space-y-6 animate-fade-in font-sans text-xs" dir="rtl">
            {/* Header with Title and Quick Save Button */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-3xl bg-[#14141e] border border-amber-500/30">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Settings className="w-6 h-6 animate-spin-slow" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <span>مركز التحكم في إعدادات المنظومة وهوية الصالون</span>
                    <span className="py-0.5 px-2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                      VIP SYSTEM
                    </span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    التحكم في الهوية، الخط الساخن، العطلة الأسبوعية للحلاقين، ومواعيد العمل ونصوص الفواتير
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="py-2.5 px-6 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-2 shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جارٍ الحفظ...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>حفظ كافة الإعدادات 💾</span>
                  </>
                )}
              </button>
            </div>

            {/* Sub-Section Navigation: General Settings vs Printer Management Suite vs Service Material Recipes */}
            <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
              <button
                type="button"
                onClick={() => setSettingsSubSection("general")}
                className={`py-2 px-5 rounded-2xl font-black text-xs transition flex items-center gap-2 cursor-pointer ${
                  settingsSubSection === "general"
                    ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25"
                    : "bg-[#14141e] hover:bg-[#1c1c28] text-slate-300 border border-white/10"
                }`}
              >
                <Settings className="w-4 h-4" />
                <span>إعدادات الهوية والمنظومة العامة ⚙️</span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsSubSection("printers")}
                className={`py-2 px-5 rounded-2xl font-black text-xs transition flex items-center gap-2 cursor-pointer ${
                  settingsSubSection === "printers"
                    ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25"
                    : "bg-[#14141e] hover:bg-[#1c1c28] text-slate-300 border border-white/10"
                }`}
              >
                <Printer className="w-4 h-4 text-amber-400" />
                <span>مركز فحص وإدارة الطابعات الحرارية والـ POS 🖨️</span>
                <span className="py-0.5 px-2 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                  جديد ⚡
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSettingsSubSection("recipes")}
                className={`py-2 px-5 rounded-2xl font-black text-xs transition flex items-center gap-2 cursor-pointer ${
                  settingsSubSection === "recipes"
                    ? "bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/25"
                    : "bg-[#14141e] hover:bg-[#1c1c28] text-slate-300 border border-white/10"
                }`}
              >
                <FlaskConical className="w-4 h-4" />
                <span>ريسبي استهلاك الخامات (لكل خدمة) 🧪</span>
              </button>
            </div>

            {settingsSubSection === "printers" ? (
              <PrinterDiagnosticsTool isModal={false} defaultBranch={activeBranchId} />
            ) : settingsSubSection === "recipes" ? (
              <ServiceRecipesPanel services={services} onRefresh={loadAllData} isWomenTheme={isWomenTheme} />
            ) : (
              <form onSubmit={handleSaveSettings} className="space-y-6">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Quick Shortcut Card to Printer Diagnostics */}
                  <div className="col-span-1 lg:col-span-2 p-4 rounded-3xl bg-gradient-to-r from-amber-500/15 via-[#181824] to-[#141420] border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-md">
                        <Printer className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-black text-white text-xs">هل تواجه مشكلة في طابعة فواتير الكاشير بالفرع أو ترغب في تنزيل تعريف Xprinter؟</h4>
                        <p className="text-[11px] text-slate-400">استخدم أداة الفحص الذكي لكشف الطابعات المتصلة، فك تعليق المنافذ، وتنزيل أحدث التعريفات المعتمدة.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsSubSection("printers")}
                      className="py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 shadow-md shadow-amber-500/20 cursor-pointer shrink-0"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>فتح مركز فحص الطابعات 🖨️</span>
                    </button>
                  </div>
                {/* 1. BRAND & IDENTITY */}
                <div className="p-6 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-4 shadow-xl">
                  <div className="flex items-center gap-2 pb-3 border-b border-white/10 text-amber-400 font-black text-sm">
                    <Sparkles className="w-4 h-4" />
                    <h4>الهوية الملكية واسم الصالون والشعار</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">اسم الصالون (عربي):</label>
                      <input
                        type="text"
                        value={settingsForm.salonNameAr}
                        onChange={(e) => setSettingsForm({ ...settingsForm, salonNameAr: e.target.value })}
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">اسم الصالون (إنجليزي):</label>
                      <input
                        type="text"
                        value={settingsForm.salonNameEn}
                        onChange={(e) => setSettingsForm({ ...settingsForm, salonNameEn: e.target.value })}
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {/* Logo Upload & Preview */}
                  <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
                    <label className="text-slate-300 font-bold block">شعار الصالون (Logo):</label>
                    <div className="flex items-center gap-4">
                      {settingsForm.logoUrl && (
                        <div className="w-16 h-16 rounded-2xl bg-[#0c0c12] border-2 border-amber-500/40 p-1 shrink-0 overflow-hidden shadow-lg flex items-center justify-center">
                          <img
                            src={settingsForm.logoUrl}
                            alt="Logo Preview"
                            className="w-full h-full object-cover rounded-xl"
                            onError={(e: any) => {
                              e.currentTarget.src = "/logo.jpg";
                            }}
                          />
                        </div>
                      )}
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <label className="cursor-pointer py-2 px-3.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            <span>رفع شعار جديد عبر ImgBB 📷</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) =>
                                handleUploadFile(e, (url: string) =>
                                  setSettingsForm((prev) => ({ ...prev, logoUrl: url }))
                                )
                              }
                            />
                          </label>
                          {uploadingImage && (
                            <span className="text-[11px] text-amber-300 animate-pulse flex items-center gap-1">
                              <RefreshCw className="w-3 h-3 animate-spin" /> جارٍ الرفع...
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={settingsForm.logoUrl}
                          onChange={(e) => setSettingsForm({ ...settingsForm, logoUrl: e.target.value })}
                          placeholder="أو ضع رابط الشعار المباشر هنا..."
                          className="w-full py-1.5 px-3 rounded-xl bg-black/60 border border-white/10 text-slate-300 font-mono text-[11px] focus:border-amber-400"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. CONTACTS, HOTLINE & SOCIAL */}
                <div className="p-6 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-4 shadow-xl">
                  <div className="flex items-center gap-2 pb-3 border-b border-white/10 text-amber-400 font-black text-sm">
                    <Phone className="w-4 h-4" />
                    <h4>أرقام التواصل والخط الساخن والروابط</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">الخط الساخن الموحد (Hotline):</label>
                      <input
                        type="text"
                        value={settingsForm.hotline}
                        onChange={(e) => setSettingsForm({ ...settingsForm, hotline: e.target.value })}
                        placeholder="01121537537"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-amber-300 font-mono font-bold focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">رقم الواتساب الرسمي المعتمد:</label>
                      <input
                        type="text"
                        value={settingsForm.whatsappNumber}
                        onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                        placeholder="01121537537"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-emerald-300 font-mono font-bold focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">هاتف صالون دقن الباشا (رجالي):</label>
                      <input
                        type="text"
                        value={settingsForm.hadayekPhone}
                        onChange={(e) => setSettingsForm({ ...settingsForm, hadayekPhone: e.target.value })}
                        placeholder="01210103025"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">هاتف حمام الباشا (حريمي وسبا):</label>
                      <input
                        type="text"
                        value={settingsForm.nasrCityPhone}
                        onChange={(e) => setSettingsForm({ ...settingsForm, nasrCityPhone: e.target.value })}
                        placeholder="01556782015"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">رابط فيسبوك دقن الباشا (رجالي):</label>
                      <input
                        type="text"
                        value={settingsForm.facebookUrl}
                        onChange={(e) => setSettingsForm({ ...settingsForm, facebookUrl: e.target.value })}
                        placeholder="https://www.facebook.com/DaknElbashaSalon"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-sky-400 font-mono text-[11px] focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">رابط فيسبوك حمام الباشا (حريمي وسبا):</label>
                      <input
                        type="text"
                        value={settingsForm.instagramUrl}
                        onChange={(e) => setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })}
                        placeholder="https://www.facebook.com/hammam.elbasha1/"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-pink-400 font-mono text-[11px] focus:border-amber-400"
                      />
                    </div>
                  </div>
                </div>

                {/* 3. BARBER WEEKLY DAY OFF & WORKING HOURS */}
                <div className="p-6 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-4 shadow-xl">
                  <div className="flex items-center gap-2 pb-3 border-b border-white/10 text-amber-400 font-black text-sm">
                    <Scissors className="w-4 h-4" />
                    <h4>العطلة الأسبوعية للحلاقين ومواعيد العمل الرسمية 💈</h4>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="font-bold text-white text-xs block">
                          تفعيل الإجازة الأسبوعية للصالون
                        </span>
                        <span className="text-[11px] text-slate-400">
                          إغلاق الحجوزات وإعلام الزبائن بأن الصالون في عطلة أسبوعية
                        </span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.isDayOffEnabled}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, isDayOffEnabled: e.target.checked })
                          }
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                      <div>
                        <label className="text-slate-300 font-bold block mb-1">
                          يوم العطلة الأسبوعية للحلاقين:
                        </label>
                        <select
                          value={settingsForm.weeklyDayOff}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, weeklyDayOff: e.target.value })
                          }
                          className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-amber-300 font-bold focus:border-amber-400"
                        >
                          <option value="MONDAY">الإثنين (الإجازة الرسمية لصالونات الحلاقة 💈 - موصى بها)</option>
                          <option value="SUNDAY">الأحد</option>
                          <option value="TUESDAY">الثلاثاء</option>
                          <option value="WEDNESDAY">الأربعاء</option>
                          <option value="THURSDAY">الخميس</option>
                          <option value="FRIDAY">الجمعة</option>
                          <option value="SATURDAY">السبت</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-slate-300 font-bold block mb-1">
                          فترات المواعيد (Slot Interval):
                        </label>
                        <select
                          value={settingsForm.bookingSlotInterval}
                          onChange={(e) =>
                            setSettingsForm({
                              ...settingsForm,
                              bookingSlotInterval: Number(e.target.value),
                            })
                          }
                          className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:border-amber-400"
                        >
                          <option value={15}>كل 15 دقيقة</option>
                          <option value={20}>كل 20 دقيقة</option>
                          <option value={30}>كل 30 دقيقة (الافتراضي الملكي)</option>
                          <option value={45}>كل 45 دقيقة</option>
                          <option value={60}>كل 60 دقيقة (ساعة كاملة)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-slate-300 font-bold block mb-1">
                        رسالة التنبيه التي تظهر للعميل في يوم الإجازة:
                      </label>
                      <input
                        type="text"
                        value={settingsForm.dayOffMessage}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, dayOffMessage: e.target.value })
                        }
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-amber-200 text-xs focus:border-amber-400"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">وقت فتح الصالون (بدء الدوام):</label>
                      <input
                        type="text"
                        value={settingsForm.defaultOpenHour}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, defaultOpenHour: e.target.value })
                        }
                        placeholder="12:00 PM"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold focus:border-amber-400"
                      />
                    </div>
                    <div>
                      <label className="text-slate-300 font-bold block mb-1">وقت الإغلاق (انتهاء الدوام):</label>
                      <input
                        type="text"
                        value={settingsForm.defaultCloseHour}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, defaultCloseHour: e.target.value })
                        }
                        placeholder="02:00 AM"
                        className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold focus:border-amber-400"
                      />
                    </div>
                  </div>
                </div>

                {/* 4. RECEIPT CUSTOMIZATION & 15-MIN REMINDER */}
                <div className="p-6 rounded-3xl bg-[#14141e] border border-amber-500/30 space-y-4 shadow-xl">
                  <div className="flex items-center gap-2 pb-3 border-b border-white/10 text-amber-400 font-black text-sm">
                    <Receipt className="w-4 h-4" />
                    <h4>إعدادات بون الحساب ونظام التذكير الذكي (15 دقيقة)</h4>
                  </div>

                  {/* 15-Minute Reminder Policy */}
                  <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Bell className="w-4 h-4 text-sky-400" />
                        <span className="font-bold text-white text-xs">
                          نظام التنبيه التلقائي قبل الموعد الملكي
                        </span>
                      </div>
                      <span className="py-0.5 px-2.5 rounded-full bg-sky-500/20 text-sky-300 font-mono text-[11px] font-bold">
                        {settingsForm.reminderMinutesBefore} دقيقة قبل الموعد
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      يقوم السيستم بإطلاق تنبيه صوتي وشريط ملكي في واجهة العميل عند اقتراب موعده بـ {settingsForm.reminderMinutesBefore} دقيقة لتذكيره بالوصول في الموعد المحدد.
                    </p>
                    <div className="flex items-center gap-2 pt-1">
                      <label className="text-slate-300 font-bold text-xs">تعديل زمن التذكير:</label>
                      <select
                        value={settingsForm.reminderMinutesBefore}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            reminderMinutesBefore: Number(e.target.value),
                          })
                        }
                        className="py-1 px-3 rounded-xl bg-black/60 border border-white/10 text-sky-300 font-mono text-xs focus:border-amber-400"
                      >
                        <option value={10}>قبل الموعد بـ 10 دقائق</option>
                        <option value={15}>قبل الموعد بـ 15 دقيقة (الموصى به)</option>
                        <option value={20}>قبل الموعد بـ 20 دقيقة</option>
                        <option value={30}>قبل الموعد بـ 30 دقيقة</option>
                      </select>
                    </div>
                  </div>

                  {/* Receipt Footer Notes */}
                  <div className="space-y-1.5">
                    <label className="text-slate-300 font-bold block">
                      ديباجة وتذييل الإيصال الحراري المطبوع (Thermal Receipt Footer):
                    </label>
                    <textarea
                      rows={2}
                      value={settingsForm.receiptFooterNotes}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, receiptFooterNotes: e.target.value })
                      }
                      placeholder="سعدنا بخدمتكم في صالون دقن الباشا"
                      className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-amber-300 text-xs focus:border-amber-400 leading-relaxed"
                    />
                    <p className="text-[10px] text-slate-500">
                      ملاحظة: الفاتورة تطبع تلقائياً اسم المتخصص، رقم الكرسي، اسم العميل، عنوان الفرع، وأرقام الاتصال والشكاوى، وتأخذ التذييل أعلاه مباشرة.
                    </p>
                  </div>

                  {/* Emergency Lock */}
                  <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-rose-300 font-bold">
                        <Lock className="w-4 h-4" />
                        <span>قفل المنظومة للصيانة أو الطوارئ</span>
                      </div>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          checked={settingsForm.systemLocked}
                          onChange={(e) =>
                            setSettingsForm({ ...settingsForm, systemLocked: e.target.checked })
                          }
                          className="sr-only peer"
                        />
                        <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-500"></div>
                      </label>
                    </div>
                    {settingsForm.systemLocked && (
                      <input
                        type="text"
                        value={settingsForm.lockMessage}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, lockMessage: e.target.value })
                        }
                        placeholder="رسالة تظهر للعملاء أثناء الصيانة..."
                        className="w-full py-1.5 px-3 rounded-xl bg-black/60 border border-rose-500/40 text-rose-200 text-xs focus:border-rose-400"
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Sticky-like Action Bar */}
              <div className="p-5 rounded-3xl bg-gradient-to-r from-[#161622] via-[#1a1a28] to-[#161622] border-2 border-amber-500/40 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-2xl">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black">
                    👑
                  </div>
                  <div>
                    <h4 className="font-black text-white text-sm">حفظ كافة التغييرات على المنظومة</h4>
                    <p className="text-slate-400 text-xs">
                      يتم تفعيل المواعيد والإعدادات فوراً في واجهة العملاء ونقطة البيع (POS).
                    </p>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="w-full sm:w-auto py-3 px-8 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition flex items-center justify-center gap-2 shadow-xl shadow-amber-500/25 disabled:opacity-50 cursor-pointer"
                >
                  {savingSettings ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جارٍ حفظ الإعدادات...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>اعتماد وحفظ كافة الإعدادات الملكية 💾</span>
                    </>
                  )}
                </button>
              </div>
            </form>
            )}
          </div>
        )}

        {/* ========================================================
            TAB: COMPREHENSIVE STAFF, SPECIALISTS & SALES REPORTS
           ======================================================== */}
        {activeTab === "reports" && (
          <StaffReportsTab
            activeBranchId={activeBranchId}
            branches={visibleBranchesForSwitcher}
            currentUser={currentUser}
            isOwnerOrGM={isOwnerOrGM}
          />
        )}

        {/* ========================================================
            TAB: DISCOUNT REQUESTS & MANAGER APPROVAL LOG
           ======================================================== */}
        {activeTab === "discounts" && canSwitchBranches && (
          <div className="space-y-6 animate-fade-in text-xs">
            <div className="p-5 rounded-3xl bg-[#14141e] border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <Tag className="w-5 h-5 text-amber-400" />
                  <span>إدارة وموافقات الخصومات اللحظية (10% / 20% / 30%) 🏷️</span>
                </h3>
                <p className="text-[11px] text-slate-400">
                  الطلبات المرسلة من الكاشير بكود الفرع لتأكيدها، تعديل نسبتها، أو رفضها مع تسجيل اسم المدير الموافق لتقفيل اليومية
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {visibleBranchesForSwitcher.map((b) => (
                  <div key={`code-badge-${b.id}`} className="py-1.5 px-3 rounded-xl bg-black/50 border border-white/10">
                    <span className="text-slate-400">{b.name}: </span>
                    <strong className="font-mono text-amber-300">{b.discountCode || "BASHA10"}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
              <table className="w-full text-right text-xs">
                <thead className="bg-black/40 text-slate-400 border-b border-white/10">
                  <tr>
                    <th className="p-3">الفاتورة</th>
                    <th className="p-3">الفرع والكاشير</th>
                    <th className="p-3">العميل والبنود</th>
                    <th className="p-3">الأصل والمطلوب</th>
                    <th className="p-3">الحالة / القرار</th>
                    <th className="p-3">الإجراء المباشر</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {discountRequests.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-10 text-center text-slate-500 font-bold">
                        لا توجد طلبات خصم مسجلة حتى الآن
                      </td>
                    </tr>
                  ) : (
                    discountRequests.map((req) => {
                      const chosenPct = modifyPercentMap[req.id] ?? req.requestedPercent;
                      let items: any[] = [];
                      try {
                        items = JSON.parse(req.itemsSummary || "[]");
                      } catch {}
                      return (
                        <tr key={req.id} className="hover:bg-white/5">
                          <td className="p-3 font-mono font-black text-amber-400">
                            #{req.ticketNumber}
                            <span className="block text-[10px] text-slate-500">
                              كود: {req.discountCodeUsed}
                            </span>
                          </td>
                          <td className="p-3">
                            <strong className="text-white block">{req.branch?.name}</strong>
                            <span className="text-[11px] text-sky-300">الكاشير: {req.cashierName}</span>
                          </td>
                          <td className="p-3 max-w-xs">
                            <strong className="text-white block">{req.customerName}</strong>
                            <span className="text-[10px] text-slate-400">
                              {items.map((it: any) => `${it.name} (${it.price}ج)`).join("، ") || "-"}
                            </span>
                          </td>
                          <td className="p-3 font-mono">
                            <span className="text-slate-300 block">الأصل: {req.originalAmount} ج</span>
                            <strong className="text-amber-300">
                              المطلوب: {req.requestedPercent}% (-{req.discountAmount} ج)
                            </strong>
                          </td>
                          <td className="p-3">
                            <span
                              className={`py-0.5 px-2.5 rounded-full text-[10px] font-black border ${
                                req.status === "PENDING"
                                  ? "bg-amber-500/20 text-amber-300 border-amber-500/40 animate-pulse"
                                  : req.status === "REJECTED"
                                  ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                                  : "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                              }`}
                            >
                              {req.status === "PENDING"
                                ? "بانتظار الموافقة ⏳"
                                : req.status === "REJECTED"
                                ? "مرفوض ❌"
                                : req.status === "MODIFIED"
                                ? `تم التعديل إلى ${req.approvedPercent}% ✅`
                                : `معتمد ${req.approvedPercent}% ✅`}
                            </span>
                            {req.reviewedByName && (
                              <span className="block text-[10px] text-slate-400 mt-1">
                                بواسطة: <strong className="text-white">{req.reviewedByName}</strong>
                              </span>
                            )}
                          </td>
                          <td className="p-3">
                            {req.status === "PENDING" ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleReviewDiscountRequest(req.id, "ACCEPT")}
                                  className="py-1 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] cursor-pointer"
                                >
                                  قبول {req.requestedPercent}% ✅
                                </button>
                                <select
                                  value={chosenPct}
                                  onChange={(e) =>
                                    setModifyPercentMap((prev) => ({
                                      ...prev,
                                      [req.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="py-1 px-1.5 rounded-lg bg-black/70 border border-white/15 text-amber-300 font-mono font-bold text-[11px]"
                                >
                                  {[5, 10, 15, 20, 25, 30].map((p) => (
                                    <option key={p} value={p}>{p}%</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleReviewDiscountRequest(req.id, "MODIFY", chosenPct)}
                                  className="py-1 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] cursor-pointer"
                                >
                                  تعديل ✏️
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReviewDiscountRequest(req.id, "REJECT")}
                                  className="py-1 px-2 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 font-bold text-[11px] cursor-pointer"
                                >
                                  رفض ❌
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-500 text-[11px]">مغلق</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 13. ATTENDANCE & STAFF PUNCH TAB */}
        {activeTab === "attendance" && (
          <AttendanceManagementTab
            branches={branches}
            users={users}
            isWomenTheme={isWomenTheme}
            isNewSkinTheme={isNewSkinTheme}
            activeBranchId={activeBranchId}
            showToast={showToast}
            currentUser={currentUser}
          />
        )}

        {/* 14. CCTV & LIVE SECURITY SURVEILLANCE TAB (MAESTRO & BASHA ONLY) */}
        {activeTab === "cctv" && isOwnerOrGM && (
          <CCTVMonitoringTab
            branches={branches}
            currentUser={currentUser}
            isWomenTheme={isWomenTheme}
            isNewSkinTheme={isNewSkinTheme}
            showToast={showToast}
          />
        )}

        {/* 15. STAFF ARCHIVE & CAREERS RECRUITMENT TAB */}
        {activeTab === "hr" && (
          <StaffArchiveManagementTab
            branches={branches}
            currentUser={currentUser}
            isWomenTheme={isWomenTheme}
            isNewSkinTheme={isNewSkinTheme}
            showToast={showToast}
          />
        )}
      </main>

      {/* ─────────────────────────────────────────────────────────────
          5. MODALS
         ───────────────────────────────────────────────────────────── */}
      {/* 1. SPECIALIST MODAL */}
      {showSpecialistModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-md bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white">إضافة / تعديل متخصص حلاقة</h3>
              <button onClick={() => setShowSpecialistModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveSpecialist} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">الاسم:</label>
                <input
                  type="text"
                  required
                  value={specForm.name}
                  onChange={(e) => setSpecForm({ ...specForm, name: e.target.value })}
                  placeholder="مثال: كابتن حسام الباشا أو مدام أمينة المغربية"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">المسمى المهني والتخصص:</label>
                  <input
                    type="text"
                    value={specForm.title}
                    onChange={(e) => setSpecForm({ ...specForm, title: e.target.value })}
                    placeholder="كبير خبراء التصفيف والحلاقة"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">رقم الهاتف:</label>
                  <input
                    type="text"
                    value={specForm.phone}
                    onChange={(e) => setSpecForm({ ...specForm, phone: e.target.value })}
                    placeholder="010XXXXXXXX"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="space-y-1.5 p-3 rounded-2xl bg-black/40 border border-white/10">
                <label className="text-slate-300 font-bold block text-xs">
                  الصورة الشخصية للمتخصص (رفع فوري عبر ImgBB 📷):
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400 bg-black shrink-0 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={specForm.photo || "/logo.jpg"}
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>{uploadingImage ? "جاري الرفع على ImgBB..." : "اختر صورة للمتخصص لرفعها 📷"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) =>
                          handleUploadFile(e, (url) => setSpecForm((prev) => ({ ...prev, photo: url })))
                        }
                      />
                    </label>
                    <input
                      type="text"
                      value={specForm.photo}
                      onChange={(e) => setSpecForm({ ...specForm, photo: e.target.value })}
                      placeholder="رابط ImgBB المولد تلقائياً"
                      className="w-full py-1 px-2.5 rounded-lg bg-black/60 border border-white/10 text-white font-mono text-[10px] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الفرع:</label>
                  <select
                    value={specForm.branchId}
                    onChange={(e) => setSpecForm({ ...specForm, branchId: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">رقم الكرسي:</label>
                  <input
                    type="number"
                    min={1}
                    value={specForm.chairNumber}
                    onChange={(e) => setSpecForm({ ...specForm, chairNumber: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">نظام الحساب:</label>
                <select
                  value={specForm.payType}
                  onChange={(e) => setSpecForm({ ...specForm, payType: e.target.value })}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                >
                  <option value="DAILY">راتب يومي</option>
                  <option value="WEEKLY">راتب أسبوعي</option>
                  <option value="MONTHLY">راتب شهري</option>
                  <option value="COMMISSION_ONLY">عمولة فقط (%)</option>
                  <option value="SALARY_PLUS_COMMISSION">راتب أساسي + عمولة (%)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الراتب الأساسي (ج.م):</label>
                  <input
                    type="number"
                    min={0}
                    value={specForm.baseSalary}
                    onChange={(e) => setSpecForm({ ...specForm, baseSalary: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">نسبة العمولة (%):</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={specForm.commissionRate}
                    onChange={(e) => setSpecForm({ ...specForm, commissionRate: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition mt-2"
              >
                حفظ بيانات المتخصص 💾
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. USER MODAL (CREATE & FULL EDIT) */}
      {showUserModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-md bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white">
                {editingUser ? `تعديل المستخدم (${editingUser.name})` : "إضافة مستخدم جديد للطاقم"}
              </h3>
              <button onClick={() => setShowUserModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">الاسم بالكامل:</label>
                <input
                  type="text"
                  required
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  placeholder="مثال: أحمد عبد الرحمن"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">اسم الدخول (Username):</label>
                  <input
                    type="text"
                    required
                    value={userForm.username}
                    onChange={(e) => setUserForm({ ...userForm, username: e.target.value })}
                    placeholder="cashier-nasr"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">رمز PIN السري (6 أرقام):</label>
                  <input
                    type="password"
                    maxLength={6}
                    value={userForm.pin}
                    onChange={(e) => setUserForm({ ...userForm, pin: e.target.value })}
                    placeholder="157230"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono text-center tracking-widest focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  {editingUser ? "كلمة المرور (اتركها فارغة للاحتفاظ بالحالية):" : "كلمة المرور:"}
                </label>
                <input
                  type="password"
                  required={!editingUser}
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  placeholder={editingUser ? "••••••••" : "كلمة المرور"}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الدور والصلاحية:</label>
                  <select
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                  >
                    {(currentUser?.username === "maestro" || currentUser?.role === "owner" || currentUser?.role === "general_manager") && (
                      <option value="owner">المالك الأساسي (Owner)</option>
                    )}
                    <option value="general_manager">المدير العام للمجموعة 🏢👑</option>
                    <option value="operations_manager">مدير عمليات (دقن الباشا + حمام الباشا) 👔</option>
                    <option value="sales">طقم السيلز والحجوزات 📅</option>
                    <option value="booking_dispatcher">مسئول الحجوزات المركزي لكافة الفروع</option>
                    <option value="warehouse_manager">مسئول المخزن العام ومستلزمات الفروع</option>
                    <option value="manager">مدير فرع</option>
                    <option value="cashier">كاشير نقطة البيع POS</option>
                    <option value="specialist">متخصص / خبيرة (حلاقة أو سبا)</option>
                    <option value="buffet">بوفيه وضيافة ☕</option>
                    <option value="worker">عامل صالون وضيافة</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الفرع التابع له:</label>
                  <select
                    value={userForm.branchId}
                    onChange={(e) => setUserForm({ ...userForm, branchId: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="">إشراف عام على كل الفروع</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">رقم الهاتف:</label>
                <input
                  type="tel"
                  value={userForm.phone}
                  onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                  placeholder="01121537537"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition mt-2 shadow-lg shadow-amber-500/20"
              >
                {editingUser ? "حفظ التعديلات على المستخدم 💾" : "إضافة المستخدم الآن 👤"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 3. OFFER MODAL (CREATE & FULL EDIT) */}
      {showOfferModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-lg bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white">
                {editingOffer ? `تعديل العرض الملكي (${editingOffer.titleAr})` : "إضافة عرض ملكي جديد 👑"}
              </h3>
              <button onClick={() => setShowOfferModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveOffer} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">عنوان العرض / الباكدج:</label>
                <input
                  type="text"
                  required
                  value={offerForm.titleAr}
                  onChange={(e) => setOfferForm({ ...offerForm, titleAr: e.target.value })}
                  placeholder="مثال: عرض العريس الملكي المتكامل"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">السعر الحالي (ج.م):</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={offerForm.price}
                    onChange={(e) => setOfferForm({ ...offerForm, price: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold text-amber-400"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">السعر الأصلي (ج.م):</label>
                  <input
                    type="number"
                    value={offerForm.oldPrice}
                    onChange={(e) => setOfferForm({ ...offerForm, oldPrice: e.target.value as any })}
                    placeholder="4000"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">الشارة الترويجية (Badge):</label>
                  <input
                    type="text"
                    value={offerForm.badge}
                    onChange={(e) => setOfferForm({ ...offerForm, badge: e.target.value })}
                    placeholder="خصم 46% 🔥"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5 p-3 rounded-2xl bg-black/40 border border-white/10">
                <label className="text-slate-300 font-bold block text-xs">
                  فلاير أو صورة العرض الإعلانية (رفع مباشر 📷):
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400 bg-black shrink-0 flex items-center justify-center">
                    {offerForm.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={offerForm.image}
                        alt="Flyer Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Upload className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>{uploadingImage ? "جاري رفع الصورة..." : "اختر فلاير العرض لرفعه 📷"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) =>
                          handleUploadFile(e, (url) => setOfferForm((prev) => ({ ...prev, image: url })))
                        }
                      />
                    </label>
                    <input
                      type="text"
                      value={offerForm.image}
                      onChange={(e) => setOfferForm({ ...offerForm, image: e.target.value })}
                      placeholder="اختياري: ارفع صورة أو الصق رابطها هنا"
                      className="w-full py-1 px-2.5 rounded-lg bg-black/60 border border-white/10 text-white font-mono text-[10px] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الفرع المتاح به العرض:</label>
                  <select
                    value={offerForm.branchId}
                    onChange={(e) => setOfferForm({ ...offerForm, branchId: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  >
                    <option value="">متاح في جميع الفروع 📍</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">ترتيب الظهور:</label>
                  <input
                    type="number"
                    min={1}
                    value={offerForm.sortOrder}
                    onChange={(e) => setOfferForm({ ...offerForm, sortOrder: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">وصف العرض المختصر:</label>
                <input
                  type="text"
                  value={offerForm.description}
                  onChange={(e) => setOfferForm({ ...offerForm, description: e.target.value })}
                  placeholder="تجربة متكاملة تخليك في أفضل لوك قبل أهم يوم في حياتك"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  المميزات والمراحل (اكتب كل ميزة في سطر منفصل):
                </label>
                <textarea
                  rows={4}
                  value={offerForm.features}
                  onChange={(e) => setOfferForm({ ...offerForm, features: e.target.value })}
                  placeholder="قص شعر وتدريج ملكي احترافي&#10;تحديد ورسم الذقن بالبخار&#10;تنظيف بشرة هيدروفيشيل 11 مرحلة&#10;مساج كامل للجسم"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition mt-2 shadow-lg shadow-amber-500/20"
              >
                {editingOffer ? "حفظ تعديلات العرض الملكي 👑" : "نشر العرض الملكي الآن 👑"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4. PAYOUT / ADVANCE MODAL */}
      {showPayoutModal && payoutSpecialist && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-sm bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">تسجيل حركة مالية</h3>
                <p className="text-[11px] text-amber-300 font-bold">{payoutSpecialist.name}</p>
              </div>
              <button onClick={() => setShowPayoutModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleRecordPayout} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">نوع الحركة:</label>
                <select
                  value={payoutType}
                  onChange={(e) => setPayoutType(e.target.value)}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                >
                  <option value="ADVANCE_WITHDRAWAL">سلفة على الحساب 💸</option>
                  <option value="SALARY_PAYOUT">صرف راتب / أجر كامل 💰</option>
                  <option value="BONUS">مكافأة إضافية 🎁</option>
                  <option value="DEDUCTION">خصم 🔻</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">المبلغ (ج.م):</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(Number(e.target.value))}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">ملاحظات أو بيان:</label>
                <input
                  type="text"
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                  placeholder="مثال: سلفة نقدية من الخزينة"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition"
              >
                تأكيد وتسجيل الحركة 💵
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SHIFT ATTENDANCE & REASON MODAL */}
      {showShiftStatusModal && statusTargetSpecialist && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-sm bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white">تحديد حالة الوردية والحضور</h3>
                <p className="text-[11px] text-amber-300 font-bold">{statusTargetSpecialist.name}</p>
              </div>
              <button onClick={() => setShowShiftStatusModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveShiftStatus} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">الحالة المطلوبة:</label>
                <select
                  value={newShiftStatus}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewShiftStatus(val);
                    if (val === "AVAILABLE" && !shiftStatusReason) setShiftStatusReason("حاضر وبدأ الوردية");
                    if (val === "OFF_DUTY" && !shiftStatusReason) setShiftStatusReason("انتهت الوردية وغادر الصالون");
                    if (val === "DAY_OFF" && !shiftStatusReason) setShiftStatusReason("إجازة رسمية / أسبوعية");
                    if (val === "BREAK" && !shiftStatusReason) setShiftStatusReason("استراحة قصيرة");
                    if (val === "ABSENT" && !shiftStatusReason) setShiftStatusReason("غائب بدون إذن");
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                >
                  <option value="AVAILABLE">🟢 حاضر ومتاح وبدأ الوردية</option>
                  <option value="WITH_CLIENT">💺 على الكرسي مع عميل</option>
                  <option value="BREAK">☕ في استراحة مؤقتة</option>
                  <option value="OFF_DUTY">🏠 انتهت الوردية ومشي (تعطيل اليوم)</option>
                  <option value="DAY_OFF">🏖️ إجازة رسمية (تعطيل اليوم)</option>
                  <option value="ABSENT">🔴 غائب بدون إذن (تعطيل اليوم)</option>
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">سبب التعطيل / الملاحظة (يظهر للعميل والإدارة):</label>
                <input
                  type="text"
                  value={shiftStatusReason}
                  onChange={(e) => setShiftStatusReason(e.target.value)}
                  placeholder="مثال: إجازة أسبوعية، راحة غداء، غادر بعد انتهاء الوردية"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {["بدأ الوردية الصباحية", "راحة غداء ☕", "انتهت الوردية ومشي 🏠", "إجازة أسبوعية 🏖️", "إجازة مرضية 🏥"].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setShiftStatusReason(chip)}
                      className="text-[10px] py-0.5 px-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/5 transition"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition mt-2 shadow-lg shadow-amber-500/20"
              >
                تطبيق وتحديث حالة الوردية 💈
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. SERVICE MODAL */}
      {showServiceModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-md bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white">
                {editingService ? `تعديل خدمة (${editingService.nameAr})` : "إضافة خدمة تجميل جديدة"}
              </h3>
              <button onClick={() => setShowServiceModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveService} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">اسم الخدمة (عربي):</label>
                <input
                  type="text"
                  required
                  value={serviceForm.nameAr}
                  onChange={(e) => setServiceForm({ ...serviceForm, nameAr: e.target.value })}
                  placeholder="مثال: حلاقة شعر ملكية كلاسيك"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">السعر (ج.م):</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={serviceForm.price}
                    onChange={(e) => setServiceForm({ ...serviceForm, price: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold text-amber-400 focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">المدة التقديرية (بالدقائق):</label>
                  <input
                    type="number"
                    min={5}
                    value={serviceForm.durationMinutes}
                    onChange={(e) => setServiceForm({ ...serviceForm, durationMinutes: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">القسم والتصنيف:</label>
                  <select
                    value={serviceForm.category}
                    onChange={(e) => setServiceForm({ ...serviceForm, category: e.target.value })}
                    className={`w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none ${
                      isNewSkinTheme
                        ? "focus:border-teal-400"
                        : isWomenTheme
                        ? "focus:border-rose-400"
                        : "focus:border-amber-400"
                    }`}
                  >
                    {isNewSkinTheme ? (
                      <>
                        <optgroup label="🧖‍♀️ حجرة الاسكين (Skin Care Room)">
                          <option value="NEWSKIN_PEDICURE">باديكير سبا إيطالي علاجي 💅</option>
                          <option value="NEWSKIN_MICRO">مايكروبليدينج وتوريد شفايف ✨</option>
                          <option value="NEWSKIN_DERMA">ديرمابن وميزوثيرابي نضارة 🔬</option>
                        </optgroup>
                        <optgroup label="⚡ حجرة الليزر (Laser Room)">
                          <option value="NEWSKIN_LASER">إزالة شعر بالليزر البارد ⚡</option>
                        </optgroup>
                      </>
                    ) : isWomenTheme ? (
                      <>
                        <option value="LADIES_SPA">حمام مغربي وسبا ومساج 🧖‍♀️</option>
                        <option value="LADIES_SKIN">تنظيف بشرة وهيدروفيشل الذهب 24K ✨</option>
                        <option value="LADIES_HAIR">تصفيف شعر وبروتين وصبغات حريمي 💇‍♀️</option>
                      </>
                    ) : isMenTheme ? (
                      <>
                        <option value="HAIR">شعر وقص كلاسيك ✂️</option>
                        <option value="BEARD">دقن وتحديد بالبخار 🧔</option>
                        <option value="VIP_PACKAGES">باكدجات ملكية وعرسان 👑</option>
                        <option value="SKIN_CARE">عناية بالبشرة وماسكات 🔥</option>
                        <option value="COLOR_KERATIN">فرد وصبغة وبروتين رجالي 💆</option>
                        <option value="KIDS">قصات أطفال وأولاد 👶</option>
                      </>
                    ) : (
                      <>
                        <optgroup label="💎 مركز كير إن كيف VIP (ليزر وعناية بالبشرة)">
                          <option value="NEWSKIN_PEDICURE">باديكير سبا إيطالي علاجي 💅</option>
                          <option value="NEWSKIN_MICRO">مايكروبليدينج وتوريد شفايف ✨</option>
                          <option value="NEWSKIN_DERMA">ديرمابن وميزوثيرابي نضارة 🔬</option>
                          <option value="NEWSKIN_LASER">إزالة شعر بالليزر البارد ⚡</option>
                        </optgroup>
                        <optgroup label="🧖‍♀️ خدمات حمام الباشا (حريمي وسبا)">
                          <option value="LADIES_SPA">حمام مغربي وسبا ومساج 🧖‍♀️</option>
                          <option value="LADIES_SKIN">تنظيف بشرة وهيدروفيشل الذهب 24K ✨</option>
                          <option value="LADIES_HAIR">تصفيف شعر وبروتين وصبغات حريمي 💇‍♀️</option>
                        </optgroup>
                        <optgroup label="💈 خدمات صالون دقن الباشا (رجالي)">
                          <option value="HAIR">شعر وقص كلاسيك ✂️</option>
                          <option value="BEARD">دقن وتحديد بالبخار 🧔</option>
                          <option value="VIP_PACKAGES">باكدجات ملكية وعرسان 👑</option>
                          <option value="SKIN_CARE">عناية بالبشرة وماسكات 🔥</option>
                          <option value="COLOR_KERATIN">فرد وصبغة وبروتين رجالي 💆</option>
                          <option value="KIDS">قصات أطفال وأولاد 👶</option>
                        </optgroup>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">حالة الخدمة:</label>
                  <select
                    value={serviceForm.isActive ? "true" : "false"}
                    onChange={(e) => setServiceForm({ ...serviceForm, isActive: e.target.value === "true" })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  >
                    <option value="true">نشط ومتاح للحجز 🟢</option>
                    <option value="false">معطل ومخفي 🔴</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5 p-3 rounded-2xl bg-black/40 border border-white/10">
                <label className="text-slate-300 font-bold block text-xs">
                  صورة الخدمة (رفع مباشر 📷):
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400 bg-black shrink-0 flex items-center justify-center">
                    {serviceForm.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={serviceForm.image}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Upload className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>{uploadingImage ? "جاري رفع الصورة..." : "اختر صورة للخدمة لرفعها 📷"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) =>
                          handleUploadFile(e, (url) => setServiceForm((prev) => ({ ...prev, image: url })))
                        }
                      />
                    </label>
                    <input
                      type="text"
                      value={serviceForm.image}
                      onChange={(e) => setServiceForm({ ...serviceForm, image: e.target.value })}
                      placeholder="اختياري: ارفع صورة أو الصق رابطها هنا"
                      className="w-full py-1 px-2.5 rounded-lg bg-black/60 border border-white/10 text-white font-mono text-[10px] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">وصف الخدمة:</label>
                <textarea
                  rows={2}
                  value={serviceForm.description}
                  onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                  placeholder="تفاصيل الخدمة وما تقدمه للزبون..."
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition mt-2 shadow-lg shadow-amber-500/20"
              >
                {editingService ? "حفظ تعديلات الخدمة 💈" : "إضافة ونشر الخدمة 💈"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 6. BRANCH MODAL */}
      {showBranchModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans" dir="rtl">
          <div className="relative w-full max-w-sm bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white">إضافة فرع جديد لمجموعة الباشا</h3>
              <button onClick={() => setShowBranchModal(false)} className="text-slate-400 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveBranch} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">اسم الفرع:</label>
                <input
                  type="text"
                  required
                  value={branchForm.name}
                  onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                  placeholder="مثال: فرع المهندسين"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">كود الفرع:</label>
                <input
                  type="text"
                  required
                  value={branchForm.code}
                  onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })}
                  placeholder="BR-MOHANDESSIN"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">العنوان التفصيلي:</label>
                <input
                  type="text"
                  required
                  value={branchForm.address}
                  onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                  placeholder="شارع جامعة الدول العربية"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">رقم الهاتف والواتساب:</label>
                <input
                  type="tel"
                  required
                  value={branchForm.phone}
                  onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value, whatsapp: e.target.value })}
                  placeholder="01121537537"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition cursor-pointer"
              >
                حفظ وإضافة الفرع 📍
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. PRODUCT & RAW MATERIALS MODAL (CREATE / EDIT & LIVE IMGBB)
         ───────────────────────────────────────────────────────────── */}
      {showProductModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans"
          dir="rtl"
        >
          <div className="relative w-full max-w-lg bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <span>🛍️</span>
                <span>{editingProduct ? `تعديل الصنف (${editingProduct.nameAr})` : "إضافة منتج أو خامة جديدة للمخزن"}</span>
              </h3>
              <button
                onClick={() => {
                  setShowProductModal(false);
                  setEditingProduct(null);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
              {/* Category with Optgroups */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">نوع وتصنيف الصنف:</label>
                <select
                  value={productForm.category}
                  onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                >
                  <optgroup label="🛍️ منتجات بيع للعملاء">
                    <option value="STYLING">تصفيف شعر وواكس ومات (STYLING)</option>
                    <option value="BEARD_CARE">عناية باللحية وزيوت وسيروم (BEARD_CARE)</option>
                    <option value="SKIN_CARE">عناية بالبشرة وماسكات وغسول (SKIN_CARE)</option>
                    <option value="PERFUMES">عطور رجالية ومخمرية نسائية VIP (PERFUMES)</option>
                  </optgroup>
                  <optgroup label="💈 خامات ومستلزمات تشغيل الصالون">
                    <option value="SUPPLIES">خامات حلاقة وتشغيل (شفرات، قطن، فازلين، شمع)</option>
                    <option value="COLOR_SUPPLIES">خامات صبغات وتلوين وأكسجين (COLOR)</option>
                    <option value="PROTEIN_SUPPLIES">خامات بروتين ومعالجات وكيراتين (PROTEIN)</option>
                    <option value="ACCESSORIES">مناشف ومستلزمات تعقيم وأدوات صالون</option>
                  </optgroup>
                </select>
              </div>

              {/* Name */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">اسم الصنف أو الخامة بالعربي:</label>
                <input
                  type="text"
                  required
                  value={productForm.nameAr}
                  onChange={(e) => setProductForm({ ...productForm, nameAr: e.target.value })}
                  placeholder="مثال: شمع شعر عنبر تثبيت 24 ساعة أو شفرات حلاقة دوركو تيتانيوم"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              {/* Branch */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">الفرع المتاح به الصنف:</label>
                {isOwnerOrGM ? (
                  <select
                    value={productForm.branchId}
                    onChange={(e) => setProductForm({ ...productForm, branchId: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  >
                    <option value="">متاح بجميع الفروع (عام للمنظومة)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold text-xs flex items-center gap-2">
                    <Lock className={`w-3.5 h-3.5 ${isWomenTheme ? "text-rose-400" : "text-amber-400"}`} />
                    <span>{branches.find((b) => b.id === activeBranchId)?.name || "فرعك المعتمد"}</span>
                  </div>
                )}
              </div>

              {/* Price & Cost */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    سعر البيع للزبون (ج.م):
                    <span className="text-[10px] text-amber-300 mr-1">(0 للخامات)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">سعر الشراء / التكلفة (ج.م):</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={productForm.costPrice}
                    onChange={(e) => setProductForm({ ...productForm, costPrice: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              {/* Stock & Min Alert */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الكمية المتاحة بالمخزن:</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={productForm.stockQty}
                    onChange={(e) => setProductForm({ ...productForm, stockQty: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">حد التنبيه عند نقص المخزون:</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={productForm.minStockAlert}
                    onChange={(e) => setProductForm({ ...productForm, minStockAlert: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              {/* Barcode */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">الباركود (اختياري):</label>
                <input
                  type="text"
                  value={productForm.barcode}
                  onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })}
                  placeholder="مثال: SUP-001 أو باركود العبوة"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                />
              </div>

              {/* ImgBB Direct Upload & Preview */}
              <div className="space-y-1.5 p-3 rounded-2xl bg-black/40 border border-white/10">
                <label className="text-slate-300 font-bold block text-xs">
                  صورة الصنف (رفع فوري ومباشر عبر ImgBB 📷):
                </label>
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-amber-400 bg-black shrink-0 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={
                        productForm.image ||
                        "https://images.unsplash.com/photo-1527799820374-dcf8d9d4a388?w=500&auto=format&fit=crop&q=80"
                      }
                      alt="Preview"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-1.5">
                    <label className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-400/30 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>{uploadingImage ? "جاري الرفع على ImgBB..." : "اختر صورة لرفعها من جهازك 📷"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) =>
                          handleUploadFile(e, (url: string) => {
                            setProductForm((prev) => ({ ...prev, image: url }));
                            showToast("success", "تم رفع صورة الصنف بنجاح عبر ImgBB 📸");
                          })
                        }
                      />
                    </label>
                    <input
                      type="text"
                      value={productForm.image}
                      onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                      placeholder="أو اكتب رابط الصورة هنا"
                      className="w-full py-1.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white text-[11px] font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                {editingProduct ? "حفظ التعديلات على الصنف 💾" : "حفظ وإضافة الصنف للمخزن 🛍️"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          5. TREASURY EXPENSE MODAL (تسجيل مصروف / نثريات)
         ───────────────────────────────────────────────────────────── */}
      {showExpenseModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans"
          dir="rtl"
        >
          <div className="relative w-full max-w-md bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-400" />
                <h3 className="text-sm font-black text-white">تسجيل مصروف / نثريات من الخزينة</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowExpenseModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">بند وتصنيف المصروف:</label>
                <select
                  value={expenseForm.category}
                  onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                >
                  <option value="SUPPLIES">مستلزمات وخامات حلاقة وعناية 🧴</option>
                  <option value="REFRESHMENTS">ضيافة وبوفيه ومشروبات زبائن ☕</option>
                  <option value="RENT_UTILITIES">إيجار وكهرباء ومياه وإنترنت ⚡</option>
                  <option value="MAINTENANCE">صيانة ونظافة وأدوات صالون 🧹</option>
                  <option value="MARKETING">تسويق ودعاية وإعلانات 📢</option>
                  <option value="GENERAL">نثريات ومصروفات عامة 🧾</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">المبلغ (ج.م):</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={expenseForm.amount || ""}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })}
                    placeholder="0"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">طريقة الصرف:</label>
                  <select
                    value={expenseForm.paymentMethod}
                    onChange={(e) => setExpenseForm({ ...expenseForm, paymentMethod: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                  >
                    <option value="CASH">كاش من درج الخزينة 💵</option>
                    <option value="INSTAPAY">انستاباي InstaPay ⚡</option>
                    <option value="VODAFONE_CASH">فودافون كاش 📱</option>
                    <option value="CARD">فيزا / بطاقة بنكية 💳</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">البيان والغرض من المصروف:</label>
                <input
                  type="text"
                  required
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  placeholder="مثال: شراء كحول وشفرات حلاقة دوركو تيتانيوم"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  اسم المستلم أو الجهة المصروف لها (اختياري):
                </label>
                <input
                  type="text"
                  value={expenseForm.recipientName}
                  onChange={(e) => setExpenseForm({ ...expenseForm, recipientName: e.target.value })}
                  placeholder="مثال: مندوب شركة الأدوات أو المحاسب"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              {branches.length > 1 && (
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الفرع المنسوب إليه المصروف:</label>
                  <select
                    value={expenseForm.branchId || branches[0]?.id}
                    onChange={(e) => setExpenseForm({ ...expenseForm, branchId: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300">
                ⚠️ سيتم خصم هذا المبلغ فورياً من رصيد الخزينة والدرج للفرع المختار، وتسجيله في كشف الحسابات العام.
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                تأكيد وتسجيل المصروف بالخزينة 🧾
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. ADMIN CLOSE SHIFT MODAL (إقفال واعتماد الوردية وتسليم النقدية)
         ───────────────────────────────────────────────────────────── */}
      {showAdminCloseShiftModal && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex justify-center items-start sm:items-center py-6 sm:py-10 px-3 font-sans"
          dir="rtl"
        >
          <div className="relative w-full max-w-lg my-auto bg-[#12121a] border border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
              <div className="flex items-center gap-2">
                <Lock className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="text-sm font-black text-white">إقفال واعتماد وردية الخزينة والتسليم</h3>
                  <p className="text-[11px] text-amber-300 font-bold">
                    وردية #{adminOpenShift?.shiftNumber || 1} • {adminOpenShift?.branch?.name || "الفرع الحالي"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminCloseShiftModal(false)}
                className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto pr-1 space-y-3 flex-1 text-xs">

            {/* Live Shift Breakdown Statistics */}
            <div className="p-4 rounded-2xl bg-black/60 border border-white/10 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2 pb-2 border-b border-white/10">
                <div>
                  <span className="text-slate-400 block text-[10px]">الكاشير المسؤول:</span>
                  <span className="text-white font-bold">{adminOpenShift?.openedBy || currentUser?.name}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">وقت بدء الوردية:</span>
                  <span className="text-amber-300 font-mono text-[11px]">
                    {adminOpenShift?.openedAt
                      ? new Date(adminOpenShift.openedAt).toLocaleTimeString("ar-EG", {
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
                    {adminShiftStats?.servicesTotal || 0} ج
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                  <span className="text-slate-400 block text-[10px]">إيراد المنتجات:</span>
                  <span className="font-mono font-bold text-white">
                    {adminShiftStats?.retailTotal || 0} ج
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                  <span className="text-slate-400 block text-[10px]">سلف المختصين:</span>
                  <span className="font-mono font-bold text-rose-300">
                    -{adminShiftStats?.advancesPayouts || 0} ج
                  </span>
                </div>
                <div className="p-2 rounded-xl bg-white/5 border border-white/5">
                  <span className="text-slate-400 block text-[10px]">المصروفات:</span>
                  <span className="font-mono font-bold text-rose-300">
                    -{adminShiftStats?.expensesTotal || 0} ج
                  </span>
                </div>
              </div>

              {/* Payment Methods Breakdown */}
              <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px]">
                <span className="text-slate-400 font-bold">المقبوضات:</span>
                <span className="font-mono text-slate-300">
                  كاش: <strong className="text-amber-300">{adminShiftStats?.cashCollected || 0} ج</strong> • 
                  إلكتروني:{" "}
                  <strong className="text-sky-300">
                    {(adminShiftStats?.visaCollected || 0) +
                      (adminShiftStats?.instapayCollected || 0) +
                      (adminShiftStats?.vodafoneCollected || 0)}{" "}
                    ج
                  </strong>
                </span>
              </div>

              {/* Expected Cash in Drawer */}
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between">
                <div>
                  <span className="text-xs font-black text-amber-300 block">النقدية المحسوبة المتوقعة بالدرج:</span>
                  <span className="text-[10px] text-slate-400">كاش المقبوضات - سلف الكاش - مصروفات الكاش</span>
                </div>
                <span className="text-lg font-mono font-black text-amber-400">
                  {adminShiftStats?.expectedCash || 0} ج.م
                </span>
              </div>
            </div>

            <form onSubmit={handleAdminExecuteCloseShift} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  النقدية الفعلية بعد الجرد بالدرج (ج.م) *:
                </label>
                <input
                  type="number"
                  required
                  value={adminShiftForm.actualCash}
                  onChange={(e) =>
                    setAdminShiftForm({ ...adminShiftForm, actualCash: Number(e.target.value) })
                  }
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold text-base focus:border-amber-400"
                />
              </div>

              {/* Live difference indicator */}
              {(() => {
                const diff =
                  Number(adminShiftForm.actualCash) - Number(adminShiftStats?.expectedCash || 0);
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
                    value={adminShiftForm.handedTo}
                    onChange={(e) => setAdminShiftForm({ ...adminShiftForm, handedTo: e.target.value })}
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
                        onClick={() => setAdminShiftForm({ ...adminShiftForm, handedTo: opt })}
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
                  value={adminShiftForm.notes}
                  onChange={(e) => setAdminShiftForm({ ...adminShiftForm, notes: e.target.value })}
                  placeholder="أي ملاحظات حول التوريد أو الوردية"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>إقفال الوردية وتسليم النقدية للمالك 🔒</span>
              </button>
            </form>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6. RESCHEDULE / ALTERNATIVE APPOINTMENT MODAL
         ───────────────────────────────────────────────────────────── */}
      {showRescheduleModal && rescheduleTargetBooking && (
        <div
          className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans animate-fade-in"
          dir="rtl"
        >
          <div className="relative w-full max-w-lg bg-gradient-to-b from-[#161622] via-[#12121a] to-[#0e0e14] border-2 border-amber-500/50 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">
                    اقتراح / تعديل موعد الحجز للعميل ⏱️📅
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    تحديد تاريخ وساعة بديلة مع إشعار فوري للعميل في الشات
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowRescheduleModal(false);
                  setRescheduleTargetBooking(null);
                }}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-white/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current Booking Info Card */}
            <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-amber-400">
                  حجز #{rescheduleTargetBooking.bookingNumber}
                </span>
                <span className="py-0.5 px-2 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/20 font-bold text-[10px]">
                  {rescheduleTargetBooking.branch?.name || "فرع الصالون"}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>
                  العميل:{" "}
                  <strong className="text-white">
                    {rescheduleTargetBooking.customer?.name || rescheduleTargetBooking.customerName || "عميل VIP"}
                  </strong>
                </span>
                <span className="font-mono text-slate-400">
                  {rescheduleTargetBooking.customer?.phone || rescheduleTargetBooking.customerPhone || ""}
                </span>
              </div>
              <div className="text-slate-400 text-[11px] pt-1 border-t border-white/5 flex items-center justify-between">
                <span>الموعد المطلوب حالياً:</span>
                <span className="font-bold text-rose-300 font-mono">
                  {rescheduleTargetBooking.bookingDate} • {rescheduleTargetBooking.timeSlot}
                </span>
              </div>
            </div>

            <form onSubmit={handleExecuteReschedule} className="space-y-4 text-xs">
              {/* Date Input */}
              <div className="space-y-1.5">
                <label className="text-slate-300 font-bold block flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  <span>التاريخ الجديد المقترح للموعد *:</span>
                </label>
                <input
                  type="date"
                  required
                  value={rescheduleForm.bookingDate}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, bookingDate: e.target.value })
                  }
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold focus:border-amber-400"
                />

                {/* Day off warning if user picks day off */}
                {(() => {
                  if (!rescheduleForm.bookingDate) return null;
                  const dayNames = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
                  const selectedDayName = dayNames[new Date(rescheduleForm.bookingDate).getDay()];
                  if (settings?.isDayOffEnabled && selectedDayName === settings?.weeklyDayOff) {
                    return (
                      <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>
                          تنبيه: هذا اليوم يوافق العطلة الأسبوعية للصالون ({settings?.dayOffMessage || "يوم الإثنين عطلة"})!
                        </span>
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* Time Slot Picker */}
              <div className="space-y-1.5">
                <label className="text-slate-300 font-bold block flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>الساعة والموعد البديل *:</span>
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-xl bg-black/40 border border-white/10">
                  {[
                    "12:00 PM",
                    "12:30 PM",
                    "01:00 PM",
                    "01:30 PM",
                    "02:00 PM",
                    "02:30 PM",
                    "03:00 PM",
                    "03:30 PM",
                    "04:00 PM",
                    "04:30 PM",
                    "05:00 PM",
                    "05:30 PM",
                    "06:00 PM",
                    "06:30 PM",
                    "07:00 PM",
                    "07:30 PM",
                    "08:00 PM",
                    "08:30 PM",
                    "09:00 PM",
                    "09:30 PM",
                    "10:00 PM",
                    "10:30 PM",
                    "11:00 PM",
                    "11:30 PM",
                    "12:00 AM",
                    "12:30 AM",
                    "01:00 AM",
                    "01:30 AM",
                  ].map((slot) => {
                    const isSelected = rescheduleForm.timeSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setRescheduleForm({ ...rescheduleForm, timeSlot: slot })}
                        className={`py-1 px-1.5 rounded-lg text-[10px] font-mono font-bold transition ${
                          isSelected
                            ? "bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/20 scale-105"
                            : "bg-white/5 text-slate-300 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reason / Notes */}
              <div className="space-y-1">
                <label className="text-slate-300 font-bold block">
                  سبب التعديل أو رسالة للعميل:
                </label>
                <input
                  type="text"
                  value={rescheduleForm.notes}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, notes: e.target.value })
                  }
                  placeholder="مثال: تم اختيار موعد جديد تفادياً للزحمة ولراحتك"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white focus:border-amber-400"
                />
              </div>

              {/* Notify Customer via Chat Checkbox */}
              <label className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <input
                  type="checkbox"
                  checked={rescheduleForm.notifyCustomer}
                  onChange={(e) =>
                    setRescheduleForm({ ...rescheduleForm, notifyCustomer: e.target.checked })
                  }
                  className="w-4 h-4 accent-amber-500 rounded"
                />
                <span className="text-slate-200 text-[11px] font-bold">
                  إرسال رسالة شات فورية للعميل لإعلامه بالموعد الجديد المعتمد 💬
                </span>
              </label>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowRescheduleModal(false);
                    setRescheduleTargetBooking(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-2 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black transition flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/20 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>اعتماد الموعد الجديد وإشعار العميل ⏰</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          6.5 BOOKING FULL DETAILS & SERVICES MODAL
         ───────────────────────────────────────────────────────────── */}
      {selectedBookingDetails && (() => {
        const bk = selectedBookingDetails;
        const bkServices = parseBookingServices(bk.serviceIds);
        const timing = computeBookingTiming(
          bk.bookingDate,
          bk.timeSlot,
          watchdogAlerts.reminderLeadMinutes || 15
        );
        const isOverdue = (bk.status === "PENDING" || bk.status === "CONFIRMED") && timing.isOverdue;
        const isUpcoming =
          (bk.status === "PENDING" || bk.status === "CONFIRMED") && timing.isUpcoming15Min && !isOverdue;

        return (
          <div
            className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4 font-sans animate-fade-in"
            dir="rtl"
          >
            <div className="relative w-full max-w-2xl bg-gradient-to-b from-[#161622] via-[#12121a] to-[#0e0e14] border-2 border-amber-500/50 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4">
              {/* Header */}
              <div className="flex items-start justify-between border-b border-white/10 pb-3 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-black text-amber-400 text-base">
                      حجز #{bk.bookingNumber}
                    </span>
                    <span className="py-0.5 px-2.5 rounded-full text-[10px] font-black bg-white/10 text-white border border-white/15">
                      {bk.status === "PENDING"
                        ? "بانتظار التأكيد 🔔"
                        : bk.status === "CONFIRMED"
                        ? "مؤكد ✅"
                        : bk.status === "IN_CHAIR"
                        ? "على الكرسي 💺"
                        : bk.status === "WAITING_LOUNGE"
                        ? "صالة الانتظار 🛋️"
                        : bk.status === "COMPLETED"
                        ? "مكتمل 🏆"
                        : bk.status === "CANCELLED"
                        ? "ملغي ❌"
                        : bk.status}
                    </span>
                    {isOverdue && (
                      <span className="py-0.5 px-2.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse">
                        {timing.isPastDay ? "⚠️ موعد فائت" : "⏳ العميل متأخر +5د"}
                      </span>
                    )}
                    {isUpcoming && (
                      <span className="py-0.5 px-2.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950">
                        ⏰ يقترب خلال {timing.diffMinutes ?? 15} د
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    تم الحجز بتاريخ:{" "}
                    {bk.createdAt
                      ? new Date(bk.createdAt).toLocaleString("ar-EG")
                      : bk.bookingDate}
                    {bk.createdByName ? ` • 👤 بواسطة: ${bk.createdByName}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBookingDetails(null)}
                  className="text-slate-400 hover:text-white p-1.5 rounded-lg bg-white/5 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Customer & Appointment Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-black/45 border border-white/10 space-y-1.5">
                  <div className="text-[11px] font-black text-amber-400 mb-1">👤 بيانات العميل</div>
                  <div className="font-bold text-white text-sm">
                    {bk.customer?.name || bk.customerName || "عميل VIP"}
                  </div>
                  <div className="font-mono text-slate-300">
                    {bk.customer?.phone || bk.customerPhone || "بدون رقم"}
                  </div>
                  {(bk.customer?.phone || bk.customerPhone) && (
                    <div className="flex items-center gap-2 pt-1">
                      <a
                        href={`tel:${bk.customer?.phone || bk.customerPhone}`}
                        className="py-1 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-[11px]"
                      >
                        📞 اتصال مباشر
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBookingDetails(null);
                          handleOpenChatFromBooking(bk);
                        }}
                        className="py-1 px-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-bold text-[11px] cursor-pointer"
                      >
                        💬 فتح الشات
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-3.5 rounded-2xl bg-black/45 border border-white/10 space-y-1.5">
                  <div className="text-[11px] font-black text-amber-400 mb-1">📅 تفاصيل الموعد والفرع</div>
                  <div>
                    <span className="text-slate-400">الفرع: </span>
                    <strong className="text-white">{bk.branch?.name || "غير محدد"}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400">الموعد: </span>
                    <strong className="text-amber-300 font-mono">
                      {bk.bookingDate} • {bk.timeSlot}
                    </strong>
                  </div>
                  <div>
                    <span className="text-slate-400">المتخصص: </span>
                    <strong className="text-white">
                      {bk.specialist?.name
                        ? `${bk.specialist.name}${bk.specialist.chairNumber ? ` (كرسي #${bk.specialist.chairNumber})` : ""}`
                        : "أي متخصص متاح"}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Requested Services Breakdown */}
              <div className="p-3.5 rounded-2xl bg-black/45 border border-white/10 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black text-amber-400">✂️ الخدمات المطلوبة ({bkServices.length})</span>
                  <span className="font-mono font-black text-emerald-400 text-sm">
                    الإجمالي: {bk.totalAmount} ج.م
                  </span>
                </div>
                {bkServices.length > 0 ? (
                  <div className="divide-y divide-white/5 border border-white/10 rounded-xl overflow-hidden">
                    {bkServices.map((srv: any, i: number) => (
                      <div
                        key={`det-srv-${i}`}
                        className="p-2.5 bg-white/[0.02] flex items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-bold text-white block">{srv.nameAr || srv.name || "خدمة"}</span>
                          {srv.durationMinutes && (
                            <span className="text-[10px] text-slate-400">
                              المدة التقديرية: {srv.durationMinutes} دقيقة
                            </span>
                          )}
                        </div>
                        <span className="font-mono font-black text-amber-300">
                          {srv.price || 0} ج.م
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-slate-400 text-[11px]">لم يتم تسجيل تفاصيل خدمات محددة.</p>
                )}

                {bk.notes && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-200 text-[11px]">
                    <strong>📝 ملاحظات / تحديثات الحجز:</strong> {bk.notes}
                  </div>
                )}
              </div>

              {/* Automated Notifications Log */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <span className="text-slate-300 font-bold">⏰ تذكير ما قبل الموعد:</span>
                  <span className={bk.reminderSentAt ? "text-emerald-400 font-mono font-bold" : "text-slate-500"}>
                    {bk.reminderSentAt
                      ? `أُرسل ${new Date(bk.reminderSentAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}`
                      : "لم يُرسل بعد"}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                  <span className="text-slate-300 font-bold">⏳ تنبيه التأخر عن الموعد:</span>
                  <span className={bk.overdueAlertSentAt ? "text-rose-300 font-mono font-bold" : "text-slate-500"}>
                    {bk.overdueAlertSentAt
                      ? `أُرسل ${new Date(bk.overdueAlertSentAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}`
                      : "لم يُرسل بعد"}
                  </span>
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  {bk.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => handleUpdateBookingStatus(bk.id, "CONFIRMED")}
                      className="py-2 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black cursor-pointer"
                    >
                      تأكيد الموعد ✅
                    </button>
                  )}
                  {bk.status === "CONFIRMED" && (
                    <button
                      type="button"
                      onClick={() => handleUpdateBookingStatus(bk.id, "IN_CHAIR")}
                      className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer"
                    >
                      بدء بالكرسي 💺
                    </button>
                  )}
                  {(bk.status === "PENDING" || bk.status === "CONFIRMED") && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleSpecialBookingAction(bk.id, "NOTIFY_LATE")}
                        className="py-2 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border border-rose-500/40 font-black cursor-pointer"
                      >
                        ⏳ إرسال تنبيه تأخر للعميل
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpecialBookingAction(bk.id, "LATE_FIRST_AVAILABLE")}
                        className="py-2 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold cursor-pointer"
                      >
                        ⚡ ترحيل لأول كرسي
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBookingDetails(null);
                          handleOpenRescheduleModal(bk);
                        }}
                        className="py-2 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold cursor-pointer"
                      >
                        ⏱️ تعديل / تأجيل الموعد
                      </button>
                    </>
                  )}
                  {bk.status !== "CANCELLED" && bk.status !== "COMPLETED" && (
                    <button
                      type="button"
                      onClick={() => handleUpdateBookingStatus(bk.id, "CANCELLED")}
                      className="py-2 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/30 font-bold cursor-pointer"
                    >
                      إلغاء وإشعار العميل ❌
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedBookingDetails(null)}
                  className="py-2 px-4 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 font-bold cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ─────────────────────────────────────────────────────────────
          7. LUXURY VIP ADMIN TOAST NOTIFICATION (NO WINDOWS ALERTS!)
         ───────────────────────────────────────────────────────────── */}
      {adminToast && (
        <div
          className="fixed top-6 left-1/2 -translate-x-1/2 z-[200] max-w-md w-[92%] sm:w-auto animate-fade-in font-sans"
          dir="rtl"
        >
          <div
            className={`py-3 px-5 rounded-2xl shadow-2xl border backdrop-blur-xl flex items-center gap-3 text-xs font-black ${
              adminToast.type === "success"
                ? "bg-emerald-950/90 border-emerald-500/60 text-emerald-200 shadow-emerald-950/50"
                : adminToast.type === "error"
                ? "bg-rose-950/90 border-rose-500/60 text-rose-200 shadow-rose-950/50"
                : "bg-amber-950/90 border-amber-500/60 text-amber-200 shadow-amber-950/50"
            }`}
          >
            <span className="text-base">
              {adminToast.type === "success" ? "✅" : adminToast.type === "error" ? "⚠️" : "👑"}
            </span>
            <span className="flex-1 leading-relaxed">{adminToast.message}</span>
            <button
              onClick={() => setAdminToast(null)}
              className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {/* 8. CARD 2 QR MODAL */}
      <CardQRModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        hadayekPhone={settings?.hadayekPhone || "01121537537"}
        nasrCityPhone={settings?.nasrCityPhone || "01121537537"}
        hotline={settings?.hotline || "01121537537"}
      />

      {/* 9. PRINTER MANAGEMENT & DIAGNOSTICS MODAL */}
      {showPrinterDiagnosticsModal && (
        <PrinterDiagnosticsTool
          isModal={true}
          onClose={() => setShowPrinterDiagnosticsModal(false)}
          defaultBranch={activeBranchId}
        />
      )}

      {/* 10. ADMIN & BIG FOUR NEW BOOKING MODAL */}
      <AdminNewBookingModal
        isOpen={showAdminNewBookingModal}
        onClose={() => setShowAdminNewBookingModal(false)}
        currentUser={currentUser}
        branches={branches}
        specialists={specialists}
        services={services}
        offers={offers}
        defaultBranchId={activeBranchId}
        onSuccess={(bk) => {
          showToast(
            "success",
            `تم تسجيل الحجز #${bk.bookingNumber} باسم (${currentUser?.name}) في ${bk.branch?.name || "الفرع"} ✅`
          );
          loadAllData();
        }}
        onError={(msg) => showToast("error", msg)}
      />

      {/* 11. FULL ROYAL RECEIPT INSPECTION MODAL */}
      {selectedFullReceiptModal && (() => {
        const rc = selectedFullReceiptModal;
        const rcServices = parseReceiptItemsList(rc.servicesJson ?? rc.services);
        const rcRetail = parseReceiptItemsList(rc.retailJson ?? rc.retailItems);
        const svcTotal = Number(rc.servicesTotal ?? rcServices.reduce((s: number, i: any) => s + Number(i.price || 0), 0));
        const retTotal = Number(rc.retailTotal ?? rcRetail.reduce((s: number, i: any) => s + Number(i.total ?? (Number(i.price || 0) * Number(i.qty || 1))), 0));

        return (
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
            onClick={() => setSelectedFullReceiptModal(null)}
          >
            <div
              className="w-full max-w-lg rounded-3xl bg-[#10121c] border border-amber-500/40 shadow-2xl overflow-hidden text-white my-auto"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="p-5 bg-gradient-to-l from-amber-500/20 via-[#161926] to-[#10121c] border-b border-amber-500/25 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 font-black">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-amber-300">
                        تفاصيل الشيك #{rc.ticketNumber}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                          rc.status === "COMPLETED"
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : rc.status === "REFUNDED"
                            ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        }`}
                      >
                        {rc.status === "COMPLETED"
                          ? "تم التحصيل ✓"
                          : rc.status === "REFUNDED"
                          ? "مسترجع ↩"
                          : rc.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      {rc.branch?.name || rc.branchName || "فرع دار دقن وحمام الباشا"} •{" "}
                      {new Date(rc.completedAt || rc.createdAt || Date.now()).toLocaleString("ar-EG", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFullReceiptModal(null)}
                  className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
                {loadingFullReceipt && (
                  <div className="text-center text-amber-300 font-bold text-[11px] animate-pulse">
                    جاري تحميل البنود الكاملة للشيك...
                  </div>
                )}

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400 mb-0.5">العميل</div>
                    <div className="font-black text-white">{rc.customerName || "عميل صالون"}</div>
                    {rc.customerPhone && (
                      <div className="text-[10px] font-mono text-slate-400">{rc.customerPhone}</div>
                    )}
                  </div>
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400 mb-0.5">المتخصص / الكرسي</div>
                    <div className="font-black text-amber-200">
                      {rc.specialist?.name || rc.specialistName || "مباشر كاشير"}
                    </div>
                    {rc.chairNumber && (
                      <div className="text-[10px] text-slate-400">كرسي #{rc.chairNumber}</div>
                    )}
                  </div>
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400 mb-0.5">الكاشير المُحصّل</div>
                    <div className="font-black text-sky-300">{rc.cashierName || "كاشير الفرع"}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
                    <div className="text-[10px] text-slate-400 mb-0.5">طريقة الدفع</div>
                    <div className="font-black text-emerald-300">
                      {formatPaymentMethodLabel(rc.paymentMethod)}
                    </div>
                  </div>
                </div>

                {/* Itemized Services & Products */}
                <div className="space-y-2">
                  <div className="font-black text-slate-300 flex items-center justify-between">
                    <span>تفاصيل الخدمات والمنتجات</span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {rcServices.length + rcRetail.length} بند
                    </span>
                  </div>
                  <div className="rounded-2xl bg-black/40 border border-white/10 divide-y divide-white/5">
                    {rcServices.length === 0 && rcRetail.length === 0 ? (
                      <div className="p-4 text-center text-slate-500">لا توجد بنود مسجلة</div>
                    ) : (
                      <>
                        {rcServices.map((s: any, idx: number) => (
                          <div key={`modal-s-${idx}`} className="p-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Scissors className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              <span className="font-bold text-slate-100">{s.nameAr || s.name}</span>
                            </div>
                            <span className="font-mono font-black text-amber-300">{Number(s.price || 0)} ج.م</span>
                          </div>
                        ))}
                        {rcRetail.map((r: any, idx: number) => (
                          <div key={`modal-r-${idx}`} className="p-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <ShoppingBag className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span className="font-bold text-slate-100">
                                {r.nameAr || r.name} × {r.qty || 1}
                              </span>
                            </div>
                            <span className="font-mono font-black text-sky-300">
                              {Number(r.total ?? Number(r.price || 0) * Number(r.qty || 1))} ج.م
                            </span>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>

                {/* Financial Totals */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 text-[11px]">
                  <div className="flex justify-between text-slate-300">
                    <span>إجمالي الخدمات:</span>
                    <span className="font-mono font-bold">{svcTotal} ج.م</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>إجمالي المنتجات (الريتيل):</span>
                    <span className="font-mono font-bold">{retTotal} ج.م</span>
                  </div>
                  {Number(rc.discount || 0) > 0 && (
                    <div className="flex justify-between text-rose-300">
                      <span>الخصم المطبق:</span>
                      <span className="font-mono font-bold">- {rc.discount} ج.م</span>
                    </div>
                  )}
                  {Number(rc.tipAmount || 0) > 0 && (
                    <div className="flex justify-between text-amber-300">
                      <span>إكرامية (Tips):</span>
                      <span className="font-mono font-bold">+ {rc.tipAmount} ج.م</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-sm">
                    <span className="font-black text-emerald-200">الصافي المدفوع:</span>
                    <span className="font-mono font-black text-xl text-emerald-300">
                      {Number(rc.finalAmount || 0)} ج.م
                    </span>
                  </div>
                </div>

                {rc.status === "REFUNDED" && rc.refundReason && (
                  <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-rose-200 text-[11px]">
                    <strong>سبب الاسترجاع:</strong> {rc.refundReason}
                    {rc.refundedBy ? ` (بواسطة: ${rc.refundedBy})` : ""}
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    href={`/receipt?ticket=${encodeURIComponent(rc.ticketNumber)}`}
                    target="_blank"
                    className="flex-1 py-2.5 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-center flex items-center justify-center gap-1.5 transition"
                  >
                    <Printer className="w-4 h-4" />
                    <span>فتح وطباعة الريسيت</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setSelectedFullReceiptModal(null)}
                    className="py-2.5 px-5 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-black cursor-pointer transition"
                  >
                    إغلاق
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
