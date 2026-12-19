import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertTriangle,
  ArrowDownUp,
  CheckCircle2,
  FileSpreadsheet,
  History,
  Loader2,
  Package,
  PackageX,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  getInventoryScrapHistory,
  getInventorySummary,
  getInventoryTransactions,
  type InventoryScrapItem,
  type InventorySummaryItem,
  type InventoryTransactionItem,
} from "../services/inventoryService";
import { formatINR } from "../utils/quotationCalculations";
import { exportToExcel, type ExcelExportData } from "../../../Utils/exportToExcel";
import { StockAdjustmentModal } from "../components/StockAdjustmentModal";
import { ScrapStockModal } from "../components/ScrapStockModal";
import { ProductStockHistoryModal } from "../components/ProductStockHistoryModal";

type InventoryTab = "summary" | "logs" | "scrap";
type StockStatusFilter =
  | "All"
  | "In Stock"
  | "Low Stock"
  | "Out of Stock"
  | "Not Tracked";

const formatDateTime = (iso: string): string => {
  if (!iso) return "—";
  const normalized =
    iso.includes("T") && !/(Z|[+-]\d{2}:?\d{2})$/i.test(iso)
      ? `${iso}Z`
      : iso;
  const d = new Date(normalized);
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

const getStatusBadgeClasses = (status: string): string => {
  if (status === "In Stock") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (status === "Low Stock") {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (status === "Out of Stock") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-slate-100 text-slate-600 border-slate-200";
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
  const [activeTab, setActiveTab] = useState<InventoryTab>("summary");
  const [summaryItems, setSummaryItems] = useState<InventorySummaryItem[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransactionItem[]>([]);
  const [scrapHistory, setScrapHistory] = useState<InventoryScrapItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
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

  const fetchAllInventoryData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [sumRes, txRes, scrapRes] = await Promise.allSettled([
        getInventorySummary(),
        getInventoryTransactions(),
        getInventoryScrapHistory(),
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
      total: summaryItems.length,
      inStock: tracked.filter((x) => x.stockStatus === "In Stock").length,
      lowStock: tracked.filter((x) => x.stockStatus === "Low Stock").length,
      outOfStock: tracked.filter((x) => x.stockStatus === "Out of Stock").length,
    };
  }, [summaryItems]);

  const filteredSummary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return summaryItems.filter((item) => {
      const matchStatus =
        statusFilter === "All" || item.stockStatus === statusFilter;
      const matchSearch =
        !q ||
        (item.itemCode || "").toLowerCase().includes(q) ||
        (item.productName || "").toLowerCase().includes(q) ||
        (item.brand || "").toLowerCase().includes(q) ||
        (item.stockStatus || "").toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [summaryItems, statusFilter, searchQuery]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter(
      (t) =>
        !q ||
        (t.itemCode || "").toLowerCase().includes(q) ||
        (t.productName || "").toLowerCase().includes(q) ||
        (t.transactionType || "").toLowerCase().includes(q) ||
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
        (s.itemCode || "").toLowerCase().includes(q) ||
        (s.productName || "").toLowerCase().includes(q) ||
        (s.reason || "").toLowerCase().includes(q) ||
        (s.scrappedByName || "system").toLowerCase().includes(q),
    );
  }, [scrapHistory, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, statusFilter, itemsPerPage]);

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

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "...")[] = [1];
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    if (start > 2) pages.push("...");
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages - 1) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [safePage, totalPages]);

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
      const rows: ExcelExportData[] = filteredSummary.map((item, idx) => ({
        "Sr. No": idx + 1,
        "Item Code": item.itemCode,
        "Product Name": item.productName,
        Brand: item.brand || "—",
        "Purchase Rate": item.purchaseRate ?? 0,
        "Standard Rate": item.standardRate,
        "Current Stock": item.trackStock ? item.currentStock : "—",
        "Min Stock Alert": item.minStock ?? "—",
        "Track Stock": item.trackStock ? "Yes" : "No",
        Status: item.stockStatus,
      }));
      exportToExcel(rows, `Inventory_Summary_${dateStamp}`, "InventorySummary");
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

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="border-b-2 border-[#FF7900] pb-1.5 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
                Inventory Management
              </h2>
            </div>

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
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setActiveTab("summary");
                setStatusFilter("All");
              }}
              className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "All"
                  ? "border-[#FF7900] bg-orange-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#00234a]">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total Products
                </span>
                <span className="text-2xl font-bold text-[#00234a]">
                  {stats.total}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("summary");
                setStatusFilter("In Stock");
              }}
              className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "In Stock"
                  ? "border-emerald-500 bg-emerald-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  In Stock
                </span>
                <span className="text-2xl font-bold text-emerald-600">
                  {stats.inStock}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("summary");
                setStatusFilter("Low Stock");
              }}
              className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "Low Stock"
                  ? "border-amber-500 bg-amber-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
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
              className={`flex items-center gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                activeTab === "summary" && statusFilter === "Out of Stock"
                  ? "border-rose-500 bg-rose-50/40 shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <PackageX className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Out of Stock
                </span>
                <span className="text-2xl font-bold text-rose-600">
                  {stats.outOfStock}
                </span>
              </div>
            </button>
          </div>

          {/* Search, View Tabs & Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by code, product, user, remarks..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex rounded-xl border border-slate-200 bg-white p-1">
                {(
                  [
                    { id: "summary", label: "Summary" },
                    { id: "logs", label: "In/Out Logs" },
                    { id: "scrap", label: "Scrap History" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                      activeTab === tab.id
                        ? "bg-[#FF7900] text-white shadow-2xs"
                        : "text-slate-600 hover:text-[#00234a]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === "summary" && (
                <select
                  value={statusFilter}
                  onChange={(e) =>
                    setStatusFilter(e.target.value as StockStatusFilter)
                  }
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
                >
                  <option value="All">All Stock Status</option>
                  <option value="In Stock">In Stock</option>
                  <option value="Low Stock">Low Stock</option>
                  <option value="Out of Stock">Out of Stock</option>
                  <option value="Not Tracked">Not Tracked</option>
                </select>
              )}

              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
          </div>

          {/* Tables */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            {activeTab === "summary" && (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Sr. No
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Code
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Product Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Brand
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                      Rate (₹)
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Stock
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Min Alert
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                        Loading inventory summary...
                      </td>
                    </tr>
                  ) : pagedSummary.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        No products match the selected filter.
                      </td>
                    </tr>
                  ) : (
                    pagedSummary.map((item, idx) => (
                      <tr key={item.productId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#00234a]">
                          {item.itemCode}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800">
                          {item.productName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {item.brand || "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-slate-800">
                          {formatINR(item.standardRate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-base font-bold text-[#00234a]">
                          {item.trackStock ? item.currentStock : "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-slate-600">
                          {item.minStock != null ? item.minStock : "—"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(item.stockStatus)}`}
                          >
                            {item.stockStatus}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={!item.trackStock}
                              onClick={() => setAdjustTarget(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-[#00234a] transition hover:bg-[#00234a] hover:text-white disabled:opacity-40 cursor-pointer"
                              title="Stock In / Out Adjustment"
                            >
                              <ArrowDownUp className="h-3.5 w-3.5" />
                              <span>Adjust</span>
                            </button>
                            <button
                              type="button"
                              disabled={!item.trackStock || item.currentStock <= 0}
                              onClick={() => setScrapTarget(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white disabled:opacity-40 cursor-pointer"
                              title="Scrap Stock"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Scrap</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryTarget(item)}
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition hover:bg-slate-200 cursor-pointer"
                              title="Stock Ledger History"
                            >
                              <History className="h-3.5 w-3.5" />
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
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Sr. No
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Date &amp; Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Item Code
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Product Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Reference
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Action
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Qty
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Prev
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Current
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Updated By
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Remarks
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                        Loading stock logs...
                      </td>
                    </tr>
                  ) : pagedTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-500">
                        No stock movements recorded yet.
                      </td>
                    </tr>
                  ) : (
                    pagedTransactions.map((log, idx) => {
                      const vis = getTransactionVisuals(log);
                      return (
                        <tr key={log.transactionId} className="hover:bg-slate-50/80">
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {startIdx + idx + 1}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#00234a]">
                            {log.itemCode}
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-800">
                            {log.productName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                            {log.referenceNo || "Manual"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${vis.badgeClass}`}
                            >
                              {log.transactionType}
                            </span>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-center font-bold ${vis.qtyClass}`}
                          >
                            {vis.signedQty}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-center text-slate-500">
                            {log.previousStock}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-center font-bold text-slate-800">
                            {log.newStock}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                            {log.createdByName || "System"}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {log.remarks || "—"}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}

            {activeTab === "scrap" && (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Sr. No
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Scrap Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Item Code
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Product Name
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Qty
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Prev
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                      Current
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Scrapped By
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Reason
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                        Loading scrap history...
                      </td>
                    </tr>
                  ) : pagedScraps.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-500">
                        No scrapped stock records found.
                      </td>
                    </tr>
                  ) : (
                    pagedScraps.map((s, idx) => (
                      <tr key={s.scrapId} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDateTime(s.scrappedAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#00234a]">
                          {s.itemCode}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800">
                          {s.productName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center font-bold text-rose-600">
                          -{s.quantity}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center text-slate-500">
                          {s.previousStock}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-center font-semibold text-slate-800">
                          {s.newStock}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {s.scrappedByName || "System"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{s.reason}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 text-sm text-slate-600 sm:flex-row">
            <span>
              Showing {activeTotalCount === 0 ? 0 : startIdx + 1} to{" "}
              {Math.min(startIdx + itemsPerPage, activeTotalCount)} of{" "}
              {activeTotalCount} entries (Page {safePage} of {totalPages})
            </span>
            <div className="inline-flex flex-wrap items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Prev
              </button>
              {pageNumbers.map((pg, idx) =>
                pg === "..." ? (
                  <span key={`ellipsis-${idx}`} className="px-1.5 text-slate-400">
                    ...
                  </span>
                ) : (
                  <button
                    key={pg}
                    type="button"
                    onClick={() => setCurrentPage(pg)}
                    className={`min-w-[30px] rounded-lg border px-2 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      pg === safePage
                        ? "border-[#FF7900] bg-[#FF7900] text-white shadow-2xs"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {pg}
                  </button>
                ),
              )}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>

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
    </div>
  );
};

export default InventoryMaster;
