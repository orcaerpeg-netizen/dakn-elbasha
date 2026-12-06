"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Package,
  Plus,
  Search,
  Barcode,
  Printer,
  ArrowRightLeft,
  Truck,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Edit,
  Download,
  Activity,
  Layers,
  Wrench,
  Clock,
  Sparkles,
  ShoppingBag,
  Scissors,
  Check,
  RefreshCw,
  ExternalLink,
  Lock,
} from "lucide-react";
import { generateCode128Svg } from "@/lib/barcode-svg";
import { isBigFourRole } from "@/lib/staff-session";

interface Branch {
  id: string;
  name: string;
  code: string;
}

interface Product {
  id: string;
  nameAr: string;
  category: string;
  price: number;
  costPrice: number;
  stockQty: number;
  centralStockQty: number;
  minStockAlert: number;
  image: string | null;
  barcode: string | null;
  barcodeType: "AUTO" | "EXISTING";
  usageType: "RETAIL" | "CONSUMABLE" | "GENERAL";
  unit: string;
  currentOpenedUnits: number;
  estimatedUsesPerUnit: number;
  branchId: string | null;
  branch?: { id: string; name: string; code: string } | null;
  createdAt: string;
}

interface CentralWarehouseTabProps {
  branches: Branch[];
  activeBranchId: string;
  userRole?: string;
  isWomenTheme?: boolean;
  onRefreshData?: () => Promise<void>;
}

export default function CentralWarehouseTab({
  branches,
  activeBranchId,
  userRole = "owner",
  isWomenTheme = false,
  onRefreshData,
}: CentralWarehouseTabProps) {
  const canManageCatalog = isBigFourRole(userRole);
  // Navigation sub-tabs
  const [subTab, setSubTab] = useState<
    "inventory" | "labels" | "purchases" | "transfers" | "consumption"
  >("inventory");

  // State
  const [products, setProducts] = useState<Product[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]); // Unfiltered products for modals & scanning
  const [purchases, setPurchases] = useState<any[]>([]);
  const [transfers, setTransfers] = useState<any[]>([]);
  const [consumptionLogs, setConsumptionLogs] = useState<any[]>([]);
  const [dailyReport, setDailyReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [usageFilter, setUsageFilter] = useState<"ALL" | "RETAIL" | "CONSUMABLE" | "GENERAL">("ALL");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");

  // Barcode Scanners & Live Name Search State
  const [globalBarcodeInput, setGlobalBarcodeInput] = useState("");
  const [stockInBarcodeInput, setStockInBarcodeInput] = useState("");
  const [stockInMatchedProduct, setStockInMatchedProduct] = useState<Product | null>(null);
  const stockInQtyRef = useRef<HTMLInputElement>(null);

  const [transferBarcodeInput, setTransferBarcodeInput] = useState("");
  const [transferMatchedProduct, setTransferMatchedProduct] = useState<Product | null>(null);
  const transferQtyRef = useRef<HTMLInputElement>(null);

  // Multi-Item Branch Dispatch Cart (قائمة الصرف والمراجعة لكاشير الفرع)
  const [dispatchCart, setDispatchCart] = useState<Array<{ product: Product; quantity: number }>>([]);
  const [dispatchSubmitting, setDispatchSubmitting] = useState(false);

  // Add/Edit Product Refs for smooth Scanner-First Entry
  const productBarcodeInputRef = useRef<HTMLInputElement>(null);
  const productNameInputRef = useRef<HTMLInputElement>(null);

  // Delete Confirmation Modal State
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  // Modals
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showStockInModal, setShowStockInModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showConsumptionModal, setShowConsumptionModal] = useState(false);
  const [showDiagnosticModal, setShowDiagnosticModal] = useState(false);

  // Sticker Print State
  const [selectedProductForLabel, setSelectedProductForLabel] = useState<Product | null>(null);
  const [labelPrintQty, setLabelPrintQty] = useState<number>(1);
  const printLabelAreaRef = useRef<HTMLDivElement>(null);

  // Product Form
  const [productForm, setProductForm] = useState({
    nameAr: "",
    category: "STYLING",
    usageType: "RETAIL" as "RETAIL" | "CONSUMABLE" | "GENERAL",
    unit: "قطعة",
    barcodeType: "AUTO" as "AUTO" | "EXISTING",
    barcode: "",
    price: 150,
    costPrice: 80,
    centralStockQty: 50,
    stockQty: 10,
    minStockAlert: 10,
    estimatedUsesPerUnit: 1,
    branchId: "",
    image: "",
  });

  // Stock In Form (Purchase / Opening Balance)
  const [stockInForm, setStockInForm] = useState({
    productId: "",
    type: "PURCHASE" as "PURCHASE" | "OPENING_BALANCE",
    invoiceNumber: "",
    supplierName: "",
    quantity: 10,
    costPrice: 0,
    destination: "CENTRAL",
    notes: "",
    recordedBy: "مسئول المخزن",
  });

  // Transfer Form
  const [transferForm, setTransferForm] = useState({
    productId: "",
    toBranchId: "",
    quantity: 5,
    dispatchedBy: "مسئول المخزن العام",
    receivedBy: "",
    notes: "",
  });

  // Station Handover / Consumable Depletion Form
  const [consumptionForm, setConsumptionForm] = useState({
    productId: "",
    branchId: "",
    type: "OPEN_STATION_BOTTLE" as "OPEN_STATION_BOTTLE" | "MANUAL_DEPLETION",
    quantity: 1,
    serviceName: "صرف عبوة للكرسي / محطة العمل",
    notes: "",
  });

  // Notification Toast
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);

  const showToast = (type: "success" | "error" | "info", message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch all warehouse data
  const loadWarehouseData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Products
      const resP = await fetch("/api/warehouse?action=get_stock&usageType=ALL&branchId=ALL");
      const dataP = await resP.json();
      if (dataP.success) {
        const loaded = dataP.products || [];
        setProducts(loaded);
        setAllProducts(loaded);
        if (loaded.length > 0) {
          setSelectedProductForLabel((prev) => {
            if (!prev) return loaded[0];
            const updated = loaded.find((item: any) => item.id === prev.id);
            return updated || loaded[0];
          });
        }
      }

      // 2. Fetch Purchases
      const resPur = await fetch("/api/warehouse?action=get_purchases");
      const dataPur = await resPur.json();
      if (dataPur.success) setPurchases(dataPur.purchases || []);

      // 3. Fetch Transfers
      const resTrf = await fetch("/api/warehouse?action=get_transfers");
      const dataTrf = await resTrf.json();
      if (dataTrf.success) setTransfers(dataTrf.transfers || []);

      // 4. Fetch Consumption Logs
      const resCons = await fetch("/api/warehouse?action=get_consumptions&date=ALL");
      const dataCons = await resCons.json();
      if (dataCons.success) setConsumptionLogs(dataCons.logs || []);

      // 5. Fetch Daily Report
      const resRep = await fetch("/api/warehouse?action=daily_report");
      const dataRep = await resRep.json();
      if (dataRep.success) setDailyReport(dataRep);
    } catch {
      showToast("error", "تعذر تحميل بيانات المخزن العام");
    } finally {
      setLoading(false);
    }
  };

  // Global Barcode or Name Search (from main scanner bar)
  const handleGlobalBarcodeScan = (code: string) => {
    const clean = code.trim().toLowerCase();
    if (!clean) return;
    const exactCode = masterProducts.find(
      (p) => p.barcode && p.barcode.trim().toLowerCase() === clean
    );
    const nameMatch =
      exactCode ||
      masterProducts.find((p) => p.nameAr?.toLowerCase().includes(clean));

    if (nameMatch) {
      setSelectedProductForLabel(nameMatch);
      setSubTab("labels");
      showToast("success", `🎯 تم العثور على (${nameMatch.nameAr})! جاهز للطباعة أو التعديل 🖨️`);
      setGlobalBarcodeInput("");
    } else {
      showToast("error", `⚠️ لم يتم العثور على أي صنف مطابق لـ [${code.trim()}]!`);
    }
  };

  // Stock-In Barcode or Name Scan
  const handleStockInBarcodeScan = (code: string, isSubmit = false) => {
    const clean = code.trim().toLowerCase();
    if (!clean) {
      setStockInMatchedProduct(null);
      return;
    }
    const match =
      masterProducts.find((p) => p.barcode && p.barcode.trim().toLowerCase() === clean) ||
      (isSubmit ? masterProducts.find((p) => p.nameAr?.toLowerCase().includes(clean)) : undefined);
    if (match) {
      setStockInMatchedProduct(match);
      setStockInForm((prev) => ({
        ...prev,
        productId: match.id,
        costPrice: match.costPrice || 0,
      }));
      showToast("success", `✅ تم التعرف على الصنف: ${match.nameAr}`);
      if (isSubmit) {
        stockInQtyRef.current?.focus();
        stockInQtyRef.current?.select();
      }
    } else if (isSubmit) {
      showToast("info", `لم يُعثر على صنف مطابق لـ [${code.trim()}]. يمكنك إضافته كصنف جديد أولاً.`);
    }
  };

  // Add item into Branch Dispatch Cart
  const addItemToDispatchCart = (prod: Product, qty = 1) => {
    if ((prod.centralStockQty || 0) <= 0) {
      showToast("error", `الرصيد المتاح بالمخزن العام من (${prod.nameAr}) صفر حالياً!`);
      return;
    }
    setDispatchCart((prev) => {
      const idx = prev.findIndex((item) => item.product.id === prod.id);
      if (idx >= 0) {
        const nextQty = Math.min(prod.centralStockQty, prev[idx].quantity + qty);
        const copy = [...prev];
        copy[idx] = { ...copy[idx], quantity: nextQty };
        return copy;
      }
      return [...prev, { product: prod, quantity: Math.min(prod.centralStockQty, Math.max(1, qty)) }];
    });
    setTransferMatchedProduct(prod);
    setTransferBarcodeInput("");
  };

  // Transfer Barcode or Name Scan
  const handleTransferBarcodeScan = (code: string, isSubmit = false) => {
    const clean = code.trim().toLowerCase();
    if (!clean) {
      setTransferMatchedProduct(null);
      return;
    }
    const match =
      masterProducts.find((p) => p.barcode && p.barcode.trim().toLowerCase() === clean) ||
      (isSubmit ? masterProducts.find((p) => p.nameAr?.toLowerCase().includes(clean)) : undefined);
    if (match) {
      setTransferMatchedProduct(match);
      setTransferForm((prev) => ({
        ...prev,
        productId: match.id,
      }));
      if (isSubmit) {
        addItemToDispatchCart(match, 1);
        showToast("success", `➕ تم إضافة (${match.nameAr}) إلى قائمة الاستلام للفرع`);
      }
    } else if (isSubmit) {
      showToast("error", `⚠️ لا يوجد صنف مطابق لـ [${code.trim()}] بالمخزن!`);
    }
  };

  // Assign Barcode to Currently Selected Product
  const handleAssignBarcodeToSelectedProduct = async () => {
    if (!selectedProductForLabel) return;
    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign_single_barcode",
          productId: selectedProductForLabel.id,
        }),
      });
      const data = await res.json();
      if (data.success && data.product) {
        setSelectedProductForLabel(data.product);
        showToast("success", `🎉 تم توليد وتثبيت الباركود [${data.barcode}] للصنف بنجاح!`);
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "فشل توليد الباركود");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Generate All Missing Barcodes
  const handleGenerateAllMissingBarcodes = async () => {
    try {
      const res = await fetch("/api/warehouse?action=generate_missing_barcodes");
      const data = await res.json();
      if (data.success) {
        showToast("success", data.message || "تم تحديث الباركود لجميع الأصناف بنجاح!");
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "فشل التحديث");
      }
    } catch {
      showToast("error", "خطأ في الاتصال");
    }
  };

  useEffect(() => {
    loadWarehouseData();
  }, []);

  // Central Master Products (branchId === null or standalone) + Branch Stock Aggregation Map
  const masterProducts = useMemo(() => {
    const centrals = products.filter((p) => !p.branchId);
    const branchOnly = products.filter((p) => {
      if (!p.branchId) return false;
      return !centrals.some(
        (c) => (c.barcode && c.barcode === p.barcode) || c.nameAr === p.nameAr
      );
    });
    return [...centrals, ...branchOnly];
  }, [products]);

  const branchDistributionMap = useMemo(() => {
    const map = new Map<string, Array<{ branchName: string; qty: number }>>();
    for (const m of masterProducts) {
      const key = m.id;
      const matches = products.filter(
        (p) =>
          p.branchId &&
          ((m.barcode && p.barcode === m.barcode) || p.nameAr === m.nameAr)
      );
      map.set(
        key,
        matches.map((b) => ({
          branchName: b.branch?.name || "فرع",
          qty: b.stockQty || 0,
        }))
      );
    }
    return map;
  }, [products, masterProducts]);

  // Live Autocomplete Matches for Global, Stock-In, and Transfer Search (Name OR Barcode)
  const globalSearchMatches = useMemo(() => {
    const q = globalBarcodeInput.trim().toLowerCase();
    if (!q) return [];
    return masterProducts
      .filter(
        (p) =>
          p.nameAr?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [globalBarcodeInput, masterProducts]);

  const stockInSearchMatches = useMemo(() => {
    const q = stockInBarcodeInput.trim().toLowerCase();
    if (!q) return [];
    return masterProducts
      .filter(
        (p) =>
          p.nameAr?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [stockInBarcodeInput, masterProducts]);

  const transferSearchMatches = useMemo(() => {
    const q = transferBarcodeInput.trim().toLowerCase();
    if (!q) return [];
    return masterProducts
      .filter(
        (p) =>
          p.nameAr?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [transferBarcodeInput, masterProducts]);

  // Filtered Products
  const filteredProducts = useMemo(() => {
    const source = branchFilter === "ALL" ? masterProducts : products;
    return source.filter((p) => {
      if (usageFilter !== "ALL" && p.usageType !== usageFilter) return false;
      if (branchFilter !== "ALL" && p.branchId !== branchFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const mName = p.nameAr?.toLowerCase().includes(q);
        const mCode = p.barcode?.toLowerCase().includes(q);
        const mCat = p.category?.toLowerCase().includes(q);
        if (!mName && !mCode && !mCat) return false;
      }
      return true;
    });
  }, [products, masterProducts, usageFilter, branchFilter, searchQuery]);

  // KPIs (counted cleanly over master catalog)
  const totalStockItems = masterProducts.length;
  const retailItemsCount = masterProducts.filter((p) => p.usageType === "RETAIL").length;
  const consumableItemsCount = masterProducts.filter((p) => p.usageType === "CONSUMABLE").length;
  const generalItemsCount = masterProducts.filter((p) => p.usageType === "GENERAL").length;
  const criticalItemsCount = masterProducts.filter(
    (p) => (p.centralStockQty || 0) <= (p.minStockAlert || 5)
  ).length;

  // Handle Generate Unique Barcode
  const handleGenerateBarcode = async () => {
    try {
      const res = await fetch("/api/warehouse?action=generate_barcode");
      const data = await res.json();
      if (data.success && data.barcode) {
        setProductForm((prev) => ({ ...prev, barcode: data.barcode, barcodeType: "AUTO" }));
        showToast("info", `تم توليد باركود فريد بنجاح: [${data.barcode}]`);
      }
    } catch {
      showToast("error", "فشل توليد الباركود");
    }
  };

  // Open Add Product Modal (Defaults to Ready-to-Scan Existing Barcode OR 1-Click Auto-Generate)
  const handleOpenAddProduct = () => {
    setEditingProduct(null);
    setProductForm({
      nameAr: "",
      category: "STYLING",
      usageType: "RETAIL",
      unit: "قطعة",
      barcodeType: "EXISTING",
      barcode: "",
      price: 0,
      costPrice: 0,
      centralStockQty: 1,
      stockQty: 0,
      minStockAlert: 5,
      estimatedUsesPerUnit: 1,
      branchId: "",
      image: "",
    });
    setShowProductModal(true);
    setTimeout(() => {
      productBarcodeInputRef.current?.focus();
    }, 100);
  };

  // Open Edit Product Modal
  const handleOpenEditProduct = (prod: Product) => {
    setEditingProduct(prod);
    setProductForm({
      nameAr: prod.nameAr || "",
      category: prod.category || "STYLING",
      usageType: prod.usageType || "RETAIL",
      unit: prod.unit || "قطعة",
      barcodeType: prod.barcodeType || "AUTO",
      barcode: prod.barcode || "",
      price: prod.price || 0,
      costPrice: prod.costPrice || 0,
      centralStockQty: prod.centralStockQty || 0,
      stockQty: prod.stockQty || 0,
      minStockAlert: prod.minStockAlert || 5,
      estimatedUsesPerUnit: prod.estimatedUsesPerUnit || 1,
      branchId: prod.branchId || "",
      image: prod.image || "",
    });
    setShowProductModal(true);
  };

  // Save Product (Create or Update)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productForm.nameAr.trim()) {
      showToast("error", "اسم الصنف أو الخامة مطلوب");
      return;
    }

    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_product",
          id: editingProduct?.id,
          callerRole: userRole,
          ...productForm,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", editingProduct ? "تم تحديث الصنف بنجاح" : "تم حفظ وتكويد الصنف بنجاح");
        setShowProductModal(false);
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "فشل حفظ الصنف");
      }
    } catch {
      showToast("error", "خطأ في الاتصال بالخادم");
    }
  };

  // Save Stock-In (Purchase / Opening Balance)
  const handleSaveStockIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockInForm.productId || stockInForm.quantity <= 0) {
      showToast("error", "يرجى اختيار الصنف وتحديد كمية صحيحة");
      return;
    }

    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "stock_in",
          ...stockInForm,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم تسجيل إذن الإضافة وتحديث رصيد المخزن بنجاح");
        setShowStockInModal(false);
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "فشل تسجيل إذن الإضافة");
      }
    } catch {
      showToast("error", "خطأ في الاتصال بالخادم");
    }
  };

  // Delete Product
  const handleConfirmDeleteProduct = async () => {
    if (!deletingProduct) return;
    try {
      setIsDeletingProduct(true);
      const res = await fetch(
        `/api/warehouse?id=${encodeURIComponent(deletingProduct.id)}&callerRole=${encodeURIComponent(userRole)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (data.success) {
        showToast("success", data.message || `🗑️ تم حذف (${deletingProduct.nameAr}) بنجاح`);
        setDeletingProduct(null);
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "تعذر حذف الصنف");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    } finally {
      setIsDeletingProduct(false);
    }
  };

  // Cancel Pending Branch Transfer
  const handleCancelPendingTransfer = async (transferId: string) => {
    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel_transfer", transferId }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("info", data.message || "تم إلغاء التحويل وإرجاع الرصيد للمخزن");
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "تعذر إلغاء التحويل");
      }
    } catch {
      showToast("error", "تعذر الاتصال بالخادم");
    }
  };

  // Save Multi-Item Dispatch Batch to Branch (Pending Cashier Receipt Verification)
  const handleSaveTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const itemsToSend =
      dispatchCart.length > 0
        ? dispatchCart.map((c) => ({ productId: c.product.id, quantity: c.quantity }))
        : transferForm.productId && transferForm.quantity > 0
        ? [{ productId: transferForm.productId, quantity: Number(transferForm.quantity) }]
        : [];

    if (!transferForm.toBranchId || itemsToSend.length === 0) {
      showToast("error", "يرجى اختيار الفرع المستلم وإضافة صنف واحد على الأقل للقائمة");
      return;
    }

    try {
      setDispatchSubmitting(true);
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "dispatch_batch",
          toBranchId: transferForm.toBranchId,
          dispatchedBy: transferForm.dispatchedBy,
          notes: transferForm.notes,
          items: itemsToSend,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", data.message || "🚚 تم إرسال قائمة الاستلام لكاشير الفرع بنجاح!");
        setShowTransferModal(false);
        setDispatchCart([]);
        setTransferBarcodeInput("");
        setTransferMatchedProduct(null);
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "فشل إرسال القائمة للفرع");
      }
    } catch {
      showToast("error", "خطأ في الاتصال بالخادم");
    } finally {
      setDispatchSubmitting(false);
    }
  };

  // Save Material Consumption (Handover / Depletion)
  const handleSaveConsumption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consumptionForm.productId) {
      showToast("error", "يرجى اختيار الخامة المستهلكة");
      return;
    }

    try {
      const res = await fetch("/api/warehouse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "consume_material",
          ...consumptionForm,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("success", "تم تسجيل استهلاك الخامة وتحديث الأرصدة بنجاح");
        setShowConsumptionModal(false);
        await loadWarehouseData();
        if (onRefreshData) await onRefreshData();
      } else {
        showToast("error", data.error || "فشل تسجيل الاستهلاك");
      }
    } catch {
      showToast("error", "خطأ في الاتصال بالخادم");
    }
  };

  // Execute Thermal Label Print for Xprinter (50x30mm)
  const handlePrintLabels = () => {
    if (!selectedProductForLabel || !selectedProductForLabel.barcode) {
      showToast("error", "هذا الصنف ليس لديه باركود للطباعة!");
      return;
    }

    const printWin = window.open("", "_blank", "width=400,height=500");
    if (!printWin) {
      showToast("error", "يرجى السماح بالنوافذ المنبثقة للطباعة");
      return;
    }

    const barcodeSvg = generateCode128Svg(selectedProductForLabel.barcode, {
      height: 48,
      moduleWidth: 2,
      includeText: true,
      fontSize: 12,
    });

    const isConsumableOnly = selectedProductForLabel.usageType === "CONSUMABLE";
    const subText = isConsumableOnly
      ? `خامة تشغيل — ${selectedProductForLabel.unit || "قطعة"}`
      : selectedProductForLabel.usageType === "GENERAL"
      ? `عام • ${selectedProductForLabel.price} ج.م`
      : `${selectedProductForLabel.price} ج.م`;

    let labelsHtml = "";
    for (let i = 0; i < labelPrintQty; i++) {
      labelsHtml += `
        <div class="label-page">
          <div class="label-box">
            <div class="salon-name">صالونات وسبا الباشا VIP 👑</div>
            <div class="product-name">${selectedProductForLabel.nameAr}</div>
            <div class="barcode-container">
              ${barcodeSvg}
            </div>
            <div class="price-tag">${subText}</div>
          </div>
        </div>
      `;
    }

    printWin.document.write(`
      <!DOCTYPE html>
      <html dir="rtl" lang="ar">
      <head>
        <meta charset="utf-8" />
        <title>طباعة استيكر باركود Xprinter</title>
        <style>
          @page {
            size: 50mm 30mm;
            margin: 0;
          }
          * {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
            font-family: 'Segoe UI', Tahoma, Arial, sans-serif;
          }
          body {
            background: #fff;
            color: #000;
          }
          .label-page {
            width: 50mm;
            height: 30mm;
            page-break-after: always;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            padding: 1.5mm;
          }
          .label-box {
            width: 100%;
            height: 100%;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: space-between;
            text-align: center;
          }
          .salon-name {
            font-size: 7.5pt;
            font-weight: 900;
            letter-spacing: -0.2px;
            white-space: nowrap;
          }
          .product-name {
            font-size: 8pt;
            font-weight: 800;
            line-height: 1.1;
            max-height: 2.2em;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: normal;
          }
          .barcode-container {
            width: 100%;
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 1mm 0;
          }
          .barcode-container svg {
            max-width: 95%;
            height: 12mm;
          }
          .price-tag {
            font-size: 8.5pt;
            font-weight: 900;
          }
        </style>
      </head>
      <body>
        ${labelsHtml}
        <script>
          window.onload = function() {
            window.focus();
            window.print();
            setTimeout(function() { window.close(); }, 1500);
          };
        </script>
      </body>
      </html>
    `);
    printWin.document.close();
  };

  return (
    <div className="space-y-6 animate-fade-in font-sans" dir="rtl">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-6 left-6 z-50 p-4 rounded-2xl shadow-2xl flex items-center gap-3 border text-sm font-bold backdrop-blur-md transition-all duration-300 animate-slide-up ${
            toast.type === "success"
              ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-200"
              : toast.type === "error"
              ? "bg-rose-950/90 border-rose-500/40 text-rose-200"
              : "bg-amber-950/90 border-amber-500/40 text-amber-200"
          }`}
        >
          {toast.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
          {toast.type === "error" && <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />}
          {toast.type === "info" && <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header & Fast Diagnostic Button */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-amber-500/10 via-black/40 to-slate-900/60 border border-amber-500/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-inner shrink-0">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <span>منظومة المخزن العام وتكويد وطباعة الباركود Xprinter 👑</span>
              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                VIP Multi-Branch Warehouse
              </span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              إدارة مخزون البضائع للبيع وخامات التشغيل، جرد أول المدة، أذونات الصرف والتحويل، وتوليد وطباعة استيكرات الباركود للطابعة الحرارية Xprinter 🖨️
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShowDiagnosticModal(true)}
            className="py-2.5 px-3.5 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-400/30 text-xs font-black transition flex items-center gap-2 cursor-pointer shadow-md"
            title="فحص وإصلاح أعطال طابعة Xprinter"
          >
            <Wrench className="w-4 h-4 text-cyan-400" />
            <span>🛠️ فحص طابعة Xprinter</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAddProduct}
            className="py-2.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>تكويد وإضافة صنف جديد ➕</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 font-bold block">إجمالي الأصناف المسجلة</span>
            <span className="text-xl font-black text-white font-mono">{totalStockItems}</span>
          </div>
          <Layers className="w-7 h-7 text-amber-400/50" />
        </div>

        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 font-bold block">منتجات بيع للعملاء (Retail)</span>
            <span className="text-xl font-black text-emerald-400 font-mono">{retailItemsCount}</span>
          </div>
          <ShoppingBag className="w-7 h-7 text-emerald-400/50" />
        </div>

        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 font-bold block">خامات تشغيل واستهلاك</span>
            <span className="text-xl font-black text-cyan-400 font-mono">{consumableItemsCount}</span>
          </div>
          <Scissors className="w-7 h-7 text-cyan-400/50" />
        </div>

        <div className="p-4 rounded-3xl bg-[#14141e] border border-white/10 flex items-center justify-between">
          <div>
            <span className="text-[11px] text-slate-400 font-bold block">أصناف حرجة تحت حد الأمان</span>
            <span className={`text-xl font-black font-mono ${criticalItemsCount > 0 ? "text-rose-400" : "text-slate-400"}`}>
              {criticalItemsCount}
            </span>
          </div>
          <AlertTriangle className={`w-7 h-7 ${criticalItemsCount > 0 ? "text-rose-400" : "text-slate-600"}`} />
        </div>
      </div>

      {/* GLOBAL INSTANT BARCODE GUN SCANNER (ماسح الباركود السريع المباشر) */}
      <div className="p-4 rounded-3xl bg-gradient-to-r from-amber-500/20 via-black/80 to-slate-900 border-2 border-amber-500/50 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-400 shrink-0 shadow-inner">
            <Barcode className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h4 className="text-xs font-black text-white flex items-center gap-2">
              <span>ماسح الباركود المركزي الشامل (Laser Barcode Scanner 🔫)</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                جاهز للمسح المباشر
              </span>
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              وجه مسدس الباركود على أي منتج أو استيكر مطبوع للتعرف عليه فوراً والتحويل لطباعته أو صرفه
            </p>
          </div>
        </div>

        <div className="relative w-full md:w-96">
          <input
            type="text"
            value={globalBarcodeInput}
            onChange={(e) => setGlobalBarcodeInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleGlobalBarcodeScan(globalBarcodeInput);
              }
            }}
            placeholder="امسح الباركود أو ابحث بالاسم (لو الإسكانر عطلان)..."
            className="w-full py-2.5 pr-10 pl-20 rounded-2xl bg-black/90 border border-amber-500/60 text-amber-300 font-bold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/30 placeholder-slate-500"
          />
          <Barcode className="w-4 h-4 text-amber-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <button
            type="button"
            onClick={() => handleGlobalBarcodeScan(globalBarcodeInput)}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 py-1 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] transition cursor-pointer"
          >
            بحث 🔍
          </button>

          {globalSearchMatches.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl bg-[#12121a] border border-amber-500/40 shadow-2xl overflow-hidden divide-y divide-white/5">
              {globalSearchMatches.map((m) => (
                <button
                  key={`global-m-${m.id}`}
                  type="button"
                  onClick={() => {
                    setSelectedProductForLabel(m);
                    setSubTab("labels");
                    setGlobalBarcodeInput("");
                    showToast("success", `🎯 تم اختيار (${m.nameAr})`);
                  }}
                  className="w-full px-3 py-2 text-right hover:bg-amber-500/15 flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-white">{m.nameAr}</div>
                    <div className="text-[10px] font-mono text-amber-300">
                      {m.barcode || "بدون باركود"} • {m.usageType === "CONSUMABLE" ? "خامة تشغيل" : `${m.price} ج`}
                    </div>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-lg bg-white/10 text-slate-200 font-mono">
                    مخزن: {m.centralStockQty}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-black/50 rounded-2xl border border-white/10 overflow-x-auto">
        <button
          type="button"
          onClick={() => setSubTab("inventory")}
          className={`py-2 px-4 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            subTab === "inventory"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Package className="w-4 h-4" />
          <span>📦 كشف الأصناف والمخزون العام</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("labels")}
          className={`py-2 px-4 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            subTab === "labels"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Barcode className="w-4 h-4" />
          <span>🏷️ مصمم واستيكرات باركود Xprinter</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("purchases")}
          className={`py-2 px-4 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            subTab === "purchases"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>📥 أذونات الإضافة ورصيد أول المدة</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("transfers")}
          className={`py-2 px-4 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            subTab === "transfers"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>🚚 التحويلات والصرف للفروع</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab("consumption")}
          className={`py-2 px-4 rounded-xl text-xs font-black transition flex items-center gap-2 whitespace-nowrap cursor-pointer ${
            subTab === "consumption"
              ? "bg-amber-500 text-slate-950 shadow-md"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>📊 تقرير الاستهلاك اليومي الذكي</span>
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          SUB-TAB 1: PRODUCTS & STOCKS LIST
         ───────────────────────────────────────────────────────────── */}
      {subTab === "inventory" && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 p-1 bg-black/40 rounded-2xl border border-white/10 flex-wrap">
              <button
                type="button"
                onClick={() => setUsageFilter("ALL")}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                  usageFilter === "ALL" ? "bg-amber-500 text-slate-950 font-black shadow-md" : "text-slate-400 hover:text-white"
                }`}
              >
                الكل ({products.length})
              </button>
              <button
                type="button"
                onClick={() => setUsageFilter("RETAIL")}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                  usageFilter === "RETAIL" ? "bg-amber-500 text-slate-950 font-black shadow-md" : "text-slate-400 hover:text-white"
                }`}
              >
                <span>🛍️ بضاعة بيع للعملاء</span>
                <span className="font-mono text-[10px]">({retailItemsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setUsageFilter("CONSUMABLE")}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                  usageFilter === "CONSUMABLE" ? "bg-amber-500 text-slate-950 font-black shadow-md" : "text-slate-400 hover:text-white"
                }`}
              >
                <span>💈 خامات تشغيل واستهلاك</span>
                <span className="font-mono text-[10px]">({consumableItemsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setUsageFilter("GENERAL")}
                className={`py-1.5 px-3 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                  usageFilter === "GENERAL" ? "bg-purple-500 text-white font-black shadow-md" : "text-slate-400 hover:text-white"
                }`}
              >
                <span>🔄 عام (بيع + خامة)</span>
                <span className="font-mono text-[10px]">({generalItemsCount})</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-full md:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث باسم الصنف أو الباركود..."
                  className="w-full py-2 pr-9 pl-3 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 font-sans"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowStockInModal(true)}
                className="py-2 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إذن إضافة / شراء 📥</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTransferModal(true)}
                className="py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Truck className="w-3.5 h-3.5" />
                <span>صرف للفرع 🚚</span>
              </button>
            </div>
          </div>

          {/* Table of Products */}
          <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
                  <th className="p-3.5">الصنف</th>
                  <th className="p-3.5">الباركود</th>
                  <th className="p-3.5">النوع والوحدة</th>
                  <th className="p-3.5">رصيد المخزن العام</th>
                  <th className="p-3.5">رصيد الفروع</th>
                  <th className="p-3.5">قيد الاستخدام بالصالون</th>
                  <th className="p-3.5">سعر البيع / التكلفة</th>
                  <th className="p-3.5 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-10 text-center space-y-2 text-slate-400">
                      <div className="text-3xl">📦</div>
                      <p className="font-bold text-white text-xs">المخزن فارغ وجاهز لإضافة أصنافك الحقيقية</p>
                      <p className="text-[11px] text-slate-400">
                        اضغط على <strong className="text-amber-300">«تكويد وإضافة صنف جديد ➕»</strong> وامسح باركود الصنف بالإسكانر أو ولّد له باركود تلقائي.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isLowCentral = (p.centralStockQty || 0) <= (p.minStockAlert || 5);
                    const branchBreakdown = branchDistributionMap.get(p.id) || [];
                    const totalBranchQty = branchFilter === "ALL"
                      ? branchBreakdown.reduce((sum, b) => sum + b.qty, 0)
                      : (p.stockQty || 0);
                    const isLowBranch = totalBranchQty <= (p.minStockAlert || 5);

                    return (
                      <tr key={p.id} className="hover:bg-white/[0.02] transition">
                        <td className="p-3.5 font-bold text-white flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-black/60 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                            {p.image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={p.image} alt={p.nameAr} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-4 h-4 text-amber-400/60" />
                            )}
                          </div>
                          <div>
                            <span className="block">{p.nameAr}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{p.category}</span>
                          </div>
                        </td>

                        <td className="p-3.5">
                          {p.barcode ? (
                            <div className="flex items-center gap-1.5 font-mono text-[11px] text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20 w-fit">
                              <Barcode className="w-3.5 h-3.5" />
                              <span>{p.barcode}</span>
                            </div>
                          ) : (
                            <span className="text-[10px] text-slate-500">بدون باركود</span>
                          )}
                        </td>

                        <td className="p-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                              p.usageType === "CONSUMABLE"
                                ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/30"
                                : p.usageType === "GENERAL"
                                ? "bg-purple-500/20 text-purple-300 border-purple-500/30"
                                : "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                            }`}
                          >
                            {p.usageType === "CONSUMABLE"
                              ? "خامة تشغيل"
                              : p.usageType === "GENERAL"
                              ? "عام (بيع+خامة)"
                              : "بيع زبائن"}{" "}
                            ({p.unit || "قطعة"})
                          </span>
                        </td>

                        <td className="p-3.5">
                          <span
                            className={`font-mono font-black text-xs px-2 py-0.5 rounded-lg border ${
                              isLowCentral ? "bg-rose-500/20 text-rose-300 border-rose-500/30" : "bg-black/40 text-white border-white/10"
                            }`}
                          >
                            {p.centralStockQty || 0} {p.unit || "قطعة"}
                          </span>
                        </td>

                        <td className="p-3.5">
                          <div className="space-y-1">
                            <span
                              className={`font-mono font-bold text-xs px-2 py-0.5 rounded-lg border inline-block ${
                                isLowBranch ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-black/40 text-slate-300 border-white/10"
                              }`}
                            >
                              {totalBranchQty} {p.unit || "قطعة"}
                            </span>
                            {branchFilter === "ALL" && branchBreakdown.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {branchBreakdown.map((b, idx) => (
                                  <span key={idx} className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 text-slate-400">
                                    {b.branchName}: <strong className="text-amber-300 font-mono">{b.qty}</strong>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>

                        <td className="p-3.5">
                          {p.usageType === "CONSUMABLE" || p.usageType === "GENERAL" ? (
                            <span className="font-mono text-cyan-300 font-bold bg-cyan-950/40 px-2 py-0.5 rounded-lg border border-cyan-500/30">
                              {p.currentOpenedUnits || 0} عبوة مفتوحة
                            </span>
                          ) : (
                            <span className="text-slate-600 font-mono">-</span>
                          )}
                        </td>

                        <td className="p-3.5">
                          {p.usageType === "RETAIL" || p.usageType === "GENERAL" ? (
                            <div>
                              <span className="font-mono font-black text-amber-400 block">{p.price} ج.م</span>
                              <span className="text-[10px] text-slate-500 font-mono">تكلفة: {p.costPrice || 0} ج.م</span>
                            </div>
                          ) : (
                            <span className="font-mono text-slate-300">تكلفة: {p.costPrice || 0} ج.م</span>
                          )}
                        </td>

                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProductForLabel(p);
                                setSubTab("labels");
                              }}
                              className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 transition cursor-pointer"
                              title="طباعة استيكر باركود Xprinter"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>

                            {canManageCatalog ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditProduct(p)}
                                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition cursor-pointer"
                                  title="تعديل بيانات الصنف وتسعير التكلفة (الأربعة الكبار)"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeletingProduct(p)}
                                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition cursor-pointer"
                                  title="حذف الصنف نهائياً"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span
                                className="p-1.5 rounded-lg bg-white/5 text-slate-500 border border-white/10"
                                title="تعديل الأصناف وأسعار التكلفة مسموح فقط للأربعة الكبار 🔒"
                              >
                                <Lock className="w-3.5 h-3.5" />
                              </span>
                            )}

                            {(p.usageType === "CONSUMABLE" || p.usageType === "GENERAL") && (
                              <button
                                type="button"
                                onClick={() => {
                                  setConsumptionForm({
                                    productId: p.id,
                                    branchId: p.branchId || activeBranchId,
                                    type: "OPEN_STATION_BOTTLE",
                                    quantity: 1,
                                    serviceName: "صرف عبوة للكرسي / محطة العمل",
                                    notes: "",
                                  });
                                  setShowConsumptionModal(true);
                                }}
                                className="p-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 transition cursor-pointer"
                                title="صرف عبوة جديدة لمحطة العمل بالصالون"
                              >
                                <Scissors className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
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

      {/* ─────────────────────────────────────────────────────────────
          SUB-TAB 2: XPRINTER BARCODE STICKER DESIGNER & PRINT
         ───────────────────────────────────────────────────────────── */}
      {subTab === "labels" && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Settings & Selection */}
          <div className="p-5 rounded-3xl bg-[#14141e] border border-amber-500/25 space-y-4">
            <h3 className="text-sm font-black text-white flex items-center gap-2">
              <Printer className="w-4 h-4 text-amber-400" />
              <span>إعدادات طباعة استيكر Xprinter (50x30 ملم)</span>
            </h3>

            {/* Select Product */}
            <div className="space-y-2">
              <label className="text-xs text-slate-300 font-bold block">اختر الصنف المراد طباعة باركوده:</label>
              <select
                value={selectedProductForLabel?.id || ""}
                onChange={(e) => {
                  const sel = allProducts.find((p) => p.id === e.target.value);
                  if (sel) setSelectedProductForLabel(sel);
                }}
                className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white text-xs font-bold focus:border-amber-400"
              >
                {allProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameAr} [{p.barcode || "بدون باركود"}]
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleGenerateAllMissingBarcodes}
                className="w-full py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>توليد باركود تلقائي لجميع الأصناف التي بدون باركود 🔄</span>
              </button>
            </div>

            {/* Print Quantity */}
            <div>
              <label className="text-xs text-slate-300 font-bold block mb-1">عدد الاستيكرات المراد طباعتها:</label>
              <div className="flex items-center gap-2">
                {[1, 5, 10, 20, 50].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setLabelPrintQty(q)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-mono font-bold transition border cursor-pointer ${
                      labelPrintQty === q
                        ? "bg-amber-500 text-slate-950 border-amber-400 font-black shadow-md"
                        : "bg-black/40 text-slate-300 border-white/10 hover:border-amber-400/40"
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {/* Print Button */}
            <button
              type="button"
              onClick={handlePrintLabels}
              disabled={!selectedProductForLabel?.barcode}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-black text-xs transition flex items-center justify-center gap-2 shadow-xl shadow-amber-500/20 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>إرسال أمر الطباعة لطابعة Xprinter 🖨️ ({labelPrintQty} ملصق)</span>
            </button>

            <div className="p-3 rounded-2xl bg-black/40 border border-white/5 text-[11px] text-slate-400 space-y-1">
              <span className="font-bold text-amber-300 block">💡 إرشادات طابعة Xprinter:</span>
              <p>• مقاس الاستيكر المعياري المظبوط برمجياً هو 50 مم × 30 مم (أو 40 × 25 مم).</p>
              <p>• إذا تخطت الطابعة الاستيكرات، اضغط على زر فحص الطابعة لمعايرة حساس الفواصل (Gap Sensor) بضغطة واحدة.</p>
            </div>
          </div>

          {/* Live Thermal Sticker Preview */}
          <div className="md:col-span-2 p-6 rounded-3xl bg-[#14141e] border border-white/10 flex flex-col items-center justify-center space-y-4">
            <span className="text-xs font-bold text-slate-400">معاينة استيكر الباركود الحراري (Thermal Preview):</span>

            {selectedProductForLabel ? (
              <div
                ref={printLabelAreaRef}
                className="w-72 h-44 bg-white text-black p-3 rounded-2xl shadow-2xl border-4 border-slate-700 flex flex-col justify-between items-center text-center select-none"
              >
                <div className="w-full text-center">
                  <span className="text-[11px] font-black block tracking-tight">صالونات وسبا الباشا VIP 👑</span>
                  <span className="text-xs font-black block truncate mt-0.5">{selectedProductForLabel.nameAr}</span>
                </div>

                {/* Barcode SVG */}
                <div className="w-full flex items-center justify-center my-1">
                  {selectedProductForLabel.barcode ? (
                    <div
                      dangerouslySetInnerHTML={{
                        __html: generateCode128Svg(selectedProductForLabel.barcode, {
                          height: 42,
                          moduleWidth: 1.8,
                          includeText: true,
                          fontSize: 11,
                        }),
                      }}
                      className="w-full flex justify-center"
                    />
                  ) : (
                    <div className="py-2 px-3 rounded-xl bg-amber-50 border border-amber-300 space-y-1.5 w-full">
                      <span className="text-[11px] text-rose-600 font-black block">لا يوجد باركود مسجل لهذا الصنف!</span>
                      <button
                        type="button"
                        onClick={handleAssignBarcodeToSelectedProduct}
                        className="py-1 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] transition shadow flex items-center justify-center gap-1 mx-auto cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>توليد وتثبيت باركود فريد الآن (DKN-XXXXXX) ⚡</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Price or Type */}
                <div className="w-full text-center">
                  <span className="text-xs font-black">
                    {selectedProductForLabel.usageType === "CONSUMABLE"
                      ? `خامات تشغيل — ${selectedProductForLabel.unit || "قطعة"}`
                      : `${selectedProductForLabel.price} ج.م`}
                  </span>
                </div>
              </div>
            ) : (
              <span className="text-xs text-slate-500">اختر صنفاً للمعاينة</span>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SUB-TAB 3: PURCHASES & OPENING INVENTORY LOGS
         ───────────────────────────────────────────────────────────── */}
      {subTab === "purchases" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-black text-white">سجل فواتير المشتريات وجرد رصيد أول المدة</h3>
            <button
              type="button"
              onClick={() => setShowStockInModal(true)}
              className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إذن إضافة / فاتورة شراء جديدة ➕</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
                  <th className="p-3.5">رقم الإذن</th>
                  <th className="p-3.5">النوع</th>
                  <th className="p-3.5">الصنف</th>
                  <th className="p-3.5">المورد</th>
                  <th className="p-3.5">الكمية</th>
                  <th className="p-3.5">سعر الوحدة</th>
                  <th className="p-3.5">الإجمالي</th>
                  <th className="p-3.5">الوجهة</th>
                  <th className="p-3.5">التاريخ والمسجل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {purchases.map((pur) => (
                  <tr key={pur.id} className="hover:bg-white/[0.02]">
                    <td className="p-3.5 font-mono text-amber-300 font-bold">{pur.invoiceNumber}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          pur.type === "OPENING_BALANCE"
                            ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                            : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        }`}
                      >
                        {pur.type === "OPENING_BALANCE" ? "جرد أول المدة" : "فاتورة شراء"}
                      </span>
                    </td>
                    <td className="p-3.5 font-bold text-white">{pur.product?.nameAr}</td>
                    <td className="p-3.5 text-slate-300">{pur.supplierName || "-"}</td>
                    <td className="p-3.5 font-mono font-bold text-emerald-400">+{pur.quantity}</td>
                    <td className="p-3.5 font-mono text-slate-300">{pur.costPrice} ج.م</td>
                    <td className="p-3.5 font-mono font-black text-amber-400">{pur.totalCost} ج.م</td>
                    <td className="p-3.5 text-slate-300">
                      {pur.destination === "CENTRAL" ? "المخزن العام" : "فرع محدد"}
                    </td>
                    <td className="p-3.5 text-[11px] text-slate-400 font-mono">
                      {new Date(pur.createdAt).toLocaleDateString("ar-EG")} ({pur.recordedBy})
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SUB-TAB 4: TRANSFERS TO BRANCHES
         ───────────────────────────────────────────────────────────── */}
      {subTab === "transfers" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-black text-white">سجل أذونات الصرف والتحويل من المخزن العام للفروع</h3>
            <button
              type="button"
              onClick={() => setShowTransferModal(true)}
              className="py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Truck className="w-4 h-4" />
              <span>إذن صرف وتحويل جديد للفرع 🚚</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
                  <th className="p-3.5">رقم التحويل</th>
                  <th className="p-3.5">الصنف المحول</th>
                  <th className="p-3.5">الفرع المستلم</th>
                  <th className="p-3.5">الكمية المصروفة</th>
                  <th className="p-3.5">مسئول الصرف</th>
                  <th className="p-3.5">المستلم بالفرع</th>
                  <th className="p-3.5">الحالة والتاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {transfers.map((trf) => (
                  <tr key={trf.id} className="hover:bg-white/[0.02]">
                    <td className="p-3.5 font-mono text-amber-300 font-bold">{trf.transferNumber}</td>
                    <td className="p-3.5 font-bold text-white">
                      <div>{trf.product?.nameAr}</div>
                      <span className="text-[10px] text-slate-400">
                        {trf.product?.usageType === "CONSUMABLE" ? "💈 خامة تشغيل" : "🛍️ منتج بيع"}
                      </span>
                    </td>
                    <td className="p-3.5 text-cyan-300 font-bold">📍 {trf.toBranch?.name}</td>
                    <td className="p-3.5 font-mono font-black text-amber-400">
                      {trf.quantity} {trf.product?.unit || "قطعة"}
                    </td>
                    <td className="p-3.5 text-slate-300">{trf.dispatchedBy}</td>
                    <td className="p-3.5 text-slate-300">{trf.receivedBy || "بانتظار الكاشير..."}</td>
                    <td className="p-3.5">
                      {trf.status === "COMPLETED" ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold">
                          تم الاستلام ✅
                        </span>
                      ) : trf.status === "CANCELLED" ? (
                        <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                          ملغي ❌
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold animate-pulse">
                            ⏳ بانتظار استلام كاشير الفرع
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCancelPendingTransfer(trf.id)}
                            className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-200 border border-white/10 text-[10px] font-bold cursor-pointer"
                            title="إلغاء التحويل وإعادة الرصيد للمخزن"
                          >
                            إلغاء ↩️
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          SUB-TAB 5: SMART DAILY CONSUMPTION LOGS & REPLENISHMENT
         ───────────────────────────────────────────────────────────── */}
      {subTab === "consumption" && (
        <div className="space-y-6">
          {/* Daily Report KPI */}
          {dailyReport && dailyReport.lowStockAlerts && dailyReport.lowStockAlerts.length > 0 && (
            <div className="p-5 rounded-3xl bg-rose-500/10 border border-rose-500/30 space-y-3">
              <h4 className="text-xs font-black text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>تنبيه الاحتياجات والنواقص الحرجة للفروع (نظام الذكاء التنبؤي):</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {dailyReport.lowStockAlerts.map((alert: any) => (
                  <div key={alert.id} className="p-3 rounded-2xl bg-black/60 border border-rose-500/20 text-xs space-y-1">
                    <div className="flex justify-between font-bold text-white">
                      <span>{alert.nameAr}</span>
                      <span className="font-mono text-rose-400">{alert.stockQty} {alert.unit} متبقي</span>
                    </div>
                    <p className="text-[11px] text-amber-300">💡 الإجراء المقترح: {alert.recommendedAction}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Table of Consumption */}
          <div className="overflow-x-auto rounded-3xl border border-white/10 bg-[#14141e]">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-white/10 bg-black/40 text-slate-400 font-bold">
                  <th className="p-3.5">الخامة المستهلكة</th>
                  <th className="p-3.5">الفرع</th>
                  <th className="p-3.5">الكمية المستهلكة</th>
                  <th className="p-3.5">الخدمة المرتبطة / السبب</th>
                  <th className="p-3.5">طريقة الخصم</th>
                  <th className="p-3.5">التاريخ والوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {consumptionLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="p-3.5 font-bold text-white">{log.product?.nameAr}</td>
                    <td className="p-3.5 text-slate-300">📍 {log.branch?.name}</td>
                    <td className="p-3.5 font-mono font-black text-rose-400">
                      -{log.quantityConsumed} {log.unit}
                    </td>
                    <td className="p-3.5 text-slate-300">{log.serviceName}</td>
                    <td className="p-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          log.reason === "AUTO_SERVICE_RULE"
                            ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                            : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                        }`}
                      >
                        {log.reason === "AUTO_SERVICE_RULE" ? "خصم آلي مع تذكرة الخدمة ✂️" : "صرف لمحطة عمل 🧴"}
                      </span>
                    </td>
                    <td className="p-3.5 text-[11px] text-slate-400 font-mono">
                      {new Date(log.createdAt).toLocaleDateString("ar-EG")} - {new Date(log.createdAt).toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: ADD / EDIT PRODUCT WITH AUTO BARCODE
         ───────────────────────────────────────────────────────────── */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Barcode className="w-4 h-4 text-amber-400" />
                <span>{editingProduct ? `تعديل الصنف (${editingProduct.nameAr})` : "تكويد وإضافة صنف جديد للمخزن"}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3.5 text-xs">
              {/* Usage Type: Retail vs Consumable vs General */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">نوع استخدام الصنف:</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setProductForm({ ...productForm, usageType: "RETAIL" })}
                    className={`py-2 px-2 rounded-xl font-bold transition flex items-center justify-center gap-1 cursor-pointer border text-[11px] ${
                      productForm.usageType === "RETAIL"
                        ? "bg-amber-500 text-slate-950 border-amber-400 font-black shadow-md"
                        : "bg-black/50 text-slate-400 border-white/10 hover:border-white/20"
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>🛍️ بيع للعملاء</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductForm({ ...productForm, usageType: "CONSUMABLE" })}
                    className={`py-2 px-2 rounded-xl font-bold transition flex items-center justify-center gap-1 cursor-pointer border text-[11px] ${
                      productForm.usageType === "CONSUMABLE"
                        ? "bg-cyan-500 text-slate-950 border-cyan-400 font-black shadow-md"
                        : "bg-black/50 text-slate-400 border-white/10 hover:border-white/20"
                    }`}
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>💈 خامة تشغيل</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductForm({ ...productForm, usageType: "GENERAL" })}
                    className={`py-2 px-2 rounded-xl font-bold transition flex items-center justify-center gap-1 cursor-pointer border text-[11px] ${
                      productForm.usageType === "GENERAL"
                        ? "bg-purple-500 text-white border-purple-400 font-black shadow-md"
                        : "bg-black/50 text-slate-400 border-white/10 hover:border-white/20"
                    }`}
                  >
                    <span>🔄 عام (بيع+خامة)</span>
                  </button>
                </div>
              </div>

              {/* Barcode Option (Dual Mode: Existing Factory Barcode Scan vs Auto-Generate) */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/15 via-black/70 to-slate-900 border-2 border-amber-500/35 space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setProductForm((prev) => ({
                        ...prev,
                        barcodeType: "EXISTING",
                        barcode: editingProduct?.barcodeType === "EXISTING" ? editingProduct.barcode || "" : "",
                      }));
                      setTimeout(() => productBarcodeInputRef.current?.focus(), 60);
                    }}
                    className={`py-2 px-3 rounded-xl text-[11px] font-black border cursor-pointer transition ${
                      productForm.barcodeType === "EXISTING"
                        ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow"
                        : "bg-black/60 text-slate-300 border-white/10 hover:border-white/30"
                    }`}
                  >
                    🔫 الصنف له باركود (اسكان)
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setProductForm((prev) => ({ ...prev, barcodeType: "AUTO" }));
                      if (!productForm.barcode || productForm.barcodeType === "EXISTING") {
                        await handleGenerateBarcode();
                      }
                    }}
                    className={`py-2 px-3 rounded-xl text-[11px] font-black border cursor-pointer transition ${
                      productForm.barcodeType === "AUTO"
                        ? "bg-amber-500 text-slate-950 border-amber-400 shadow"
                        : "bg-black/60 text-slate-300 border-white/10 hover:border-white/30"
                    }`}
                  >
                    🏷️ بدون باركود (توليد تلقائي)
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    ref={productBarcodeInputRef}
                    type="text"
                    value={productForm.barcode}
                    onChange={(e) => setProductForm({ ...productForm, barcode: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        // Prevent Barcode Gun Enter from prematurely submitting the form before entering product name/price
                        e.preventDefault();
                        const scanned = productForm.barcode.trim();
                        if (!scanned) return;
                        const existing = masterProducts.find(
                          (p) => p.barcode && p.barcode.trim().toLowerCase() === scanned.toLowerCase() && p.id !== editingProduct?.id
                        );
                        if (existing) {
                          showToast("info", `⚠️ الباركود [${scanned}] مسجل مسبقاً باسم (${existing.nameAr})`);
                        } else {
                          showToast("success", `✅ تم قراءة الباركود [${scanned}] — أكمل اسم الصنف والسعر واحفظ`);
                          productNameInputRef.current?.focus();
                        }
                      }
                    }}
                    placeholder={
                      productForm.barcodeType === "EXISTING"
                        ? "وجّه مسدس الباركود على العبوة الآن أو اكتب الرقم..."
                        : "سيتم التوليد تلقائياً (DKN-XXXXXX)"
                    }
                    className="flex-1 py-2 px-3 rounded-xl bg-black/80 border border-amber-500/40 text-amber-300 font-mono font-bold focus:outline-none focus:border-emerald-400"
                  />
                  {productForm.barcodeType === "AUTO" && (
                    <button
                      type="button"
                      onClick={handleGenerateBarcode}
                      className="py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold transition flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>توليد جديد</span>
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-slate-400">
                  {productForm.barcodeType === "EXISTING"
                    ? "💡 بعد مسح الباركود بمسدس الليزر، المؤشر هينتقل تلقائياً لخانة الاسم لتكملة بيانات الصنف."
                    : "💡 يمكنك طباعة استيكرات هذا الباركود على طابعة Xprinter مباشرة بعد الحفظ."}
                </p>
              </div>

              {/* Name & Unit */}
              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="text-slate-300 font-bold block mb-1">اسم الصنف بالعربي:</label>
                  <input
                    ref={productNameInputRef}
                    type="text"
                    required
                    value={productForm.nameAr}
                    onChange={(e) => setProductForm({ ...productForm, nameAr: e.target.value })}
                    placeholder="مثال: شفرات حلاقة دوركو أو عطر دقن الباشا"
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الوحدة:</label>
                  <select
                    value={productForm.unit}
                    onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                  >
                    <option value="قطعة">قطعة / شفرة</option>
                    <option value="عبوة">عبوة / زجاجة</option>
                    <option value="جرام">جرام</option>
                    <option value="مل">مل (مليلتر)</option>
                    <option value="علبة">علبة / باكت</option>
                  </select>
                </div>
              </div>

              {/* Prices & Quantities */}
              <div className="grid grid-cols-2 gap-3">
                {(productForm.usageType === "RETAIL" || productForm.usageType === "GENERAL") && (
                  <div>
                    <label className="text-slate-300 font-bold block mb-1">سعر البيع للزبون (ج.م):</label>
                    <input
                      type="number"
                      min="0"
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                      className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-amber-400 font-mono font-bold"
                    />
                  </div>
                )}

                <div>
                  <label className="text-slate-300 font-bold block mb-1">سعر الشراء والتكلفة (ج.م):</label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.costPrice}
                    onChange={(e) => setProductForm({ ...productForm, costPrice: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">رصيد المخزن العام:</label>
                  <input
                    type="number"
                    min="0"
                    value={productForm.centralStockQty}
                    onChange={(e) => setProductForm({ ...productForm, centralStockQty: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">حد التنبيه والنواقص:</label>
                  <input
                    type="number"
                    min="1"
                    value={productForm.minStockAlert}
                    onChange={(e) => setProductForm({ ...productForm, minStockAlert: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg shadow-amber-500/20 cursor-pointer"
              >
                {editingProduct ? "حفظ التعديلات على الصنف 💾" : "حفظ وتكويد الصنف بالمخزن 🛍️"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: STOCK-IN / PURCHASE / OPENING BALANCE
         ───────────────────────────────────────────────────────────── */}
      {showStockInModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-[#12121a] border border-emerald-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>إذن إضافة مخزن (مشتريات أو جرد أول المدة)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowStockInModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStockIn} className="space-y-3.5 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">نوع الإضافة:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStockInForm({ ...stockInForm, type: "PURCHASE" })}
                    className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                      stockInForm.type === "PURCHASE"
                        ? "bg-emerald-500 text-slate-950 border-emerald-400 font-black"
                        : "bg-black/50 text-slate-400 border-white/10"
                    }`}
                  >
                    فاتورة شراء جديدة
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockInForm({ ...stockInForm, type: "OPENING_BALANCE" })}
                    className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                      stockInForm.type === "OPENING_BALANCE"
                        ? "bg-purple-500 text-white border-purple-400 font-black"
                        : "bg-black/50 text-slate-400 border-white/10"
                    }`}
                  >
                    جرد رصيد أول المدة
                  </button>
                </div>
              </div>

              {/* Barcode Gun Laser Scanner */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/20 via-black/80 to-slate-900 border-2 border-emerald-500/50 space-y-2 shadow-lg">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-emerald-300 flex items-center gap-1.5">
                    <Barcode className="w-4 h-4 text-emerald-400" />
                    <span>مسح الباركود بالمسدس (Laser Scanner 🔫):</span>
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">اضغط Enter للاختيار</span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={stockInBarcodeInput}
                    onChange={(e) => {
                      setStockInBarcodeInput(e.target.value);
                      handleStockInBarcodeScan(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleStockInBarcodeScan(stockInBarcodeInput, true);
                      }
                    }}
                    placeholder="امسح الباركود أو اكتب جزء من اسم الصنف..."
                    className="w-full py-2.5 pr-9 pl-16 rounded-xl bg-black/90 border border-emerald-500/60 text-emerald-300 font-bold text-xs focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-500/30 placeholder-slate-500"
                  />
                  <Barcode className="w-4 h-4 text-emerald-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => handleStockInBarcodeScan(stockInBarcodeInput, true)}
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 py-1 px-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[10px] transition cursor-pointer"
                  >
                    بحث 🔍
                  </button>
                </div>
                {stockInSearchMatches.length > 0 && !stockInMatchedProduct && (
                  <div className="rounded-xl bg-black/90 border border-emerald-500/30 divide-y divide-white/5 overflow-hidden">
                    {stockInSearchMatches.map((m) => (
                      <button
                        key={`in-m-${m.id}`}
                        type="button"
                        onClick={() => {
                          setStockInMatchedProduct(m);
                          setStockInForm((prev) => ({
                            ...prev,
                            productId: m.id,
                            costPrice: m.costPrice || 0,
                          }));
                          setStockInBarcodeInput("");
                          stockInQtyRef.current?.focus();
                        }}
                        className="w-full px-3 py-1.5 text-right hover:bg-emerald-500/15 flex items-center justify-between text-[11px] cursor-pointer"
                      >
                        <span className="font-bold text-white">{m.nameAr}</span>
                        <span className="font-mono text-emerald-300">{m.barcode || "بدون باركود"}</span>
                      </button>
                    ))}
                  </div>
                )}
                {stockInMatchedProduct && (
                  <div className="p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-[11px] text-emerald-200 flex items-center justify-between font-bold">
                    <span>✅ تم التعرف: {stockInMatchedProduct.nameAr}</span>
                    <span className="font-mono text-amber-300">مخزن: {stockInMatchedProduct.centralStockQty} {stockInMatchedProduct.unit}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">أو اختر الصنف يدوياً من كافة المنتجات:</label>
                <select
                  required
                  value={stockInForm.productId}
                  onChange={(e) => {
                    const prod = masterProducts.find((p) => p.id === e.target.value);
                    setStockInForm({
                      ...stockInForm,
                      productId: e.target.value,
                      costPrice: prod?.costPrice || 0,
                    });
                    if (prod) setStockInMatchedProduct(prod);
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold text-xs focus:border-emerald-400"
                >
                  <option value="">اختر الصنف من القائمة...</option>
                  {masterProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameAr} [{p.barcode || "بدون باركود"}] — رصيد المخزن: {p.centralStockQty} {p.unit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">الكمية المضافة:</label>
                  <input
                    ref={stockInQtyRef}
                    type="number"
                    min="1"
                    required
                    value={stockInForm.quantity}
                    onChange={(e) => setStockInForm({ ...stockInForm, quantity: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-emerald-400 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="text-slate-300 font-bold block mb-1">سعر الشراء للوحدة (ج.م):</label>
                  <input
                    type="number"
                    min="0"
                    value={stockInForm.costPrice}
                    onChange={(e) => setStockInForm({ ...stockInForm, costPrice: Number(e.target.value) })}
                    className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">اسم المورد / الشركة:</label>
                <input
                  type="text"
                  value={stockInForm.supplierName}
                  onChange={(e) => setStockInForm({ ...stockInForm, supplierName: e.target.value })}
                  placeholder="مثال: شركة دوركو أو مستورد العطور"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition shadow-lg cursor-pointer"
              >
                تأكيد إذن الإضافة للمخزن 📥
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: MULTI-ITEM BRANCH DISPATCH (Sends Checklist to Cashier)
         ───────────────────────────────────────────────────────────── */}
      {showTransferModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-xl bg-[#12121a] border border-amber-500/40 rounded-3xl p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Truck className="w-4 h-4 text-amber-400" />
                  <span>توزيع وصرف أصناف للفرع (لستة استلام للكاشير 📋)</span>
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  أضف منتجات بيع أو خامات تشغيل للقائمة — ستصل لكاشير الفرع للمراجعة والتأكيد قبل دخولها رصيد الفرع.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTransfer} className="space-y-3.5 text-xs">
              {/* Target Branch */}
              <div>
                <label className="text-slate-300 font-bold block mb-1">الفرع المستلم:</label>
                <select
                  required
                  value={transferForm.toBranchId}
                  onChange={(e) => setTransferForm({ ...transferForm, toBranchId: e.target.value })}
                  className="w-full py-2.5 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                >
                  <option value="">اختر الفرع...</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Barcode Scan OR Name Search to Add Items to Dispatch List */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-500/20 via-black/80 to-slate-900 border-2 border-amber-500/50 space-y-2 shadow-lg">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                    <Barcode className="w-4 h-4 text-amber-400" />
                    <span>امسح الباركود أو ابحث بالاسم لإضافة صنف للقائمة:</span>
                  </label>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={transferBarcodeInput}
                    onChange={(e) => {
                      setTransferBarcodeInput(e.target.value);
                      handleTransferBarcodeScan(e.target.value);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleTransferBarcodeScan(transferBarcodeInput, true);
                      }
                    }}
                    placeholder="امسح الباركود أو اكتب اسم المنتج / الخامة..."
                    className="w-full py-2.5 pr-9 pl-16 rounded-xl bg-black/90 border border-amber-500/60 text-amber-300 font-bold text-xs focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-500/30 placeholder-slate-500"
                  />
                  <Barcode className="w-4 h-4 text-amber-400 absolute right-2.5 top-1/2 -translate-y-1/2" />
                  <button
                    type="button"
                    onClick={() => handleTransferBarcodeScan(transferBarcodeInput, true)}
                    className="absolute left-1.5 top-1/2 -translate-y-1/2 py-1 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[10px] transition cursor-pointer"
                  >
                    إضافة ➕
                  </button>
                </div>

                {transferSearchMatches.length > 0 && (
                  <div className="rounded-xl bg-black/95 border border-amber-500/30 divide-y divide-white/5 overflow-hidden">
                    {transferSearchMatches.map((m) => (
                      <button
                        key={`trf-m-${m.id}`}
                        type="button"
                        onClick={() => addItemToDispatchCart(m, 1)}
                        className="w-full px-3 py-2 text-right hover:bg-amber-500/15 flex items-center justify-between text-[11px] cursor-pointer"
                      >
                        <div>
                          <span className="font-bold text-white">{m.nameAr}</span>
                          <span className="text-[10px] text-slate-400 block font-mono">
                            {m.usageType === "CONSUMABLE" ? "💈 خامة تشغيل" : "🛍️ منتج بيع"} • {m.barcode || "بدون باركود"}
                          </span>
                        </div>
                        <span className="font-mono text-emerald-300 font-bold">
                          متاح: {m.centralStockQty} {m.unit} (+ إضافة)
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <div className="pt-1">
                  <select
                    value=""
                    onChange={(e) => {
                      const prod = masterProducts.find((p) => p.id === e.target.value);
                      if (prod) addItemToDispatchCart(prod, 1);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-black/70 border border-white/10 text-slate-200 font-bold text-xs"
                  >
                    <option value="">+ أو اختر صنفاً يدوياً من القائمة لإضافته للشحنة...</option>
                    {masterProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr} ({p.usageType === "CONSUMABLE" ? "خامة" : "بيع"}) — متاح بالمخزن: {p.centralStockQty} {p.unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dispatch Cart List */}
              <div className="rounded-2xl bg-black/50 border border-white/10 p-3 space-y-2 max-h-52 overflow-y-auto">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-black text-amber-300">
                    📋 الأصناف المجهزة للإرسال ({dispatchCart.length}):
                  </span>
                  {dispatchCart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDispatchCart([])}
                      className="text-rose-300 hover:text-rose-200 text-[10px] font-bold cursor-pointer"
                    >
                      تفريغ القائمة
                    </button>
                  )}
                </div>

                {dispatchCart.length === 0 ? (
                  <p className="text-[11px] text-slate-500 text-center py-3">
                    لم يتم إضافة أي صنف للشحنة بعد — امسح الباركود أو اختر بالاسم من الأعلى.
                  </p>
                ) : (
                  dispatchCart.map((entry) => (
                    <div
                      key={`cart-${entry.product.id}`}
                      className="p-2 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white truncate">{entry.product.nameAr}</div>
                        <div className="text-[10px] text-slate-400">
                          {entry.product.usageType === "CONSUMABLE" ? "💈 خامة تشغيل" : "🛍️ بيع للجمهور"} • متاح: {entry.product.centralStockQty} {entry.product.unit}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          min={1}
                          max={entry.product.centralStockQty}
                          value={entry.quantity}
                          onChange={(e) => {
                            const val = Math.max(1, Math.min(entry.product.centralStockQty, Number(e.target.value) || 1));
                            setDispatchCart((prev) =>
                              prev.map((it) =>
                                it.product.id === entry.product.id ? { ...it, quantity: val } : it
                              )
                            );
                          }}
                          className="w-16 py-1 px-2 rounded-lg bg-black border border-amber-500/40 text-amber-300 font-mono font-black text-center"
                        />
                        <span className="text-[10px] text-slate-400">{entry.product.unit}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDispatchCart((prev) => prev.filter((it) => it.product.id !== entry.product.id))
                          }
                          className="p-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">ملاحظات للكاشير عند الاستلام (اختياري):</label>
                <input
                  type="text"
                  value={transferForm.notes}
                  onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                  placeholder="مثال: مراجعة عدد الشفرات والعطور والتأكد من التغليف"
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white"
                />
              </div>

              <button
                type="submit"
                disabled={dispatchSubmitting || dispatchCart.length === 0 || !transferForm.toBranchId}
                className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition shadow-lg cursor-pointer disabled:opacity-50"
              >
                {dispatchSubmitting
                  ? "جاري إرسال الشحنة..."
                  : `🚚 إرسال لستة الاستلام (${dispatchCart.length} صنف) لكاشير الفرع`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PRODUCT CONFIRMATION MODAL */}
      {deletingProduct && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-[#12121a] border-2 border-rose-500/50 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-rose-300 flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                <span>تأكيد حذف الصنف من المخزن</span>
              </h3>
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="space-y-2 text-xs text-slate-300">
              <p>
                هل أنت متأكد من حذف الصنف: <strong className="text-white">{deletingProduct.nameAr}</strong>؟
              </p>
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-xl p-2.5">
                ⚠️ سيتم حذف الصنف وسجلات حركته المرتبطة من قاعدة البيانات نهائياً.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingProduct}
                onClick={handleConfirmDeleteProduct}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs cursor-pointer disabled:opacity-50"
              >
                {isDeletingProduct ? "جاري الحذف..." : "🗑️ نعم، احذف الصنف نهائياً"}
              </button>
              <button
                type="button"
                onClick={() => setDeletingProduct(null)}
                className="py-2.5 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 4: STATION HANDOVER / CONSUMABLE DEPLETION
         ───────────────────────────────────────────────────────────── */}
      {showConsumptionModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-[#12121a] border border-cyan-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Scissors className="w-4 h-4 text-cyan-400" />
                <span>صرف خامة لمحطة العمل / الكرسي (Open Station Bottle)</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowConsumptionModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveConsumption} className="space-y-3.5 text-xs">
              <p className="text-slate-400 text-[11px]">
                سيتم فتح عبوة جديدة وتسليمها للكرسي أو محطة الخدمة، ونقلها من المخزون المغلق إلى (قيد الاستهلاك بالصالون 🧴)
              </p>

              <div>
                <label className="text-slate-300 font-bold block mb-1">الخامة:</label>
                <select
                  required
                  value={consumptionForm.productId}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, productId: e.target.value })}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-white font-bold"
                >
                  <option value="">اختر الخامة...</option>
                  {products
                    .filter((p) => p.usageType === "CONSUMABLE" || p.usageType === "GENERAL")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr} [رصيد مغلق: {p.stockQty} {p.unit}]
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">الكمية المسلمة (عدد العبوات):</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={consumptionForm.quantity}
                  onChange={(e) => setConsumptionForm({ ...consumptionForm, quantity: Number(e.target.value) })}
                  className="w-full py-2 px-3 rounded-xl bg-black/60 border border-white/10 text-cyan-400 font-mono font-bold"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition shadow-lg cursor-pointer"
              >
                تأكيد فتح وصرف العبوة لمحطة العمل 🧴
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 5: XPRINTER SMART DIAGNOSTIC TOOL & GUIDE
         ───────────────────────────────────────────────────────────── */}
      {showDiagnosticModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-lg bg-[#12121a] border border-cyan-500/40 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Wrench className="w-5 h-5 text-cyan-400" />
                <h3 className="text-sm font-black text-white">فاحص ومصلح طابعة Xprinter الذكي</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowDiagnosticModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="p-3.5 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-200 space-y-1.5">
                <span className="font-black text-white flex items-center gap-1.5">
                  <span>👑 أداة الفحص والإصلاح مثبتة وجاهزة على سطح مكتبك:</span>
                </span>
                <p>
                  تم وضع ملف باتش فحص ذكي باسم <strong className="text-amber-300">"فاحص ومصلح طابعة Xprinter الباشا.bat"</strong> على سطح المكتب (Desktop).
                </p>
                <p>
                  يقوم الباتش بفحص توصيلات الـ USB، تفريغ طابور الطباعة المعلق (Print Spooler)، وفحص تعريف الطابعة وإرسال صفحة اختبار فوري!
                </p>
              </div>

              {/* Hardware Calibration Guide (Gap Sensor) */}
              <div className="p-4 rounded-2xl bg-black/60 border border-amber-500/30 space-y-2">
                <span className="font-black text-amber-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  <span>حل مشكلة اللمبة الحمراء وتخطي استيكرات الباركود (Gap Sensor Calibration):</span>
                </span>
                <ol className="list-decimal list-inside space-y-1 text-slate-300 text-[11px] leading-relaxed">
                  <li>أغلق مفتاح الباور الخلفي للطابعة (Power Switch OFF).</li>
                  <li>اضغط واستمر بالضغط بإصبعك على زر <strong>FEED</strong> الأمامي.</li>
                  <li>شغل مفتاح الباور الخلفي مع الاستمرار بالضغط على زر <strong>FEED</strong>.</li>
                  <li>انتظر حتى تسمع صوت صفارتين (Beep ... Beep).</li>
                  <li><strong>ارفع إصبعك فوراً</strong> عن زر FEED!</li>
                  <li>ستسحب الطابعة استيكراً واحداً لمعايرة الأبعاد وتتحول الإضاءة للأزرق الثابت جاهزة للطباعة فوراً!</li>
                </ol>
              </div>

              {/* Download / Run Link */}
              <a
                href="/tools/diagnose_xprinter.bat"
                download="diagnose_xprinter.bat"
                className="w-full py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs transition flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تحميل أداة الفحص (diagnose_xprinter.bat) وتشغيلها</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
