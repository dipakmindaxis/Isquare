import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSpreadsheet,
  History,
  Image as ImageIcon,
  IndianRupee,
  Loader2,
  Lock,
  Package,
  PackagePlus,
  PackageX,
  RefreshCw,
  Search,
  ShoppingCart,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  getInventoryDashboard,
  getInventoryReturns,
  getInventorySamples,
  getInventoryScrapHistory,
  getInventorySummary,
  getInventoryTransactions,
  getStockAgeing,
  getStockAudits,
  getStockValuation,
  type InventoryDashboardData,
  type InventoryReturnItem,
  type InventorySampleItem,
  type InventoryScrapItem,
  type InventorySummaryItem,
  type InventoryTransactionItem,
  type StockAgeingItem,
  type StockAuditRecord,
  type StockValuationItem,
} from "../services/inventoryService";
import { formatINR } from "../utils/quotationCalculations";
import { productService, resolveProductImage } from "../services/quotationService";
import { exportToExcel, type ExcelExportData } from "../../../Utils/exportToExcel";
import { StockAdjustmentModal } from "../components/StockAdjustmentModal";
import { ScrapStockModal } from "../components/ScrapStockModal";
import { ProductStockHistoryModal } from "../components/ProductStockHistoryModal";
import { BulkStockImportModal } from "../components/BulkStockImportModal";
import { ProductDetailsModal } from "../components/ProductDetailsModal";
import Pagination from "../../../Components/Common/Pagination";
import { SearchableSelect } from "../../../Components/Common/SearchableSelect";
import {
  InventoryReturnsTab,
  InventorySamplesTab,
  StockAuditTab,
  ValuationAndAgeingTab,
} from "../components/InventoryOperationsTabs";
import { SalesOrderMaster } from "./SalesOrderMaster";
import { DeliveryChallanMaster } from "./DeliveryChallanMaster";
import { PurchaseOrderMaster } from "./PurchaseOrderMaster";
import { ProductMaster } from "./ProductMaster";
import { usePermissions } from "../../../hooks/usePermissions";
import {
  getAllProductCategories,
  type ProductCategoryItem,
} from "../../RSM/Pages/Master/EnquiryMaster/ProductCategory/ProductCategoryService";
import {
  getActiveSectors,
  type SectorItem,
} from "../../RSM/Pages/Master/EnquiryMaster/Sector/SectorService";

type InventoryModuleTab =
  | "inventory"
  | "sales-orders"
  | "delivery-challans"
  | "purchase-orders"
  | "product-master";

type InventoryTab =
  | "summary"
  | "logs"
  | "returns"
  | "samples"
  | "audit"
  | "valuation"
  | "scrap";
type StockStatusFilter =
  | "All"
  | "In Stock"
  | "Low Stock"
  | "Out of Stock"
  | "Not Tracked";

const formatDateTime = (iso: string): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const getTransactionVisuals = (
  t: InventoryTransactionItem,
): { badgeClass: string; signedQty: string; qtyClass: string } => {
  const norm = t.transactionType.trim().toLowerCase();
  const delta = t.newStock - t.previousStock;

  if (norm.includes("scrap")) {
    return {
      badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
      signedQty: `-${t.quantity}`,
      qtyClass: "text-rose-700",
    };
  }
  if (delta > 0) {
    return {
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      signedQty: `+${t.quantity}`,
      qtyClass: "text-emerald-700",
    };
  }
  if (delta < 0) {
    return {
      badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
      signedQty: `-${t.quantity}`,
      qtyClass: "text-amber-700",
    };
  }
  return {
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
    signedQty: String(t.quantity),
    qtyClass: "text-slate-700",
  };
};

export const InventoryMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canEditInventory = hasPermission("Inventory", "CanEdit");
  const canViewPurchasePrice = hasPermission("InventoryPurchasePrice", "CanView");
  const [searchParams, setSearchParams] = useSearchParams();

  const rawModuleTab = searchParams.get("tab");
  const moduleTab: InventoryModuleTab = useMemo(() => {
    if (
      rawModuleTab === "sales-orders" ||
      rawModuleTab === "delivery-challans" ||
      rawModuleTab === "purchase-orders" ||
      rawModuleTab === "product-master"
    ) {
      return rawModuleTab;
    }
    return "inventory";
  }, [rawModuleTab]);

  const moduleTabs: { id: InventoryModuleTab; label: string; icon: React.ReactElement }[] = [
    { id: "inventory", label: "Inventory", icon: <Package size={16} /> },
    { id: "sales-orders", label: "Sales Orders", icon: <ShoppingCart size={16} /> },
    { id: "delivery-challans", label: "Delivery Challans", icon: <Truck size={16} /> },
    { id: "purchase-orders", label: "Purchase Orders", icon: <ClipboardList size={16} /> },
    { id: "product-master", label: "Product Master", icon: <PackagePlus size={16} /> },
  ];

  const [activeTab, setActiveTab] = useState<InventoryTab>("summary");
  const [summaryItems, setSummaryItems] = useState<InventorySummaryItem[]>([]);
  const [dashboard, setDashboard] = useState<InventoryDashboardData | null>(null);
  const [sectors, setSectors] = useState<SectorItem[]>([]);
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransactionItem[]>([]);
  const [scrapHistory, setScrapHistory] = useState<InventoryScrapItem[]>([]);
  const [returnsList, setReturnsList] = useState<InventoryReturnItem[]>([]);
  const [samplesList, setSamplesList] = useState<InventorySampleItem[]>([]);
  const [auditsList, setAuditsList] = useState<StockAuditRecord[]>([]);
  const [valuationList, setValuationList] = useState<StockValuationItem[]>([]);
  const [ageingList, setAgeingList] = useState<StockAgeingItem[]>([]);
  const [productImageMap, setProductImageMap] = useState<Record<number, string>>({});
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({});
  const [bulkImportOpen, setBulkImportOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [sectorFilter, setSectorFilter] = useState<string>("All");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [productFilter, setProductFilter] = useState<string>("All");
  const [brandFilter, setBrandFilter] = useState<string>("All");
  const [modelFilter, setModelFilter] = useState<string>("All");
  const [sizeFilter, setSizeFilter] = useState<string>("All");
  const [itemCodeFilter, setItemCodeFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<StockStatusFilter>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const [adjustTarget, setAdjustTarget] =
    useState<InventorySummaryItem | null>(null);
  const [scrapTarget, setScrapTarget] = useState<InventorySummaryItem | null>(
    null,
  );
  const [historyTarget, setHistoryTarget] =
    useState<InventorySummaryItem | null>(null);
  const [viewTarget, setViewTarget] =
    useState<InventorySummaryItem | null>(null);
  const [viewLogTarget, setViewLogTarget] =
    useState<InventoryTransactionItem | null>(null);
  const [viewScrapTarget, setViewScrapTarget] =
    useState<InventoryScrapItem | null>(null);

  const fetchAllInventoryData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [
        sumRes,
        txRes,
        scrapRes,
        catRes,
        dashRes,
        retRes,
        smpRes,
        audRes,
        valRes,
        ageRes,
        prodRes,
        secRes,
      ] = await Promise.allSettled([
        getInventorySummary(),
        getInventoryTransactions(),
        getInventoryScrapHistory(),
        getAllProductCategories(),
        getInventoryDashboard(),
        getInventoryReturns(),
        getInventorySamples(),
        getStockAudits(),
        getStockValuation(),
        getStockAgeing(),
        productService.getAll(),
        getActiveSectors(),
      ]);

      const failures: string[] = [];

      if (sumRes.status === "fulfilled") {
        setSummaryItems(sumRes.value);
      } else {
        setSummaryItems([]);
        failures.push(
          axios.isAxiosError<{ message?: string }>(sumRes.reason)
            ? sumRes.reason.response?.data?.message || "summary"
            : "summary",
        );
      }

      if (txRes.status === "fulfilled") {
        setTransactions(txRes.value);
      } else {
        setTransactions([]);
        failures.push("stock logs");
      }

      if (scrapRes.status === "fulfilled") {
        setScrapHistory(scrapRes.value);
      } else {
        setScrapHistory([]);
        failures.push("scrap history");
      }

      if (catRes.status === "fulfilled") {
        const activeCategories = catRes.value
          .filter((c) => c.productCategoryIsActive && !c.productCategoryIsDeleted)
          .sort((a, b) => a.productCategoryName.localeCompare(b.productCategoryName));
        setCategories(activeCategories);
      }

      if (secRes.status === "fulfilled") {
        setSectors(secRes.value);
      }

      if (dashRes.status === "fulfilled") setDashboard(dashRes.value);
      if (retRes.status === "fulfilled") setReturnsList(retRes.value);
      if (smpRes.status === "fulfilled") setSamplesList(smpRes.value);
      if (audRes.status === "fulfilled") setAuditsList(audRes.value);
      if (valRes.status === "fulfilled") setValuationList(valRes.value);
      if (ageRes.status === "fulfilled") setAgeingList(ageRes.value);
      if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value)) {
        const imgMap: Record<number, string> = {};
        for (const prod of prodRes.value) {
          const rawImg =
            prod.productImageUrl ||
            prod.productImage ||
            prod.productImagePath ||
            prod.imageUrl ||
            "";
          const resolved = resolveProductImage(rawImg, prod.itemCode, prod.productName);
          if (resolved) {
            imgMap[prod.productId] = resolved;
          }
        }
        setProductImageMap(imgMap);
        setBrokenImages({});
      }

      if (failures.length > 0) {
        toast.error(`Failed to load ${failures.join(", ")}.`);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllInventoryData();
  }, [fetchAllInventoryData]);

  const stats = useMemo(() => {
    const tracked = summaryItems.filter((x) => x.trackStock);
    return {
      total: dashboard?.totalProducts ?? summaryItems.length,
      physicalQty:
        dashboard?.totalPhysicalStock ??
        tracked.reduce((s, x) => s + x.physicalStock, 0),
      availableQty:
        dashboard?.availableStock ??
        tracked.reduce((s, x) => s + x.availableStock, 0),
      reservedQty:
        dashboard?.reservedStock ??
        tracked.reduce((s, x) => s + x.reservedStock, 0),
      incomingQty:
        dashboard?.incomingStock ??
        summaryItems.reduce((s, x) => s + x.incomingStock, 0),
      totalStockValue:
        dashboard?.totalStockValue ??
        tracked.reduce((s, x) => s + x.physicalStock * (x.purchaseRate ?? 0), 0),
      lowStock:
        dashboard?.lowStockProducts ??
        tracked.filter((x) => x.stockStatus === "Low Stock").length,
      outOfStock:
        dashboard?.outOfStockProducts ??
        tracked.filter((x) => x.stockStatus === "Out of Stock").length,
    };
  }, [summaryItems, dashboard]);

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of summaryItems) {
      if (item.brand && item.brand.trim()) set.add(item.brand.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [summaryItems]);

  const modelOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of summaryItems) {
      if (item.model && item.model.trim()) set.add(item.model.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [summaryItems]);

  const sizeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of summaryItems) {
      if (item.size && item.size.trim()) set.add(item.size.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [summaryItems]);

  const itemCodeOptions = useMemo(() => {
    const set = new Set<string>();
    for (const item of summaryItems) {
      if (item.itemCode && item.itemCode.trim()) set.add(item.itemCode.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [summaryItems]);

  const hasActiveSummaryFilters =
    sectorFilter !== "All" ||
    categoryFilter !== "All" ||
    productFilter !== "All" ||
    brandFilter !== "All" ||
    modelFilter !== "All" ||
    sizeFilter !== "All" ||
    itemCodeFilter !== "All" ||
    statusFilter !== "All" ||
    searchQuery.trim() !== "";

  const handleResetSummaryFilters = () => {
    setSectorFilter("All");
    setCategoryFilter("All");
    setProductFilter("All");
    setBrandFilter("All");
    setModelFilter("All");
    setSizeFilter("All");
    setItemCodeFilter("All");
    setStatusFilter("All");
    setSearchQuery("");
  };

  const latestActivityByProduct = useMemo(() => {
    const map = new Map<number, number>();
    for (const tx of transactions) {
      const ts = new Date(tx.createdAt).getTime();
      if (!Number.isNaN(ts)) {
        const prev = map.get(tx.productId) ?? 0;
        if (ts > prev) {
          map.set(tx.productId, ts);
        }
      }
    }
    return map;
  }, [transactions]);

  const filteredSummary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaryItems
      .filter((item) => {
        const matchSector =
          sectorFilter === "All" ||
          String(item.sectorId ?? "") === sectorFilter;
        const matchCategory =
          categoryFilter === "All" ||
          String(item.productCategoryId ?? "") === categoryFilter;
        const matchProduct =
          productFilter === "All" || String(item.productId) === productFilter;
        const matchBrand =
          brandFilter === "All" || (item.brand || "").trim() === brandFilter;
        const matchModel =
          modelFilter === "All" || (item.model || "").trim() === modelFilter;
        const matchSize =
          sizeFilter === "All" || (item.size || "").trim() === sizeFilter;
        const matchItemCode =
          itemCodeFilter === "All" || item.itemCode.trim() === itemCodeFilter;
        const matchStatus =
          statusFilter === "All" || item.stockStatus === statusFilter;
        const matchSearch =
          !q ||
          item.itemCode.toLowerCase().includes(q) ||
          item.productName.toLowerCase().includes(q) ||
          (item.sectorName || "").toLowerCase().includes(q) ||
          (item.categoryName || "").toLowerCase().includes(q) ||
          (item.brand || "").toLowerCase().includes(q) ||
          (item.model || "").toLowerCase().includes(q) ||
          (item.size || "").toLowerCase().includes(q) ||
          item.stockStatus.toLowerCase().includes(q);
        return (
          matchSector &&
          matchCategory &&
          matchProduct &&
          matchBrand &&
          matchModel &&
          matchSize &&
          matchItemCode &&
          matchStatus &&
          matchSearch
        );
      })
      .sort((a, b) => {
        const tsA = latestActivityByProduct.get(a.productId) ?? 0;
        const tsB = latestActivityByProduct.get(b.productId) ?? 0;
        if (tsB !== tsA) return tsB - tsA;
        return a.productName.localeCompare(b.productName);
      });
  }, [
    summaryItems,
    latestActivityByProduct,
    sectorFilter,
    categoryFilter,
    productFilter,
    brandFilter,
    modelFilter,
    sizeFilter,
    itemCodeFilter,
    statusFilter,
    searchQuery,
  ]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter(
      (t) =>
        !q ||
        t.itemCode.toLowerCase().includes(q) ||
        t.productName.toLowerCase().includes(q) ||
        t.transactionType.toLowerCase().includes(q) ||
        (t.referenceNo || "").toLowerCase().includes(q) ||
        (t.remarks || "").toLowerCase().includes(q) ||
        (t.createdByName || "system").toLowerCase().includes(q),
    );
  }, [transactions, searchQuery]);

  const filteredScraps = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scrapHistory.filter(
      (s) =>
        !q ||
        s.itemCode.toLowerCase().includes(q) ||
        s.productName.toLowerCase().includes(q) ||
        s.reason.toLowerCase().includes(q) ||
        (s.scrappedByName || "system").toLowerCase().includes(q),
    );
  }, [scrapHistory, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    activeTab,
    searchQuery,
    categoryFilter,
    productFilter,
    brandFilter,
    modelFilter,
    sizeFilter,
    itemCodeFilter,
    statusFilter,
    itemsPerPage,
  ]);

  const activeTotalCount =
    activeTab === "summary"
      ? filteredSummary.length
      : activeTab === "logs"
        ? filteredTransactions.length
        : filteredScraps.length;

  const totalPages = Math.max(1, Math.ceil(activeTotalCount / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * itemsPerPage;

  const pagedSummary = useMemo(
    () => filteredSummary.slice(startIdx, startIdx + itemsPerPage),
    [filteredSummary, startIdx, itemsPerPage],
  );
  const pagedTransactions = useMemo(
    () => filteredTransactions.slice(startIdx, startIdx + itemsPerPage),
    [filteredTransactions, startIdx, itemsPerPage],
  );
  const pagedScraps = useMemo(
    () => filteredScraps.slice(startIdx, startIdx + itemsPerPage),
    [filteredScraps, startIdx, itemsPerPage],
  );

  const handleStockUpdated = () => {
    setAdjustTarget(null);
    setScrapTarget(null);
    fetchAllInventoryData();
    window.dispatchEvent(new Event("isquare_product_updated"));
  };

  const handleExport = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (activeTab === "summary") {
      if (filteredSummary.length === 0) {
        toast.warning("No inventory summary data to export.");
        return;
      }
      const rows: ExcelExportData[] = filteredSummary.map((item, idx) => {
        const base: ExcelExportData = {
          "Sr. No": idx + 1,
          "Item Code": item.itemCode,
          "Product Name": item.productName,
          Category: item.categoryName || "—",
          Brand: item.brand || "—",
          Model: item.model || "—",
          Size: item.size || "—",
          "Standard Rate": item.standardRate,
          "Physical Stock": item.trackStock ? item.physicalStock : "—",
          "Reserved Stock": item.trackStock ? item.reservedStock : "—",
          "Available Stock": item.trackStock ? item.availableStock : "—",
          "Incoming Stock": item.incomingStock,
          "Min Stock Alert": item.minStock ?? "—",
          "Track Stock": item.trackStock ? "Yes" : "No",
          Status: item.stockStatus,
        };
        if (canViewPurchasePrice) {
          base["Purchase Rate"] = item.purchaseRate ?? 0;
        }
        return base;
      });
      exportToExcel(rows, `Inventory_Summary_${dateStamp}`, "InventorySummary");
      return;
    }

    if (activeTab === "returns") {
      if (returnsList.length === 0) {
        toast.warning("No return records to export.");
        return;
      }
      const rows: ExcelExportData[] = returnsList.map((r, idx) => ({
        "Sr. No": idx + 1,
        "Return No": r.returnNumber,
        Type: r.returnType,
        "Item Code": r.itemCode,
        "Product Name": r.productName,
        Qty: r.quantity,
        Party: r.partyName || "—",
        Reference: r.referenceNo || "—",
        Reason: r.reason,
        Date: formatDateTime(r.createdAt),
      }));
      exportToExcel(rows, `Inventory_Returns_${dateStamp}`, "Returns");
      return;
    }

    if (activeTab === "samples") {
      if (samplesList.length === 0) {
        toast.warning("No sample records to export.");
        return;
      }
      const rows: ExcelExportData[] = samplesList.map((s, idx) => ({
        "Sr. No": idx + 1,
        "Sample No": s.sampleNumber,
        "Item Code": s.itemCode,
        "Product Name": s.productName,
        Customer: s.customerName,
        Issued: s.quantity,
        Returned: s.returnedQuantity,
        Pending: s.pendingQuantity,
        Status: s.status,
        "Issue Date": formatDateTime(s.issueDate),
      }));
      exportToExcel(rows, `Inventory_Samples_${dateStamp}`, "Samples");
      return;
    }

    if (activeTab === "valuation") {
      if (valuationList.length === 0) {
        toast.warning("No valuation data to export.");
        return;
      }
      const rows: ExcelExportData[] = valuationList.map((v, idx) => {
        const row: ExcelExportData = {
          "Sr. No": idx + 1,
          "Item Code": v.itemCode,
          "Product Name": v.productName,
          Category: v.categoryName || "—",
          Physical: v.physicalStock,
          "Sale Rate": v.standardRate,
          "Sale Value": v.saleValue,
        };
        if (canViewPurchasePrice) {
          row["Purchase Rate"] = v.purchaseRate ?? 0;
          row["Purchase Value"] = v.purchaseValue;
        }
        return row;
      });
      exportToExcel(rows, `Inventory_Valuation_${dateStamp}`, "Valuation");
      return;
    }

    if (activeTab === "audit") {
      if (auditsList.length === 0) {
        toast.warning("No stock audit records to export.");
        return;
      }
      const rows: ExcelExportData[] = auditsList.map((a, idx) => ({
        "Sr. No": idx + 1,
        "Audit No": a.auditNumber,
        "Audit Date": formatDateTime(a.auditDate),
        "Items Checked": a.totalItems,
        Discrepancies: a.discrepancyCount,
        "Stock Synced": a.adjustStock ? "Yes" : "No",
        "Audited By": a.auditedByName || "System",
        Notes: a.notes || "—",
      }));
      exportToExcel(rows, `Inventory_Audits_${dateStamp}`, "StockAudits");
      return;
    }

    if (activeTab === "logs") {
      if (filteredTransactions.length === 0) {
        toast.warning("No stock log data to export.");
        return;
      }
      const rows: ExcelExportData[] = filteredTransactions.map((t, idx) => ({
        "Sr. No": idx + 1,
        "Date & Time": formatDateTime(t.createdAt),
        "Item Code": t.itemCode,
        "Product Name": t.productName,
        Reference: t.referenceNo || "Manual",
        Action: t.transactionType,
        Qty: getTransactionVisuals(t).signedQty,
        "Previous Stock": t.previousStock,
        "New Stock": t.newStock,
        "Updated By": t.createdByName || "System",
        Remarks: t.remarks || "—",
      }));
      exportToExcel(rows, `Inventory_InOut_Logs_${dateStamp}`, "InOutLogs");
      return;
    }

    if (filteredScraps.length === 0) {
      toast.warning("No scrap history data to export.");
      return;
    }
    const rows: ExcelExportData[] = filteredScraps.map((s, idx) => ({
      "Sr. No": idx + 1,
      "Scrap Date": formatDateTime(s.scrappedAt),
      "Item Code": s.itemCode,
      "Product Name": s.productName,
      Qty: `-${s.quantity}`,
      "Previous Stock": s.previousStock,
      "New Stock": s.newStock,
      "Scrapped By": s.scrappedByName || "System",
      Reason: s.reason,
    }));
    exportToExcel(rows, `Inventory_Scrap_History_${dateStamp}`, "ScrapHistory");
  };

  const handleSelectModuleTab = (tabId: InventoryModuleTab) => {
    setSearchParams(tabId === "inventory" ? {} : { tab: tabId });
    if (tabId === "inventory") {
      fetchAllInventoryData();
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 md:p-6">
      <div className="mx-auto max-w-[1440px] space-y-5">
        {/* Page Heading & Top Actions matching Customer Master */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
              {moduleTab === "inventory"
                ? "Inventory Management"
                : moduleTabs.find((t) => t.id === moduleTab)?.label || "Inventory Management"}
            </h2>
          </div>

          {moduleTab === "inventory" && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={fetchAllInventoryData}
                disabled={isLoading}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#00234a] shadow-2xs transition hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 shadow-2xs transition hover:bg-emerald-100 cursor-pointer"
              >
                <FileSpreadsheet className="h-4 w-4" />
                <span>Export Excel</span>
              </button>
              {canEditInventory && (
                <button
                  type="button"
                  onClick={() => setBulkImportOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-[#FF7900] cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  <span>Bulk Stock Import</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Top-level Module Tabs matching Customer Master (0 border-radius) */}
        <div className="bg-white rounded-none shadow-xs border border-gray-200 px-4 pt-1 pb-0">
          <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
            {moduleTabs.map((tab) => {
              const isActive = moduleTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectModuleTab(tab.id)}
                  className={`flex items-center gap-2.5 px-4 py-3 text-[15px] font-medium border-b-2 whitespace-nowrap transition-all cursor-pointer rounded-none ${
                    isActive
                      ? "border-[#FF7900] text-[#FF7900] font-semibold bg-orange-50/50"
                      : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                  }`}
                >
                  <span className={isActive ? "text-[#FF7900]" : "text-gray-400"}>
                    {tab.icon}
                  </span>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {moduleTab === "sales-orders" && <SalesOrderMaster isTab={true} />}
        {moduleTab === "delivery-challans" && <DeliveryChallanMaster isTab={true} />}
        {moduleTab === "purchase-orders" && <PurchaseOrderMaster isTab={true} />}
        {moduleTab === "product-master" && <ProductMaster isTab={true} />}

        {moduleTab === "inventory" && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {/* Summary Cards (All 8 KPIs + Category Summary Tab) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab("summary");
                setStatusFilter("All");
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "All"
                  ? "border-[#FF7900] bg-orange-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00234a]">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Products
                </span>
                <span className="text-2xl font-bold text-[#00234a]">{stats.total}</span>
              </div>
            </button>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-[#00234a]">
                <Boxes className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Physical Stock
                </span>
                <span className="text-2xl font-bold text-[#00234a]">{stats.physicalQty}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Available Stock
                </span>
                <span className="text-2xl font-bold text-emerald-600">{stats.availableQty}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Reserved Stock
                </span>
                <span className="text-2xl font-bold text-amber-600">{stats.reservedQty}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <PackagePlus className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Incoming (PO)
                </span>
                <span className="text-2xl font-bold text-sky-700">{stats.incomingQty}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("valuation")}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:bg-slate-50 cursor-pointer"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                <IndianRupee className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Stock Value
                </span>
                <span className="text-xl font-bold text-[#00234a]">
                  {canViewPurchasePrice ? formatINR(stats.totalStockValue) : "Restricted"}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("summary");
                setStatusFilter("Low Stock");
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "Low Stock"
                  ? "border-amber-500 bg-amber-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Low Stock
                </span>
                <span className="text-2xl font-bold text-amber-600">
                  {stats.lowStock}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("summary");
                setStatusFilter("Out of Stock");
              }}
              className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "Out of Stock"
                  ? "border-rose-500 bg-rose-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <PackageX className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Out of Stock
                </span>
                <span className="text-2xl font-bold text-rose-600">
                  {stats.outOfStock}
                </span>
              </div>
            </button>
          </div>

          {/* Search, View Tabs & Filters */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[260px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by item code, product, category, brand, model, size..."
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
                />
              </div>

              {activeTab === "summary" && (
                <div className="w-48 shrink-0">
                  <SearchableSelect
                    value={statusFilter}
                    onChange={(val) =>
                      setStatusFilter(((val as string) || "All") as StockStatusFilter)
                    }
                    options={[
                      { value: "All", label: "All Stock Status" },
                      { value: "In Stock", label: "In Stock" },
                      { value: "Low Stock", label: "Low Stock" },
                      { value: "Out of Stock", label: "Out of Stock" },
                      { value: "Not Tracked", label: "Not Tracked" },
                    ]}
                    placeholder="All Stock Status"
                    isClearable={false}
                    minHeight="38px"
                    portal={true}
                  />
                </div>
              )}
            </div>

            <div className="grid w-full grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-white p-1 sm:grid-cols-4 lg:grid-cols-7">
              {(
                [
                  { id: "summary", label: "Summary" },
                  { id: "logs", label: "In/Out Logs" },
                  { id: "returns", label: "Returns" },
                  { id: "samples", label: "Samples" },
                  { id: "audit", label: "Stock Audit" },
                  { id: "valuation", label: "Valuation & Ageing" },
                  { id: "scrap", label: "Scrap History" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full rounded-lg px-3 py-2 text-center text-[13px] font-bold whitespace-nowrap transition cursor-pointer ${
                    activeTab === tab.id
                      ? "bg-[#FF7900] text-white shadow-2xs"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#00234a]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === "summary" && (
              <div className="grid grid-cols-2 gap-2.5 border-t border-slate-200/80 pt-3 sm:grid-cols-3 lg:grid-cols-7">
                <SearchableSelect
                  value={sectorFilter}
                  onChange={(val) => {
                    const nextSec = val ? String(val) : "All";
                    setSectorFilter(nextSec);
                    setCategoryFilter("All");
                    setProductFilter("All");
                  }}
                  options={[
                    { value: "All", label: "All Sectors" },
                    ...sectors.map((s) => ({
                      value: String(s.sectorId),
                      label: s.sectorName,
                    })),
                  ]}
                  placeholder="All Sectors"
                  isClearable={false}
                  minHeight="38px"
                  portal={true}
                />

                <SearchableSelect
                  value={categoryFilter}
                  onChange={(val) => {
                    setCategoryFilter(val ? String(val) : "All");
                    setProductFilter("All");
                  }}
                  options={[
                    { value: "All", label: "All Categories" },
                    ...(sectorFilter === "All"
                      ? categories
                      : categories.filter((c) => String(c.sectorId ?? "") === sectorFilter)
                    ).map((c) => ({
                      value: String(c.productCategoryId),
                      label: c.productCategoryName,
                    })),
                  ]}
                  placeholder="All Categories"
                  isClearable={false}
                  minHeight="38px"
                  portal={true}
                />

                <SearchableSelect
                  value={productFilter}
                  onChange={(val) => setProductFilter(val ? String(val) : "All")}
                  options={[
                    { value: "All", label: "All Products" },
                    ...summaryItems
                      .filter((p) => {
                        const okSec =
                          sectorFilter === "All" ||
                          String(p.sectorId ?? "") === sectorFilter;
                        const okCat =
                          categoryFilter === "All" ||
                          String(p.productCategoryId ?? "") === categoryFilter;
                        return okSec && okCat;
                      })
                      .map((p) => ({
                        value: String(p.productId),
                        label: p.productName,
                      })),
                  ]}
                  placeholder="All Products"
                  isClearable={false}
                  minHeight="38px"
                  portal={true}
                />

                <SearchableSelect
                  value={brandFilter}
                  onChange={(val) => setBrandFilter(val ? String(val) : "All")}
                  options={[
                    { value: "All", label: "All Brands" },
                    ...brandOptions.map((b) => ({ value: b, label: b })),
                  ]}
                  placeholder="All Brands"
                  isClearable={false}
                  minHeight="38px"
                  portal={true}
                />

                <SearchableSelect
                  value={modelFilter}
                  onChange={(val) => setModelFilter(val ? String(val) : "All")}
                  options={[
                    { value: "All", label: "All Models" },
                    ...modelOptions.map((m) => ({ value: m, label: m })),
                  ]}
                  placeholder="All Models"
                  isClearable={false}
                  minHeight="38px"
                  portal={true}
                />

                <SearchableSelect
                  value={sizeFilter}
                  onChange={(val) => setSizeFilter(val ? String(val) : "All")}
                  options={[
                    { value: "All", label: "All Sizes" },
                    ...sizeOptions.map((s) => ({ value: s, label: s })),
                  ]}
                  placeholder="All Sizes"
                  isClearable={false}
                  minHeight="38px"
                  portal={true}
                />

                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <SearchableSelect
                      value={itemCodeFilter}
                      onChange={(val) => setItemCodeFilter(val ? String(val) : "All")}
                      options={[
                        { value: "All", label: "All Item Codes" },
                        ...itemCodeOptions.map((code) => ({
                          value: code,
                          label: code,
                        })),
                      ]}
                      placeholder="All Item Codes"
                      isClearable={false}
                      minHeight="38px"
                      portal={true}
                    />
                  </div>

                  {hasActiveSummaryFilters && (
                    <button
                      type="button"
                      onClick={handleResetSummaryFilters}
                      className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#00234a] cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Tables */}
          <div className="overflow-x-auto rounded-none border border-slate-200">
            {activeTab === "summary" && (
              <table className="w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-2.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Sr. No.
                    </th>
                    <th className="px-2 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Image
                    </th>
                    <th className="px-2.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Item Code
                    </th>
                    <th className="px-2.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide">
                      Product Name
                    </th>
                    <th className="px-2.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Category
                    </th>
                    <th className="px-2.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Brand
                    </th>
                    <th className="px-2.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Model / Size
                    </th>
                    <th className="px-2.5 py-3 text-right text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Std. Rate
                    </th>
                    <th className="px-2 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Physical
                    </th>
                    <th className="px-2 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Reserved
                    </th>
                    <th className="px-2 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Available
                    </th>
                    <th className="px-2.5 py-3 text-right text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={12} className="py-12 text-center text-[15px] text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                        Loading inventory summary...
                      </td>
                    </tr>
                  ) : pagedSummary.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-12 text-center text-[15px] text-slate-500">
                        No products match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    pagedSummary.map((item, idx) => (
                      <tr key={item.productId} className="transition-colors hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-2.5 py-3 text-sm font-medium text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => setViewTarget(item)}
                            title="View product details"
                            className="mx-auto flex h-10 w-10 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 transition hover:border-[#FF7900] cursor-pointer"
                          >
                            {(() => {
                              const thumbSrc =
                                productImageMap[item.productId] ||
                                resolveProductImage("", item.itemCode, item.productName);
                              if (thumbSrc && !brokenImages[item.productId]) {
                                return (
                                  <img
                                    src={thumbSrc}
                                    alt={item.productName}
                                    className="h-full w-full object-contain"
                                    onError={() =>
                                      setBrokenImages((prev) => ({
                                        ...prev,
                                        [item.productId]: true,
                                      }))
                                    }
                                  />
                                );
                              }
                              return <ImageIcon className="h-4 w-4 text-slate-400" />;
                            })()}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-sm font-bold text-[#00234a]">
                          {item.itemCode}
                        </td>
                        <td className="px-2.5 py-3 text-[14.5px] font-bold text-slate-900 leading-snug">
                          {item.productName}
                        </td>
                        <td className="px-2.5 py-3 text-sm font-medium text-slate-700">
                          {item.categoryName || "—"}
                        </td>
                        <td className="px-2.5 py-3 text-sm text-slate-700">
                          {item.brand || "—"}
                        </td>
                        <td className="px-2.5 py-3 text-sm text-slate-700">
                          {[item.model, item.size].filter(Boolean).join(" / ") || "—"}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-right text-sm font-semibold text-slate-900">
                          {formatINR(item.standardRate)}
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-center text-base font-bold text-[#00234a]">
                          {item.trackStock ? item.physicalStock : "—"}
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-center text-base font-semibold text-amber-700">
                          {item.trackStock ? item.reservedStock : "—"}
                        </td>
                        <td className="whitespace-nowrap px-2 py-3 text-center text-base font-bold text-emerald-700">
                          {item.trackStock ? item.availableStock : "—"}
                        </td>
                        <td className="whitespace-nowrap px-2.5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewTarget(item)}
                              className="inline-flex items-center justify-center rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-700 transition hover:bg-sky-600 hover:text-white cursor-pointer"
                              title="View Full Product Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canEditInventory && (
                              <button
                                type="button"
                                disabled={!item.trackStock}
                                onClick={() => setAdjustTarget(item)}
                                className="inline-flex items-center justify-center rounded-lg border border-blue-200 bg-blue-50 p-1.5 text-[#00234a] transition hover:bg-[#00234a] hover:text-white disabled:opacity-40 cursor-pointer"
                                title="Adjust Stock (In / Out)"
                              >
                                <ArrowDownUp className="h-4 w-4" />
                              </button>
                            )}
                            {canEditInventory && (
                              <button
                                type="button"
                                disabled={!item.trackStock || item.availableStock <= 0}
                                onClick={() => setScrapTarget(item)}
                                className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-40 cursor-pointer"
                                title="Scrap Stock"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setHistoryTarget(item)}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-200 cursor-pointer"
                              title="Stock Ledger History"
                            >
                              <History className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {activeTab === "logs" && (
              <table className="w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="w-14 px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Sr. No.
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Date &amp; Time
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Item Code
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide">
                      Product Name
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Action
                    </th>
                    <th className="px-3 py-3.5 text-center text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Qty
                    </th>
                    <th className="px-3 py-3.5 text-center text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Prev &rarr; New
                    </th>
                    <th className="w-20 px-3 py-3.5 text-right text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      View
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[15px] text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                        Loading stock logs...
                      </td>
                    </tr>
                  ) : pagedTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[15px] text-slate-500">
                        No stock movements recorded yet.
                      </td>
                    </tr>
                  ) : (
                    pagedTransactions.map((log, idx) => {
                      const vis = getTransactionVisuals(log);
                      return (
                        <tr key={log.transactionId} className="hover:bg-slate-50/80">
                          <td className="whitespace-nowrap px-3 py-3.5 text-sm font-medium text-slate-600">
                            {startIdx + idx + 1}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-sm text-slate-600">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-sm font-bold text-[#00234a]">
                            {log.itemCode}
                          </td>
                          <td className="px-3 py-3.5 text-[15px] font-bold text-slate-900">
                            {log.productName}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5">
                            <span
                              className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${vis.badgeClass}`}
                            >
                              {log.transactionType}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap px-3 py-3.5 text-center text-base font-bold ${vis.qtyClass}`}
                          >
                            {vis.signedQty}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-center text-sm font-semibold text-slate-700">
                            {log.transactionType === "Stock Reserved" ? (
                              <div className="inline-flex flex-col items-center leading-tight">
                                <span className="text-xs font-medium text-slate-500">
                                  Physical: {log.newStock}
                                </span>
                                <span className="text-xs font-bold text-amber-700">
                                  Avail -{Math.abs(log.quantity)} (Reserved)
                                </span>
                              </div>
                            ) : log.transactionType === "Reservation Released" ? (
                              <div className="inline-flex flex-col items-center leading-tight">
                                <span className="text-xs font-medium text-slate-500">
                                  Physical: {log.newStock}
                                </span>
                                <span className="text-xs font-bold text-emerald-700">
                                  Avail +{Math.abs(log.quantity)} (Released)
                                </span>
                              </div>
                            ) : (
                              <>
                                {log.previousStock} &rarr;{" "}
                                <span className="font-bold text-[#00234a]">
                                  {log.newStock}
                                </span>
                              </>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-right">
                            <button
                              type="button"
                              onClick={() => setViewLogTarget(log)}
                              className="inline-flex items-center justify-center rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-700 transition hover:bg-sky-600 hover:text-white cursor-pointer"
                              title="View Full Log Details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {activeTab === "scrap" && (
              <table className="w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="w-14 px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Sr. No.
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Scrap Date
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Item Code
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide">
                      Product Name
                    </th>
                    <th className="px-3 py-3.5 text-center text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Qty
                    </th>
                    <th className="px-3 py-3.5 text-center text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Prev &rarr; New
                    </th>
                    <th className="px-3 py-3.5 text-left text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      Scrapped By
                    </th>
                    <th className="w-20 px-3 py-3.5 text-right text-[13px] font-bold uppercase tracking-wide whitespace-nowrap">
                      View
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[15px] text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                        Loading scrap history...
                      </td>
                    </tr>
                  ) : pagedScraps.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-[15px] text-slate-500">
                        No scrapped stock records found.
                      </td>
                    </tr>
                  ) : (
                    pagedScraps.map((s, idx) => (
                      <tr key={s.scrapId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm font-medium text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm text-slate-600">
                          {formatDateTime(s.scrappedAt)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm font-bold text-[#00234a]">
                          {s.itemCode}
                        </td>
                        <td className="px-3 py-3.5 text-[15px] font-bold text-slate-900">
                          {s.productName}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-center text-base font-bold text-rose-600">
                          -{s.quantity}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-center text-sm font-semibold text-slate-700">
                          {s.previousStock} &rarr; <span className="text-[#00234a] font-bold">{s.newStock}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-sm text-slate-700">
                          {s.scrappedByName || "System"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setViewScrapTarget(s)}
                            className="inline-flex items-center justify-center rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-700 transition hover:bg-sky-600 hover:text-white cursor-pointer"
                            title="View Full Scrap Details"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {activeTab === "returns" && (
            <InventoryReturnsTab
              returns={returnsList}
              products={summaryItems}
              canEdit={canEditInventory}
              onRefresh={fetchAllInventoryData}
            />
          )}

          {activeTab === "samples" && (
            <InventorySamplesTab
              samples={samplesList}
              products={summaryItems}
              canEdit={canEditInventory}
              onRefresh={fetchAllInventoryData}
            />
          )}

          {activeTab === "audit" && (
            <StockAuditTab
              audits={auditsList}
              products={summaryItems}
              canEdit={canEditInventory}
              onRefresh={fetchAllInventoryData}
            />
          )}

          {activeTab === "valuation" && (
            <ValuationAndAgeingTab
              valuation={valuationList}
              ageing={ageingList}
              sectorSummary={dashboard?.sectorSummary ?? []}
              categorySummary={dashboard?.categorySummary ?? []}
              canViewPurchasePrice={canViewPurchasePrice}
            />
          )}

          {(activeTab === "summary" || activeTab === "logs" || activeTab === "scrap") && (
            <Pagination
              totalItems={activeTotalCount}
              rowsPerPage={itemsPerPage}
              setRowsPerPage={setItemsPerPage}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
            />
          )}
        </div>
        )}
      </div>

      <BulkStockImportModal
        isOpen={bulkImportOpen}
        onClose={() => setBulkImportOpen(false)}
        onSuccess={handleStockUpdated}
        itemCodes={filteredSummary.map((item) => item.itemCode).filter(Boolean)}
      />

      <StockAdjustmentModal
        isOpen={Boolean(adjustTarget)}
        item={adjustTarget}
        onClose={() => setAdjustTarget(null)}
        onSuccess={handleStockUpdated}
      />

      <ScrapStockModal
        isOpen={Boolean(scrapTarget)}
        item={scrapTarget}
        onClose={() => setScrapTarget(null)}
        onSuccess={handleStockUpdated}
      />

      {historyTarget && (
        <ProductStockHistoryModal
          isOpen={Boolean(historyTarget)}
          productId={historyTarget.productId}
          productName={historyTarget.productName}
          itemCode={historyTarget.itemCode}
          currentStock={historyTarget.currentStock}
          onClose={() => setHistoryTarget(null)}
        />
      )}

      <ProductDetailsModal
        isOpen={Boolean(viewTarget)}
        productId={viewTarget?.productId ?? null}
        summaryItem={viewTarget}
        canViewPurchasePrice={canViewPurchasePrice}
        onClose={() => setViewTarget(null)}
        onOpenAdjust={
          canEditInventory && viewTarget?.trackStock
            ? () => setAdjustTarget(viewTarget)
            : undefined
        }
        onOpenHistory={
          viewTarget ? () => setHistoryTarget(viewTarget) : undefined
        }
      />

      {viewLogTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
              <h3 className="text-lg font-bold text-white">Stock Movement Details</h3>
              <button
                type="button"
                onClick={() => setViewLogTarget(null)}
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Item Code</span>
                  <span className="mt-0.5 block text-sm font-bold text-[#00234a]">{viewLogTarget.itemCode}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Action</span>
                  <span className={`mt-1 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getTransactionVisuals(viewLogTarget).badgeClass}`}>
                    {viewLogTarget.transactionType}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-500">Product Name</span>
                  <span className="mt-0.5 block text-[15px] font-bold text-slate-900">{viewLogTarget.productName}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Reference No</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">{viewLogTarget.referenceNo || "Manual"}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Reference Type</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">{viewLogTarget.referenceType || "—"}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Movement Qty</span>
                  <span className={`mt-0.5 block text-base font-bold ${getTransactionVisuals(viewLogTarget).qtyClass}`}>
                    {getTransactionVisuals(viewLogTarget).signedQty}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Stock Change</span>
                  {viewLogTarget.transactionType === "Stock Reserved" ? (
                    <div className="mt-0.5 space-y-0.5">
                      <span className="block text-xs font-medium text-slate-500">
                        Physical: {viewLogTarget.newStock} (unchanged)
                      </span>
                      <span className="block text-sm font-bold text-amber-700">
                        Avail -{Math.abs(viewLogTarget.quantity)} (Reserved)
                      </span>
                    </div>
                  ) : viewLogTarget.transactionType === "Reservation Released" ? (
                    <div className="mt-0.5 space-y-0.5">
                      <span className="block text-xs font-medium text-slate-500">
                        Physical: {viewLogTarget.newStock} (unchanged)
                      </span>
                      <span className="block text-sm font-bold text-emerald-700">
                        Avail +{Math.abs(viewLogTarget.quantity)} (Released)
                      </span>
                    </div>
                  ) : (
                    <span className="mt-0.5 block text-sm font-bold text-slate-800">
                      {viewLogTarget.previousStock} &rarr; {viewLogTarget.newStock}
                    </span>
                  )}
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Updated By</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">{viewLogTarget.createdByName || "System"}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Date &amp; Time</span>
                  <span className="mt-0.5 block text-sm text-slate-700">{formatDateTime(viewLogTarget.createdAt)}</span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-500">Remarks</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-700">{viewLogTarget.remarks || "—"}</span>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewLogTarget(null)}
                  className="rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewScrapTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
              <h3 className="text-lg font-bold text-white">Scrap Record Details</h3>
              <button
                type="button"
                onClick={() => setViewScrapTarget(null)}
                className="rounded-lg p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Item Code</span>
                  <span className="mt-0.5 block text-sm font-bold text-[#00234a]">{viewScrapTarget.itemCode}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Scrap Date</span>
                  <span className="mt-0.5 block text-sm text-slate-700">{formatDateTime(viewScrapTarget.scrappedAt)}</span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-500">Product Name</span>
                  <span className="mt-0.5 block text-[15px] font-bold text-slate-900">{viewScrapTarget.productName}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Scrapped Qty</span>
                  <span className="mt-0.5 block text-base font-bold text-rose-600">-{viewScrapTarget.quantity}</span>
                </div>
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">Stock Change</span>
                  <span className="mt-0.5 block text-sm font-bold text-slate-800">
                    {viewScrapTarget.previousStock} &rarr; {viewScrapTarget.newStock}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-500">Scrapped By</span>
                  <span className="mt-0.5 block text-sm font-medium text-slate-800">{viewScrapTarget.scrappedByName || "System"}</span>
                </div>
                <div className="col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-500">Reason</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-700">{viewScrapTarget.reason}</span>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setViewScrapTarget(null)}
                  className="rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white hover:bg-[#FF7900] cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryMaster;
