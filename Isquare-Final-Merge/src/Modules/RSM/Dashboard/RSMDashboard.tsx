import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  FileText,
  ClipboardList,
  CheckCircle2,
  Calendar,
  ChevronDown,
  ArrowRight,
  TrendingUp,
  Clock,

  CalendarCheck,
  AlertCircle,
  X,
  Filter,
  RotateCcw,
  Building2,
  UserCheck,
  Tag,
  Package,
  Boxes,
  Lock,
  Truck,
  AlertTriangle,
  IndianRupee,
  Layers,
  ArrowDownUp,
} from "lucide-react";

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler,
  type ChartOptions,
} from "chart.js";
import { Line, Doughnut } from "react-chartjs-2";

import LogoLoader from "../../../Components/Common/LogoLoader";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import { getAllCustomers, type Customer } from "../Pages/Customer/Services/CustomerService";
import {
  getDirectors,
  getEmployees,
} from "../Pages/Customer/Services/CustomerMasterDataService";
import { getEnquiries } from "../Pages/Enquiry/Services/EnquiryService";
import {
  getEnquiryStatuses,
  getBdeUsers,
} from "../Pages/Enquiry/Services/EnquiryMasterDataService";
import type { EnquiryDto, MasterItem } from "../Pages/Enquiry/Types/EnquiryTypes";
import { quotationService, salesOrderService } from "../../Quotation/services/quotationService";
import { getActiveQuotationStatuses, type QuotationStatusItem } from "../../Quotation/services/quotationStatusService";
import type { Quotation, SalesOrder } from "../../Quotation/models/quotationModels";
import {
  getInventoryDashboard,
  getInventorySummary,
  getInventoryTransactions,
  type InventoryDashboardData,
  type InventorySummaryItem,
  type InventoryTransactionItem,
} from "../../Quotation/services/inventoryService";
import { getAllTasks, isTaskCompletedStatus } from "../Pages/SalesActivities/Services/TaskService";
import type { TaskItem } from "../Pages/SalesActivities/Types/TaskTypes";

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
  Filler
);

// Date range filter options
type DateRangeOption =
  | "all"
  | "today"
  | "week"
  | "month"
  | "year"
  | "2d"
  | "7d"
  | "15d"
  | "30d"
  | "2m"
  | "3m"
  | "6m"
  | "12m"
  | "custom";

interface DateRangeItem {
  id: DateRangeOption;
  label: string;
}

const DATE_RANGE_OPTIONS: DateRangeItem[] = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Daily (Today)" },
  { id: "week", label: "Weekly (This Week)" },
  { id: "month", label: "Monthly (This Month)" },
  { id: "year", label: "Yearly (This Year)" },
  { id: "2d", label: "Last 2 Days" },
  { id: "7d", label: "Last 7 Days" },
  { id: "15d", label: "Last 15 Days" },
  { id: "30d", label: "Last 30 Days" },
  { id: "2m", label: "Last 2 Months" },
  { id: "3m", label: "Last 3 Months" },
  { id: "6m", label: "Last 6 Months" },
  { id: "12m", label: "Last 12 Months" },
  { id: "custom", label: "Custom Date Range" },
];

// Helper to safely parse dates across DD/MM/YYYY, DD-MM-YYYY, and ISO formats
export const parseRecordDate = (dateStr?: string | null): Date | null => {
  if (!dateStr) return null;
  const str = String(dateStr).trim();
  if (!str) return null;

  // DD/MM/YYYY or DD-MM-YYYY (e.g. 30/10/2026, 3/11/2026, 29-10-2026)
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
  if (dmyMatch) {
    const day = parseInt(dmyMatch[1], 10);
    const month = parseInt(dmyMatch[2], 10) - 1; // 0-indexed month
    const year = parseInt(dmyMatch[3], 10);
    const hours = dmyMatch[4] ? parseInt(dmyMatch[4], 10) : 0;
    const minutes = dmyMatch[5] ? parseInt(dmyMatch[5], 10) : 0;
    const seconds = dmyMatch[6] ? parseInt(dmyMatch[6], 10) : 0;
    const d = new Date(year, month, day, hours, minutes, seconds);
    if (!isNaN(d.getTime())) return d;
  }

  // Standard ISO or YYYY-MM-DD
  const d = new Date(str);
  if (!isNaN(d.getTime())) return d;

  return null;
};

// Helper to format currency in INR
const formatCurrency = (val: number): string => {
  if (!val || isNaN(val)) return "₹ 0";
  if (val >= 10000000) return `₹ ${(val / 10000000).toFixed(2)} Cr`;
  if (val >= 100000) return `₹ ${(val / 100000).toFixed(2)} L`;
  if (val >= 1000) return `₹ ${(val / 1000).toFixed(1)} K`;
  return `₹ ${val.toLocaleString("en-IN")}`;
};

// Helper to format display date (e.g. "02 Nov 2026")
const formatDisplayDate = (dateStr?: string | null): string => {
  if (!dateStr) return "-";
  const d = parseRecordDate(dateStr);
  if (!d) return String(dateStr);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

// Check if a date string falls within selected date range & optional custom from/to dates
const isWithinRange = (
  dateStr?: string | null,
  range: DateRangeOption = "all",
  fromDate?: string,
  toDate?: string
): boolean => {
  const hasFrom = Boolean(fromDate);
  const hasTo = Boolean(toDate);
  if (range === "all" && !hasFrom && !hasTo) return true;
  if (!dateStr) return false;
  const d = parseRecordDate(dateStr);
  if (!d) return false;

  if (hasFrom) {
    const f = new Date(`${fromDate}T00:00:00`);
    if (d < f) return false;
  }
  if (hasTo) {
    const t = new Date(`${toDate}T23:59:59.999`);
    if (d > t) return false;
  }
  if (range === "all" || range === "custom") return true;

  const now = new Date();
  if (range === "today") {
    return (
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  }

  if (range === "week") {
    const startOfWeek = new Date(now);
    const day = startOfWeek.getDay();
    const diff = startOfWeek.getDate() - day + (day === 0 ? -6 : 1);
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);
    return d >= startOfWeek;
  }

  if (range === "month") {
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  }

  if (range === "year") {
    return d.getFullYear() === now.getFullYear();
  }

  if (range.endsWith("d")) {
    const days = Number(range.slice(0, -1));
    if (Number.isFinite(days) && days > 0) {
      const cutoff = new Date();
      cutoff.setHours(0, 0, 0, 0);
      cutoff.setDate(cutoff.getDate() - days);
      return d >= cutoff;
    }
  }

  if (range.endsWith("m")) {
    const months = Number(range.slice(0, -1));
    if (Number.isFinite(months) && months > 0) {
      const cutoff = new Date();
      cutoff.setHours(0, 0, 0, 0);
      cutoff.setMonth(cutoff.getMonth() - months);
      return d >= cutoff;
    }
  }

  return true;
};

const RSMDashboard: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, token } = useAuth();
  const { hasPermission } = usePermissions();
  const canViewPurchasePrice = hasPermission("InventoryPurchasePrice", "CanView");

  // Primary loading state
  const [loading, setLoading] = useState<boolean>(true);

  // 100% Live Database Data States
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryDto[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [enquiryStatusMasters, setEnquiryStatusMasters] = useState<MasterItem[]>([]);
  const [quotationStatusMasters, setQuotationStatusMasters] = useState<QuotationStatusItem[]>([]);
  const [directorMasters, setDirectorMasters] = useState<any[]>([]);
  const [bdeUserMasters, setBdeUserMasters] = useState<MasterItem[]>([]);
  const [employeeMasters, setEmployeeMasters] = useState<any[]>([]);
  const [inventoryDashboard, setInventoryDashboard] = useState<InventoryDashboardData | null>(null);
  const [inventorySummary, setInventorySummary] = useState<InventorySummaryItem[]>([]);
  const [inventoryTransactions, setInventoryTransactions] = useState<InventoryTransactionItem[]>([]);
  const [inventoryFeedTab, setInventoryFeedTab] = useState<"alerts" | "logs">("alerts");

  // Filter States
  const [selectedRange, setSelectedRange] = useState<DateRangeOption>("all");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [selectedDirector, setSelectedDirector] = useState<string>("");
  const [selectedSalesUser, setSelectedSalesUser] = useState<string>("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [selectedEnquiryStatus, setSelectedEnquiryStatus] = useState<string>("");
  const [selectedQuotationStatus, setSelectedQuotationStatus] = useState<string>("");
  const [isFiltersExpanded, setIsFiltersExpanded] = useState<boolean>(false);
  const [isRangeDropdownOpen, setIsRangeDropdownOpen] = useState<boolean>(false);
  const [completedTaskIds, setCompletedTaskIds] = useState<Set<number>>(new Set());

  // Refresh & Toast Notification States (Design 3: Progress Animation + Success Toast Notification)
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [toastNotification, setToastNotification] = useState<{
    show: boolean;
    type: "success" | "error";
    message: string;
  }>({ show: false, type: "success", message: "" });
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper to show professional toast notification
  const showToast = useCallback((type: "success" | "error", message: string) => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToastNotification({ show: true, type, message });
    toastTimeoutRef.current = setTimeout(() => {
      setToastNotification((prev) => ({ ...prev, show: false }));
    }, 3000);
  }, []);

  // Control Navbar refresh button loading animation and circular progress effect
  const setNavbarRefreshState = (refreshing: boolean) => {
    const btn = document.querySelector('button[title="Refresh"]') as HTMLButtonElement | null;
    if (!btn) return;
    const svg = btn.querySelector("svg");

    if (refreshing) {
      btn.setAttribute("disabled", "true");
      btn.style.pointerEvents = "none";
      btn.style.cursor = "not-allowed";
      btn.classList.add("text-blue-600", "bg-blue-50/70", "rounded-full", "ring-2", "ring-blue-400/50");
      btn.classList.remove("text-gray-500", "cursor-pointer");
      if (svg) {
        svg.classList.add("animate-spin");
      }
    } else {
      btn.removeAttribute("disabled");
      btn.style.pointerEvents = "auto";
      btn.style.cursor = "pointer";
      btn.classList.remove("text-blue-600", "bg-blue-50/70", "rounded-full", "ring-2", "ring-blue-400/50");
      btn.classList.add("text-gray-500", "cursor-pointer");
      if (svg) {
        svg.classList.remove("animate-spin");
      }
    }
  };

  // Manual refresh handler with animation, error handling, and toast notification
  const handleManualRefresh = useCallback(async () => {
    if (isRefreshing) return; // Prevent duplicate requests
    setIsRefreshing(true);
    setNavbarRefreshState(true);

    try {
      // Execute existing API endpoints while ensuring a smooth animation duration
      const [results] = await Promise.all([
        Promise.allSettled([
          getAllCustomers(),
          getEnquiries(),
          quotationService.getAll(),
          salesOrderService.getAll(),
          getAllTasks(),
          getEnquiryStatuses(),
          getDirectors(),
          getBdeUsers(),
          getEmployees(),
          getActiveQuotationStatuses(),
          getInventoryDashboard(),
          getInventorySummary(),
          getInventoryTransactions(),
        ]),
        new Promise((resolve) => setTimeout(resolve, 500)), // Smooth rotation feel
      ]);

      const [
        custRes,
        enqRes,
        quoteRes,
        orderRes,
        taskRes,
        enqStatusRes,
        dirRes,
        bdeRes,
        empRes,
        qStatusRes,
        invDashRes,
        invSumRes,
        invTxRes,
      ] = results;

      // Fail condition: if core entities completely failed
      const allPrimaryFailed = [custRes, enqRes, quoteRes, orderRes, taskRes].every(
        (r) => r.status === "rejected"
      );
      if (allPrimaryFailed) {
        throw new Error("Failed to fetch dashboard data from backend APIs");
      }

      if (custRes.status === "fulfilled" && Array.isArray(custRes.value)) {
        setCustomers(custRes.value);
      }
      if (enqRes.status === "fulfilled" && Array.isArray(enqRes.value)) {
        setEnquiries(enqRes.value);
      }
      if (quoteRes.status === "fulfilled" && Array.isArray(quoteRes.value)) {
        setQuotations(quoteRes.value);
      }
      if (orderRes.status === "fulfilled" && Array.isArray(orderRes.value)) {
        setSalesOrders(orderRes.value);
      }
      if (taskRes.status === "fulfilled" && Array.isArray(taskRes.value)) {
        setTasks(taskRes.value);
      }
      if (enqStatusRes.status === "fulfilled" && Array.isArray(enqStatusRes.value)) {
        setEnquiryStatusMasters(enqStatusRes.value);
      }
      if (dirRes.status === "fulfilled" && Array.isArray(dirRes.value)) {
        setDirectorMasters(dirRes.value);
      }
      if (bdeRes.status === "fulfilled" && Array.isArray(bdeRes.value)) {
        setBdeUserMasters(bdeRes.value);
      }
      if (empRes.status === "fulfilled" && Array.isArray(empRes.value)) {
        setEmployeeMasters(empRes.value);
      }
      if (qStatusRes.status === "fulfilled" && Array.isArray(qStatusRes.value)) {
        setQuotationStatusMasters(qStatusRes.value);
      }
      if (invDashRes.status === "fulfilled" && invDashRes.value) {
        setInventoryDashboard(invDashRes.value);
      }
      if (invSumRes.status === "fulfilled" && Array.isArray(invSumRes.value)) {
        setInventorySummary(invSumRes.value);
      }
      if (invTxRes.status === "fulfilled" && Array.isArray(invTxRes.value)) {
        setInventoryTransactions(invTxRes.value);
      }

      // Success Toast (Design 3)
      showToast("success", "Dashboard refreshed successfully");
    } catch (err: any) {
      console.error("CRM Dashboard refresh error:", err);
      // Error Toast
      showToast("error", "Failed to refresh dashboard. Please try again.");
    } finally {
      setIsRefreshing(false);
      setNavbarRefreshState(false);
    }
  }, [isRefreshing, showToast]);

  // Listen to the top navigation bar refresh event
  useEffect(() => {
    const handleAppRefresh = () => {
      handleManualRefresh();
    };
    window.addEventListener("app-refresh", handleAppRefresh);
    return () => {
      window.removeEventListener("app-refresh", handleAppRefresh);
      setNavbarRefreshState(false);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, [handleManualRefresh]);

  // Fetch Dashboard Data directly from existing APIs
  const fetchDashboardData = useCallback(async () => {
    const currentToken = token || sessionStorage.getItem("token") || localStorage.getItem("token");
    if (!currentToken && !isAuthenticated) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const [
        custRes,
        enqRes,
        quoteRes,
        orderRes,
        taskRes,
        enqStatusRes,
        dirRes,
        bdeRes,
        empRes,
        qStatusRes,
        invDashRes,
        invSumRes,
        invTxRes,
      ] = await Promise.allSettled([
        getAllCustomers(),
        getEnquiries(),
        quotationService.getAll(),
        salesOrderService.getAll(),
        getAllTasks(),
        getEnquiryStatuses(),
        getDirectors(),
        getBdeUsers(),
        getEmployees(),
        getActiveQuotationStatuses(),
        getInventoryDashboard(),
        getInventorySummary(),
        getInventoryTransactions(),
      ]);

      if (invDashRes.status === "fulfilled" && invDashRes.value) {
        setInventoryDashboard(invDashRes.value);
      }
      if (invSumRes.status === "fulfilled" && Array.isArray(invSumRes.value)) {
        setInventorySummary(invSumRes.value);
      }
      if (invTxRes.status === "fulfilled" && Array.isArray(invTxRes.value)) {
        setInventoryTransactions(invTxRes.value);
      }

      if (custRes.status === "fulfilled" && Array.isArray(custRes.value)) {
        setCustomers(custRes.value);
      }
      if (enqRes.status === "fulfilled" && Array.isArray(enqRes.value)) {
        setEnquiries(enqRes.value);
      }
      if (quoteRes.status === "fulfilled" && Array.isArray(quoteRes.value)) {
        setQuotations(quoteRes.value);
      }
      if (orderRes.status === "fulfilled" && Array.isArray(orderRes.value)) {
        setSalesOrders(orderRes.value);
      }
      if (taskRes.status === "fulfilled" && Array.isArray(taskRes.value)) {
        setTasks(taskRes.value);
      }
      if (enqStatusRes.status === "fulfilled" && Array.isArray(enqStatusRes.value)) {
        setEnquiryStatusMasters(enqStatusRes.value);
      }
      if (dirRes.status === "fulfilled" && Array.isArray(dirRes.value)) {
        setDirectorMasters(dirRes.value);
      }
      if (bdeRes.status === "fulfilled" && Array.isArray(bdeRes.value)) {
        setBdeUserMasters(bdeRes.value);
      }
      if (empRes.status === "fulfilled" && Array.isArray(empRes.value)) {
        setEmployeeMasters(empRes.value);
      }
      if (qStatusRes.status === "fulfilled" && Array.isArray(qStatusRes.value)) {
        setQuotationStatusMasters(qStatusRes.value);
      }
      if (invDashRes.status === "fulfilled" && invDashRes.value) {
        setInventoryDashboard(invDashRes.value);
      }
      if (invSumRes.status === "fulfilled" && Array.isArray(invSumRes.value)) {
        setInventorySummary(invSumRes.value);
      }
      if (invTxRes.status === "fulfilled" && Array.isArray(invTxRes.value)) {
        setInventoryTransactions(invTxRes.value);
      }
    } catch (err: any) {
      console.error("CRM Dashboard API fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, token]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Close date range dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("#dashboard-date-range-menu")) {
        setIsRangeDropdownOpen(false);
      }
    };
    if (isRangeDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isRangeDropdownOpen]);

  // Build dynamic filter options
  const directorOptions = useMemo(() => {
    const dirMap = new Map<string, { key: string; id?: number; name: string }>();
    const addDir = (id?: number | null, name?: string | null) => {
      const clean = (name || "").trim();
      if (!clean || clean === "-") return;
      const key = clean.toLowerCase();
      if (!dirMap.has(key)) {
        dirMap.set(key, { key, id: id && id > 0 ? id : undefined, name: clean });
      } else if (id && id > 0 && !dirMap.get(key)!.id) {
        dirMap.get(key)!.id = id;
      }
    };
    directorMasters
      .filter((d) => d.isActive !== false)
      .forEach((d) =>
        addDir(
          Number(d.directorId || 0) || undefined,
          d.directorName
        )
      );
    employeeMasters.forEach((emp) => {
      if ((emp.designation || "").toLowerCase().includes("director")) {
        addDir(emp.id, emp.fullName);
      }
    });
    return Array.from(dirMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [directorMasters, employeeMasters]);

  const selectedDirectorObj = useMemo(
    () => directorOptions.find((d) => d.key === selectedDirector) || null,
    [directorOptions, selectedDirector]
  );

  const salesUserOptions = useMemo(() => {
    const suMap = new Map<
      string,
      { key: string; id?: number; name: string; directorKey?: string; directorId?: number }
    >();
    const addSu = (
      id?: number | null,
      name?: string | null,
      directorId?: number | null,
      directorName?: string | null
    ) => {
      const clean = (name || "").trim();
      if (!clean || clean === "-") return;
      const key = clean.toLowerCase();
      const dirClean = (directorName || "").trim();
      const dirKey = dirClean && dirClean !== "-" ? dirClean.toLowerCase() : undefined;
      const existing = suMap.get(key);
      if (!existing) {
        suMap.set(key, {
          key,
          id: id && id > 0 ? id : undefined,
          name: clean,
          directorKey: dirKey,
          directorId: directorId && directorId > 0 ? directorId : undefined,
        });
      } else {
        if (id && id > 0 && !existing.id) existing.id = id;
        if (dirKey && !existing.directorKey) existing.directorKey = dirKey;
        if (directorId && directorId > 0 && !existing.directorId) existing.directorId = directorId;
      }
    };
    employeeMasters.forEach((emp: any) =>
      addSu(emp.id, emp.fullName, emp.reportingTo, emp.reportingToName)
    );
    bdeUserMasters.forEach((b) => addSu(b.id, b.name));
    enquiries.forEach((e) =>
      addSu(e.bdeUserId, e.bdeUserName, e.salesManagerId, e.salesManagerName)
    );
    return Array.from(suMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [employeeMasters, bdeUserMasters, enquiries]);

  const filteredSalesUserOptions = useMemo(() => {
    if (!selectedDirector) return salesUserOptions;
    return salesUserOptions.filter((u) => {
      if (u.directorKey && u.directorKey === selectedDirector) return true;
      if (selectedDirectorObj?.id && u.directorId && u.directorId === selectedDirectorObj.id)
        return true;
      return false;
    });
  }, [salesUserOptions, selectedDirector, selectedDirectorObj]);

  const customerOptions = useMemo(() => {
    const map = new Map<number, string>();
    customers.forEach((c: any) => {
      const cid = Number(c.customerId || c.companyId || 0);
      const cname = (c.companyName || c.customerName || "").trim();
      if (cid > 0 && cname) map.set(cid, cname);
    });
    enquiries.forEach((e) => {
      if (e.customerId > 0 && !map.has(e.customerId) && e.customerName?.trim()) {
        map.set(e.customerId, e.customerName.trim());
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [customers, enquiries]);

  const enquiryStatusOptions = useMemo(() => {
    const map = new Map<string, string>();
    enquiryStatusMasters.forEach((s) => {
      if (s.name?.trim()) map.set(s.name.trim().toLowerCase(), s.name.trim());
    });
    enquiries.forEach((e) => {
      const s = (e.enquiryStatusName || "").trim();
      if (s && !map.has(s.toLowerCase())) map.set(s.toLowerCase(), s);
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [enquiryStatusMasters, enquiries]);

  const quotationStatusOptions = useMemo(() => {
    const set = new Set<string>();
    quotationStatusMasters.forEach((s) => {
      const clean = s.quotationStatusName.trim();
      if (clean) set.add(clean);
    });
    return Array.from(set);
  }, [quotationStatusMasters]);

  const enquiryQuotationStatuses = useMemo(() => {
    const latestMap = new Map<string, Quotation>();
    quotations.forEach((q: any) => {
      if (q.isDeleted) return;
      const qNum = String(q.quotationNumber ?? "").trim().toUpperCase();
      const qId = Number(q.quotationId ?? 0);
      const rev = Number(q.revisionNumber ?? 0);
      const key = qNum || `ID-${qId}`;
      const existing = latestMap.get(key) as any;
      if (
        !existing ||
        rev > Number(existing.revisionNumber ?? 0) ||
        (rev === Number(existing.revisionNumber ?? 0) && qId > Number(existing.quotationId ?? 0))
      ) {
        latestMap.set(key, q);
      }
    });
    const eqMap: Record<number, string[]> = {};
    latestMap.forEach((q: any) => {
      const eid = Number(q.enquiryId ?? 0);
      const st = String(q.status ?? "").trim();
      if (eid > 0 && st) {
        if (!eqMap[eid]) eqMap[eid] = [];
        if (!eqMap[eid].some((x) => x.toLowerCase() === st.toLowerCase())) {
          eqMap[eid].push(st);
        }
      }
    });
    return eqMap;
  }, [quotations]);

  const matchesDirectorAndSalesUser = useCallback(
    (
      salesManagerId?: number | null,
      salesManagerName?: string | null,
      bdeUserId?: number | null,
      bdeUserName?: string | null
    ) => {
      if (selectedDirector) {
        const hasExplicitDirector = Boolean(
          (salesManagerName && salesManagerName.trim() && salesManagerName.trim() !== "-") ||
          (salesManagerId && salesManagerId > 0)
        );
        const dirNameMatch =
          (salesManagerName || "").trim().toLowerCase() === selectedDirector;
        const dirIdMatch =
          Boolean(selectedDirectorObj?.id) && salesManagerId === selectedDirectorObj?.id;
        if (hasExplicitDirector) {
          if (!dirNameMatch && !dirIdMatch) return false;
        } else {
          let suReportsToDir = false;
          const bdeKey = (bdeUserName || "").trim().toLowerCase();
          const suEntry = salesUserOptions.find(
            (u) => (bdeKey && u.key === bdeKey) || (bdeUserId && u.id === bdeUserId)
          );
          if (suEntry) {
            suReportsToDir =
              suEntry.directorKey === selectedDirector ||
              Boolean(selectedDirectorObj?.id && suEntry.directorId === selectedDirectorObj.id);
          }
          if (!suReportsToDir) return false;
        }
      }

      if (selectedSalesUser) {
        const bdeMatch = (bdeUserName || "").trim().toLowerCase() === selectedSalesUser;
        const mgrMatch = (salesManagerName || "").trim().toLowerCase() === selectedSalesUser;
        if (!bdeMatch && !mgrMatch) return false;
      }

      return true;
    },
    [selectedDirector, selectedDirectorObj, selectedSalesUser, salesUserOptions]
  );

  // Filtered lists based on all active dashboard filters
  const filteredEnquiries = useMemo(() => {
    return enquiries.filter((e) => {
      if (!isWithinRange(e.enquiryDate || e.createdDate, selectedRange, fromDate, toDate))
        return false;
      if (selectedCustomerId && String(e.customerId) !== selectedCustomerId) return false;
      if (
        selectedEnquiryStatus &&
        (e.enquiryStatusName || "").trim().toLowerCase() !==
        selectedEnquiryStatus.trim().toLowerCase()
      )
        return false;
      if (selectedQuotationStatus) {
        const linked = enquiryQuotationStatuses[e.enquiryId] || [];
        if (selectedQuotationStatus === "NOT_QUOTED") {
          if (linked.length > 0) return false;
        } else if (
          !linked.some(
            (qs) => qs.trim().toLowerCase() === selectedQuotationStatus.trim().toLowerCase()
          )
        ) {
          return false;
        }
      }
      if (
        !matchesDirectorAndSalesUser(
          e.salesManagerId,
          e.salesManagerName,
          e.bdeUserId,
          e.bdeUserName
        )
      )
        return false;
      return true;
    });
  }, [
    enquiries,
    selectedRange,
    fromDate,
    toDate,
    selectedCustomerId,
    selectedEnquiryStatus,
    selectedQuotationStatus,
    enquiryQuotationStatuses,
    matchesDirectorAndSalesUser,
  ]);

  const enquiryMap = useMemo(() => {
    const m = new Map<number, EnquiryDto>();
    enquiries.forEach((e) => m.set(e.enquiryId, e));
    return m;
  }, [enquiries]);

  const customerMap = useMemo(() => {
    const m = new Map<number, Customer>();
    customers.forEach((c: any) => {
      const cid = Number(c.customerId || c.companyId || 0);
      if (cid > 0) m.set(cid, c);
    });
    return m;
  }, [customers]);

  const filteredQuotations = useMemo(() => {
    if (selectedQuotationStatus === "NOT_QUOTED") return [];
    return quotations.filter((q) => {
      if (!isWithinRange(q.quotationDate, selectedRange, fromDate, toDate)) return false;
      if (selectedCustomerId && String(q.customerId) !== selectedCustomerId) return false;
      if (
        selectedQuotationStatus &&
        (q.status || "").trim().toLowerCase() !== selectedQuotationStatus.trim().toLowerCase()
      )
        return false;

      const linkedEnq = q.enquiryId ? enquiryMap.get(q.enquiryId) : undefined;
      if (selectedEnquiryStatus) {
        if (
          !linkedEnq ||
          (linkedEnq.enquiryStatusName || "").trim().toLowerCase() !==
          selectedEnquiryStatus.trim().toLowerCase()
        ) {
          return false;
        }
      }

      if (selectedDirector || selectedSalesUser) {
        if (linkedEnq) {
          if (
            !matchesDirectorAndSalesUser(
              linkedEnq.salesManagerId,
              linkedEnq.salesManagerName,
              linkedEnq.bdeUserId,
              linkedEnq.bdeUserName
            )
          ) {
            return false;
          }
        } else {
          const cust: any = q.customerId ? customerMap.get(q.customerId) : undefined;
          if (
            !cust ||
            !matchesDirectorAndSalesUser(
              cust.directorId ?? cust.salesManagerId,
              cust.directorName ?? cust.salesManagerName,
              cust.bdeUserId,
              cust.bdeUserName
            )
          ) {
            return false;
          }
        }
      }
      return true;
    });
  }, [
    quotations,
    selectedRange,
    fromDate,
    toDate,
    selectedCustomerId,
    selectedQuotationStatus,
    selectedEnquiryStatus,
    selectedDirector,
    selectedSalesUser,
    enquiryMap,
    customerMap,
    matchesDirectorAndSalesUser,
  ]);

  const filteredSalesOrders = useMemo(() => {
    const allowedQuotationIds = new Set(filteredQuotations.map((q) => q.quotationId));
    const hasExtraFilter = Boolean(
      selectedDirector ||
      selectedSalesUser ||
      selectedEnquiryStatus ||
      selectedQuotationStatus
    );
    return salesOrders.filter((o) => {
      if (!isWithinRange(o.orderDate || o.createdAt, selectedRange, fromDate, toDate))
        return false;
      if (selectedCustomerId && String(o.customerId) !== selectedCustomerId) return false;
      if (hasExtraFilter && o.quotationId && !allowedQuotationIds.has(o.quotationId))
        return false;
      return true;
    });
  }, [
    salesOrders,
    filteredQuotations,
    selectedRange,
    fromDate,
    toDate,
    selectedCustomerId,
    selectedDirector,
    selectedSalesUser,
    selectedEnquiryStatus,
    selectedQuotationStatus,
  ]);

  const filteredCustomers = useMemo(() => {
    const hasEnquiryScopedFilter = Boolean(
      selectedEnquiryStatus || selectedQuotationStatus || fromDate || toDate || selectedRange !== "all"
    );
    const filteredEnqCustomerIds = new Set(filteredEnquiries.map((e) => e.customerId));

    return customers.filter((c: any) => {
      const cid = Number(c.customerId || c.companyId || 0);
      if (selectedCustomerId && String(cid) !== selectedCustomerId) return false;
      if (
        (selectedDirector || selectedSalesUser) &&
        !matchesDirectorAndSalesUser(
          c.directorId ?? c.salesManagerId,
          c.directorName ?? c.salesManagerName,
          c.bdeUserId,
          c.bdeUserName
        ) &&
        !filteredEnqCustomerIds.has(cid)
      ) {
        return false;
      }
      if (hasEnquiryScopedFilter && !filteredEnqCustomerIds.has(cid)) return false;
      return true;
    });
  }, [
    customers,
    filteredEnquiries,
    selectedCustomerId,
    selectedDirector,
    selectedSalesUser,
    selectedEnquiryStatus,
    selectedQuotationStatus,
    fromDate,
    toDate,
    selectedRange,
    matchesDirectorAndSalesUser,
  ]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t: any) => {
      if (!isWithinRange(t.dueDate || t.startDate || t.createdDate, selectedRange, fromDate, toDate))
        return false;
      if (selectedCustomerId && t.customerId && String(t.customerId) !== selectedCustomerId)
        return false;
      if (selectedSalesUser) {
        const assignedName = (t.assignedToName || t.bdeUserName || "").trim().toLowerCase();
        if (assignedName && assignedName !== selectedSalesUser) return false;
      }
      return true;
    });
  }, [tasks, selectedRange, fromDate, toDate, selectedCustomerId, selectedSalesUser]);

  const hasActiveFilters = Boolean(
    selectedRange !== "all" ||
    fromDate ||
    toDate ||
    selectedDirector ||
    selectedSalesUser ||
    selectedCustomerId ||
    selectedEnquiryStatus ||
    selectedQuotationStatus
  );

  const handleResetFilters = () => {
    setSelectedRange("all");
    setFromDate("");
    setToDate("");
    setSelectedDirector("");
    setSelectedSalesUser("");
    setSelectedCustomerId("");
    setSelectedEnquiryStatus("");
    setSelectedQuotationStatus("");
  };

  // Actual Database Counts for KPI Cards
  const totalCustomersCount = filteredCustomers.length;
  const totalEnquiriesCount = filteredEnquiries.length;
  const totalQuotationsCount = filteredQuotations.length;

  const openTasksList = useMemo(() => {
    return filteredTasks.filter((t) => {
      if (completedTaskIds.has(t.taskId)) return false;
      return !isTaskCompletedStatus(t.taskStatusName, t.taskStatusId, t.isCompleted);
    });
  }, [filteredTasks, completedTaskIds]);

  const openTasksCount = openTasksList.length;

  // Toggle task complete locally for interactive UX
  const toggleTaskCompletion = (taskId: number) => {
    setCompletedTaskIds((prev) => {
      const updated = new Set(prev);
      if (updated.has(taskId)) {
        updated.delete(taskId);
      } else {
        updated.add(taskId);
      }
      return updated;
    });
  };

  // ========================================================
  // CHART 1: SALES PERFORMANCE (100% Real API Revenue Data)
  // ========================================================
  const now = useMemo(() => new Date(), []);

  const salesPerformanceData = useMemo(() => {
    // Generate chronological monthly buckets for the last 6 months
    const months: Array<{ label: string; month: number; year: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        month: d.getMonth(),
        year: d.getFullYear(),
      });
    }

    // Active Quotations & Sales Orders respecting all active dashboard filters
    const activeQuotations = filteredQuotations;
    const activeOrders = filteredSalesOrders;

    // Set of quotation IDs already converted into confirmed Sales Orders to prevent duplicate counting
    const quotationIdsWithOrder = new Set(
      activeOrders
        .filter((o) => (o.orderStatus || "").toLowerCase() !== "cancelled")
        .map((o) => o.quotationId)
        .filter((id): id is number => typeof id === "number" && id > 0)
    );

    // Eligible Won / Approved quotations (strictly excluding draft, rejected, lost, expired, and duplicates)
    const eligibleQuotations = activeQuotations.filter((q) => {
      const s = (q.status || "").toLowerCase().trim();
      const app = (q.approvalStatus || "").toLowerCase().trim();
      if (s === "draft" || s === "rejected" || s === "lost" || s === "expired" || s === "cancelled") {
        return false;
      }
      if (app === "rejected") {
        return false;
      }
      if (q.quotationId && quotationIdsWithOrder.has(q.quotationId)) {
        return false;
      }
      return s === "won" || s === "approved" || s === "converted";
    });

    // Eligible Sales Orders (strictly excluding cancelled or rejected)
    const eligibleOrders = activeOrders.filter((o) => {
      const s = (o.orderStatus || "").toLowerCase().trim();
      return s !== "cancelled" && s !== "rejected";
    });

    // Calculate actual monthly revenue totals grouping by month and year
    const values = months.map((m) => {
      let monthlyTotal = 0;

      // 1. Sum confirmed sales orders for this month & year
      for (const order of eligibleOrders) {
        const d = parseRecordDate(order.orderDate || order.createdAt);
        if (d && d.getMonth() === m.month && d.getFullYear() === m.year) {
          monthlyTotal += Number(order.grandTotal) || 0;
        }
      }

      // 2. Sum eligible won quotations for this month & year
      for (const quote of eligibleQuotations) {
        const d = parseRecordDate(quote.quotationDate);
        if (d && d.getMonth() === m.month && d.getFullYear() === m.year) {
          monthlyTotal += Number(quote.grandTotal) || 0;
        }
      }

      // Requirement 7: When there are no records for a particular month, display 0
      return Math.round(monthlyTotal * 100) / 100;
    });

    return {
      labels: months.map((m) => m.label),
      values,
    };
  }, [quotations, filteredQuotations, salesOrders, filteredSalesOrders, selectedRange, now]);

  // ChartJS config for Sales Performance Line Chart
  const lineChartData = useMemo(() => {
    return {
      labels: salesPerformanceData.labels,
      datasets: [
        {
          fill: true,
          data: salesPerformanceData.values,
          borderColor: "#FF7900",
          backgroundColor: (context: any) => {
            const chart = context.chart;
            const { ctx, chartArea } = chart;
            if (!chartArea) return "rgba(255, 121, 0, 0.1)";
            const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
            gradient.addColorStop(0, "rgba(255, 121, 0, 0.28)");
            gradient.addColorStop(1, "rgba(255, 121, 0, 0.0)");
            return gradient;
          },
          borderWidth: 2.5,
          tension: 0.38,
          pointRadius: 4.5,
          pointHoverRadius: 6.5,
          pointBackgroundColor: "#FFFFFF",
          pointBorderColor: "#FF7900",
          pointBorderWidth: 2.5,
        },
      ],
    };
  }, [salesPerformanceData]);

  const lineChartOptions: ChartOptions<"line"> = useMemo(() => {
    const maxVal = Math.max(...salesPerformanceData.values, 0);
    let yMax = 10000;
    if (maxVal > 0) {
      if (maxVal <= 5000) yMax = 6000;
      else if (maxVal <= 10000) yMax = 12000;
      else if (maxVal <= 20000) yMax = 20000;
      else if (maxVal <= 50000) yMax = 50000;
      else if (maxVal <= 100000) yMax = 100000;
      else yMax = Math.ceil((maxVal * 1.15) / 50000) * 50000;
    }

    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1E293B",
          titleColor: "#FFFFFF",
          bodyColor: "#FFFFFF",
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: (ctx) => {
              const val = Number(ctx.raw) || 0;
              return ` Sales: ${formatCurrency(val)}`;
            },
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            color: "#64748B",
            font: { size: 11, weight: "bold" },
          },
        },
        y: {
          min: 0,
          max: yMax,
          ticks: {
            color: "#64748B",
            font: { size: 11 },
            callback: (val) => {
              const num = Number(val);
              if (num === 0) return 0;
              if (num >= 10000000) return `${(num / 10000000).toFixed(1)}Cr`;
              if (num >= 100000) return `${(num / 100000).toFixed(0)}L`;
              if (num >= 1000) return `${(num / 1000).toFixed(0)}K`;
              return num;
            },
          },
          grid: {
            color: "#F1F5F9",
          },
        },
      },
    };
  }, [salesPerformanceData]);

  // ========================================================
  // CHART 2: ENQUIRY STATUS (100% Real API Status Breakdown)
  // ========================================================
  const enquiryStatusDistribution = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    const dataset = filteredEnquiries;

    if (!selectedEnquiryStatus) {
      for (const st of enquiryStatusMasters) {
        const label = (st.name || "").trim();
        if (!label) continue;
        const key = label.toLowerCase();
        if (!map.has(key)) {
          map.set(key, { label, count: 0 });
        }
      }
    }

    for (const e of dataset) {
      const label = (e.enquiryStatusName || "New").trim();
      const key = label.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, { label, count: 1 });
      }
    }

    const total = dataset.length;
    const statusPalette: Record<string, string> = {
      new: "#FF7900", // Bright Orange
      "in progress": "#F59E0B", // Warm Amber
      progress: "#F59E0B",
      quoted: "#3B82F6", // Blue
      complete: "#10B981", // Emerald
      completed: "#10B981",
      converted: "#10B981",
      won: "#10B981",
      lost: "#EF4444", // Red
      closed: "#64748B", // Slate
      cancelled: "#94A3B8",
      "on hold": "#CBD5E1",
      hold: "#CBD5E1",
      pending: "#FBBF24",
    };

    const fallbackColors = ["#FF7900", "#F59E0B", "#10B981", "#3B82F6", "#8B5CF6", "#EC4899", "#94A3B8"];
    const items: Array<{ label: string; count: number; percentage: number; color: string }> = [];

    let colorIdx = 0;
    map.forEach(({ label, count }, key) => {
      const color = statusPalette[key] || fallbackColors[colorIdx % fallbackColors.length];
      colorIdx++;
      const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
      items.push({ label, count, percentage, color });
    });

    items.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

    return { total, items };
  }, [filteredEnquiries, enquiryStatusMasters, selectedEnquiryStatus]);

  const enquiryDonutData = useMemo(() => {
    const hasData = enquiryStatusDistribution.total > 0;
    return {
      labels: hasData
        ? enquiryStatusDistribution.items.map((i) => i.label)
        : ["No Data"],
      datasets: [
        {
          data: hasData
            ? enquiryStatusDistribution.items.map((i) => i.count)
            : [1],
          backgroundColor: hasData
            ? enquiryStatusDistribution.items.map((i) => i.color)
            : ["#E2E8F0"],
          borderWidth: 2,
          borderColor: "#FFFFFF",
          cutout: "74%",
        },
      ],
    };
  }, [enquiryStatusDistribution]);

  // ==========================================================
  // CHART 3: QUOTATION STATUS (100% Real Quotation Status)
  // Expected: Total 5, Won: 5 (100%)
  // ==========================================================
  const quotationStatusDistribution = useMemo(() => {
    const map = new Map<string, number>();
    const dataset = filteredQuotations;

    for (const q of dataset) {
      // Strictly use actual quotation status, not approval status
      const name = (q.status && q.status.trim()) ? q.status.trim() : "Won";
      map.set(name, (map.get(name) || 0) + 1);
    }

    const total = dataset.length;
    const statusPalette: Record<string, string> = {
      won: "#10B981", // Emerald
      approved: "#10B981",
      draft: "#FF7900",
      sent: "#FFA826",
      pending: "#FBBF24",
      "under approval": "#FBBF24",
      expired: "#94A3B8",
      lost: "#EF4444",
      rejected: "#EF4444",
    };

    const fallbackColors = ["#10B981", "#059669", "#34D399", "#6EE7B7", "#A7F3D0"];
    const items: Array<{ label: string; count: number; percentage: number; color: string }> = [];

    let colorIdx = 0;
    map.forEach((count, label) => {
      const lower = label.toLowerCase();
      const color = statusPalette[lower] || fallbackColors[colorIdx % fallbackColors.length];
      colorIdx++;
      const percentage = total > 0 ? Math.round((count / total) * 100) : 0;
      items.push({ label, count, percentage, color });
    });

    return { total, items };
  }, [filteredQuotations]);

  const quotationDonutData = useMemo(() => {
    const hasData = quotationStatusDistribution.total > 0;
    return {
      labels: hasData
        ? quotationStatusDistribution.items.map((i) => i.label)
        : ["No Data"],
      datasets: [
        {
          data: hasData
            ? quotationStatusDistribution.items.map((i) => i.count)
            : [1],
          backgroundColor: hasData
            ? quotationStatusDistribution.items.map((i) => i.color)
            : ["#E2E8F0"],
          borderWidth: 2,
          borderColor: "#FFFFFF",
          cutout: "74%",
        },
      ],
    };
  }, [quotationStatusDistribution]);

  // Donut chart common options
  const donutOptions: ChartOptions<"doughnut"> = useMemo(() => {
    return {
      responsive: true,
      maintainAspectRatio: true,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1E293B",
          titleColor: "#FFFFFF",
          bodyColor: "#FFFFFF",
          padding: 8,
          cornerRadius: 6,
        },
      },
    };
  }, []);

  // ========================================================
  // TABLE: RECENT ENQUIRIES (Latest 5 Records from Filtered Data)
  // ========================================================
  const recentEnquiriesList = useMemo(() => {
    const sorted = [...filteredEnquiries].sort((a, b) => {
      const da = parseRecordDate(a.enquiryDate)?.getTime() || 0;
      const db = parseRecordDate(b.enquiryDate)?.getTime() || 0;
      if (da !== db) return db - da;
      return (b.enquiryId || 0) - (a.enquiryId || 0);
    });
    return sorted.slice(0, 5);
  }, [filteredEnquiries]);

  // Status badge styling helper
  const getEnquiryStatusBadge = (statusName?: string) => {
    const s = (statusName || "New").toLowerCase();
    if (s.includes("progress")) {
      return "bg-[#EBF5FF] text-[#2563EB] border border-[#BFDBFE]/60";
    }
    if (s.includes("converted") || s.includes("won") || s === "new") {
      return "bg-[#E8F8F0] text-[#059669] border border-[#A7F3D0]/60";
    }
    if (s.includes("review") || s.includes("pending")) {
      return "bg-[#FFFBEB] text-[#D97706]";
    }
    if (s.includes("lost") || s.includes("rejected")) {
      return "bg-[#FEF2F2] text-[#DC2626]";
    }
    return "bg-[#E8F8F0] text-[#059669] border border-[#A7F3D0]/60";
  };

  // =====================================================
  // LIST: UPCOMING TASKS (Top 5 Records from Real API)
  // =====================================================
  const upcomingTasksList = useMemo(() => {
    const list = [...openTasksList].sort((a, b) => {
      const da = parseRecordDate(a.dueDate || a.startDate)?.getTime() || 0;
      const db = parseRecordDate(b.dueDate || b.startDate)?.getTime() || 0;
      if (da !== db) return da - db;
      return (a.taskId || 0) - (b.taskId || 0);
    });
    return list.slice(0, 5);
  }, [openTasksList]);

  // =====================================================
  // INVENTORY STOCK MAPPING & ANALYTICS (100% Live API)
  // =====================================================
  const inventoryStats = useMemo(() => {
    if (inventoryDashboard) {
      return inventoryDashboard;
    }
    const tracked = inventorySummary.filter((i) => i.trackStock);
    return {
      totalProducts: inventorySummary.length,
      totalPhysicalStock: tracked.reduce((sum, i) => sum + i.physicalStock, 0),
      availableStock: tracked.reduce((sum, i) => sum + i.availableStock, 0),
      reservedStock: tracked.reduce((sum, i) => sum + i.reservedStock, 0),
      incomingStock: inventorySummary.reduce((sum, i) => sum + i.incomingStock, 0),
      totalStockValue: tracked.reduce(
        (sum, i) => sum + i.physicalStock * (i.purchaseRate ?? 0),
        0,
      ),
      lowStockProducts: tracked.filter((i) => i.stockStatus === "Low Stock").length,
      outOfStockProducts: tracked.filter((i) => i.stockStatus === "Out of Stock").length,
      categorySummary: [],
    };
  }, [inventoryDashboard, inventorySummary]);

  const stockStatusDistribution = useMemo(() => {
    const counts: Record<string, { label: string; count: number; color: string }> = {
      "In Stock": { label: "In Stock", count: 0, color: "#10B981" },
      "Low Stock": { label: "Low Stock", count: 0, color: "#F59E0B" },
      "Out of Stock": { label: "Out of Stock", count: 0, color: "#EF4444" },
      "Not Tracked": { label: "Not Tracked", count: 0, color: "#94A3B8" },
    };

    for (const item of inventorySummary) {
      const key = item.stockStatus in counts ? item.stockStatus : "Not Tracked";
      counts[key].count += 1;
    }

    const total = inventorySummary.length;
    const items = Object.values(counts)
      .filter((c) => c.count > 0 || total === 0)
      .map((c) => ({
        ...c,
        percentage: total > 0 ? Math.round((c.count / total) * 100) : 0,
      }));

    return { total, items };
  }, [inventorySummary]);

  const stockDonutData = useMemo(() => {
    const hasData = stockStatusDistribution.total > 0;
    return {
      labels: hasData
        ? stockStatusDistribution.items.map((i) => i.label)
        : ["No Products"],
      datasets: [
        {
          data: hasData
            ? stockStatusDistribution.items.map((i) => i.count)
            : [1],
          backgroundColor: hasData
            ? stockStatusDistribution.items.map((i) => i.color)
            : ["#E2E8F0"],
          borderWidth: 2,
          borderColor: "#FFFFFF",
          cutout: "74%",
        },
      ],
    };
  }, [stockStatusDistribution]);

  const stockAlertProducts = useMemo(() => {
    const tracked = inventorySummary.filter((i) => i.trackStock);
    const prioritized = [
      ...tracked.filter((i) => i.stockStatus === "Out of Stock"),
      ...tracked.filter((i) => i.stockStatus === "Low Stock"),
    ];
    if (prioritized.length > 0) {
      return prioritized.slice(0, 6);
    }
    return [...tracked]
      .sort((a, b) => a.availableStock - b.availableStock)
      .slice(0, 6);
  }, [inventorySummary]);

  const recentStockLogs = useMemo(() => {
    return inventoryTransactions
      .filter((t) => isWithinRange(t.createdAt, selectedRange, fromDate, toDate))
      .slice(0, 6);
  }, [inventoryTransactions, selectedRange, fromDate, toDate]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <LogoLoader />
        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-gray-500">
          Loading CRM Dashboard...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-[1600px] mx-auto pb-8">
      {/* Toast Notification (Design 3: Progress Animation + Toast Notification) */}
      {toastNotification.show && (
        <div
          className={`fixed top-20 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg border transition-all duration-300 transform animate-in fade-in slide-in-from-top-2 ${toastNotification.type === "success"
            ? "bg-white border-emerald-200 text-gray-800 shadow-emerald-500/10"
            : "bg-white border-red-200 text-gray-800 shadow-red-500/10"
            }`}
          role="status"
          aria-live="polite"
        >
          {toastNotification.type === "success" ? (
            <div className="w-7 h-7 rounded-full bg-emerald-50 flex items-center justify-center flex-shrink-0 text-emerald-600">
              <CheckCircle2 size={16} />
            </div>
          ) : (
            <div className="w-7 h-7 rounded-full bg-red-50 flex items-center justify-center flex-shrink-0 text-red-600">
              <AlertCircle size={16} />
            </div>
          )}
          <div className="pr-2">
            <p className="text-xs font-semibold text-[#00234a]">
              {toastNotification.message}
            </p>
          </div>
          <button
            onClick={() => setToastNotification((prev) => ({ ...prev, show: false }))}
            className="text-gray-400 hover:text-gray-600 p-0.5 rounded-md transition cursor-pointer"
            aria-label="Close notification"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. DASHBOARD HEADER & DATE RANGE SELECTOR                  */}
      {/* ========================================================= */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Left: Heading with orange vertical accent */}
        <div className="flex items-center gap-3">
          <div className="w-1.5 h-8 bg-[#FF7900] rounded-full flex-shrink-0" />
          <div>
            <h1 className="text-2xl font-bold text-[#00234a] tracking-tight">
              CRM Dashboard
            </h1>
          </div>
        </div>

        {/* Right: Last 3 Months Quick Pill, Filters Toggle, Reset & Date-range Selector */}
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => {
              setFromDate("");
              setToDate("");
              setSelectedRange((prev) => (prev === "3m" ? "all" : "3m"));
            }}
            className={`px-3.5 py-2 border text-xs sm:text-sm font-semibold rounded-xl transition flex items-center gap-1.5 shadow-2xs cursor-pointer ${selectedRange === "3m"
              ? "border-[#FF7900] bg-white text-[#FF7900] shadow-sm ring-1 ring-[#FF7900]/20"
              : "border-gray-200 bg-white text-gray-600 hover:text-[#FF7900] hover:border-[#FF7900]"
              }`}
          >
            <Calendar size={14} className={selectedRange === "3m" ? "text-[#FF7900]" : "text-gray-400"} />
            <span>Last 3 Months</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFiltersExpanded((prev) => !prev)}
            className={`px-3.5 py-2 border text-xs sm:text-sm font-semibold rounded-xl transition flex items-center gap-2 shadow-2xs cursor-pointer ${isFiltersExpanded || hasActiveFilters
              ? "border-[#FF7900] bg-orange-50 text-[#FF7900]"
              : "border-gray-200 bg-white text-gray-700 hover:border-[#FF7900]"
              }`}
          >
            <Filter size={15} />
            <span>Filters</span>
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-[#FF7900]" />}
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-2 bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-50 font-medium text-xs sm:text-sm rounded-xl transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}

          <div id="dashboard-date-range-menu" className="relative">
            <button
              type="button"
              onClick={() => setIsRangeDropdownOpen(!isRangeDropdownOpen)}
              className="px-4 py-2 bg-white border border-gray-200 text-gray-700 font-medium text-xs sm:text-sm rounded-xl hover:border-[#FF7900] transition flex items-center gap-2.5 shadow-2xs cursor-pointer"
            >
              <Calendar size={16} className="text-[#FF7900]" />
              <span>
                {DATE_RANGE_OPTIONS.find((opt) => opt.id === selectedRange)?.label || "All Time"}
              </span>
              <ChevronDown
                size={15}
                className={`text-gray-500 transition-transform ${isRangeDropdownOpen ? "rotate-180" : ""
                  }`}
              />
            </button>

            {/* Dropdown Options Popup */}
            {isRangeDropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-48 max-h-80 overflow-y-auto bg-white border border-gray-200 rounded-xl shadow-lg z-50 py-1.5 animate-in fade-in zoom-in-95 duration-100">
                {DATE_RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedRange(opt.id);
                      if (opt.id === "custom") {
                        setIsFiltersExpanded(true);
                      } else {
                        setFromDate("");
                        setToDate("");
                      }
                      setIsRangeDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs font-medium transition flex items-center justify-between cursor-pointer ${selectedRange === opt.id
                      ? "bg-orange-50 text-[#FF7900] font-bold"
                      : "text-gray-700 hover:bg-gray-50"
                      }`}
                  >
                    <span>{opt.label}</span>
                    {selectedRange === opt.id && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF7900]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Dashboard Filter Drawer */}
      {isFiltersExpanded && (
        <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-[0_2px_10px_rgba(0,0,0,0.03)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>From Date</span>
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                if (e.target.value) setSelectedRange("custom");
              }}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-gray-400" />
              <span>To Date</span>
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                if (e.target.value) setSelectedRange("custom");
              }}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-gray-400" />
              <span>Director</span>
            </label>
            <select
              value={selectedDirector}
              onChange={(e) => {
                const newDir = e.target.value;
                setSelectedDirector(newDir);
                if (newDir && selectedSalesUser) {
                  const dirObj = directorOptions.find((d) => d.key === newDir);
                  const stillValid = salesUserOptions.some(
                    (u) =>
                      u.key === selectedSalesUser &&
                      (u.directorKey === newDir || (dirObj?.id && u.directorId === dirObj.id))
                  );
                  if (!stillValid) setSelectedSalesUser("");
                }
              }}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            >
              <option value="">All Directors</option>
              {directorOptions.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5 text-gray-400" />
              <span>Sales User</span>
            </label>
            <select
              value={selectedSalesUser}
              onChange={(e) => setSelectedSalesUser(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            >
              <option value="">All Sales Users</option>
              {filteredSalesUserOptions.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-gray-400" />
              <span>Customer / Company</span>
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            >
              <option value="">All Companies</option>
              {customerOptions.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-gray-400" />
              <span>Enquiry Status</span>
            </label>
            <select
              value={selectedEnquiryStatus}
              onChange={(e) => setSelectedEnquiryStatus(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            >
              <option value="">All Enquiry Statuses</option>
              {enquiryStatusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-gray-400" />
              <span>Quotation Status</span>
            </label>
            <select
              value={selectedQuotationStatus}
              onChange={(e) => setSelectedQuotationStatus(e.target.value)}
              className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
            >
              <option value="">All Quotation Statuses</option>
              <option value="NOT_QUOTED">Pending Quotation (Not Quoted)</option>
              {quotationStatusOptions.map((qs) => (
                <option key={qs} value={qs}>
                  {qs}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 2. KPI SUMMARY CARDS (4 Cards in One Row)                 */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Customers */}

        <div
          onClick={() => navigate("/rsm/customers")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/rsm/customers");
            }
          }}
          className="group relative overflow-hidden bg-gradient-to-br from-white via-[#FFF9F3] to-[#FFF0E2] rounded-2xl border border-[#FFD8B3]/90 hover:border-[#FF7900] p-5 shadow-[0_4px_20px_rgba(255,121,0,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(255,121,0,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
        >
          {/* Animated Bottom Accent Border */}
          <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#FF7900] to-[#FFA74D] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#FF7900] to-[#FFA74D] text-white shadow-[0_4px_14px_rgba(255,121,0,0.35)] flex items-center justify-center flex-shrink-0 transition-all duration-300 ease-in-out group-hover:scale-105">
            <Users size={24} className="text-white transition-transform duration-300 ease-in-out" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#00234a] block">Total Customers</span>
            <span className="text-3xl font-black text-[#00234a] mt-0.5 block">
              {totalCustomersCount}
            </span>
          </div>
        </div>

        {/* Card 2: Total Enquiries */}

        <div
          onClick={() => navigate("/rsm/enquiries")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/rsm/enquiries");
            }
          }}
          className="group relative overflow-hidden bg-gradient-to-br from-white via-[#F4F8FF] to-[#E8F2FF] rounded-2xl border border-[#BFDBFE]/90 hover:border-[#3B82F6] p-5 shadow-[0_4px_20px_rgba(59,130,246,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(59,130,246,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
        >
          {/* Animated Bottom Accent Border */}
          <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#2563EB] to-[#60A5FA] text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)] flex items-center justify-center flex-shrink-0 transition-all duration-300 ease-in-out group-hover:scale-105">
            <FileText size={24} className="text-white transition-transform duration-300 ease-in-out" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#00234a] block">Total Enquiries</span>
            <span className="text-3xl font-black text-[#00234a] mt-0.5 block">
              {totalEnquiriesCount}
            </span>
          </div>
        </div>

        {/* Card 3: Total Quotations */}

        <div
          onClick={() => navigate("/rsm/quotations")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/rsm/quotations");
            }
          }}
          className="group relative overflow-hidden bg-gradient-to-br from-white via-[#FAF6FF] to-[#F1E8FF] rounded-2xl border border-[#DDD6FE]/90 hover:border-[#8B5CF6] p-5 shadow-[0_4px_20px_rgba(139,92,246,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(139,92,246,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
        >
          {/* Animated Bottom Accent Border */}
          <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#7C3AED] to-[#A78BFA] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#7C3AED] to-[#A78BFA] text-white shadow-[0_4px_14px_rgba(124,58,237,0.35)] flex items-center justify-center flex-shrink-0 transition-all duration-300 ease-in-out group-hover:scale-105">
            <ClipboardList size={24} className="text-white transition-transform duration-300 ease-in-out" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#00234a] block">Total Quotations</span>
            <span className="text-3xl font-black text-[#00234a] mt-0.5 block">
              {totalQuotationsCount}
            </span>
          </div>
        </div>

        {/* Card 4: Open Tasks */}

        <div
          onClick={() => navigate("/rsm/task-assignment")}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigate("/rsm/task-assignment");
            }
          }}
          className="group relative overflow-hidden bg-gradient-to-br from-white via-[#F0FDF4] to-[#E3F9EC] rounded-2xl border border-[#A7F3D0]/90 hover:border-[#10B981] p-5 shadow-[0_4px_20px_rgba(16,185,129,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(16,185,129,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
        >
          {/* Animated Bottom Accent Border */}
          <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#059669] to-[#34D399] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#059669] to-[#34D399] text-white shadow-[0_4px_14px_rgba(5,150,105,0.35)] flex items-center justify-center flex-shrink-0 transition-all duration-300 ease-in-out group-hover:scale-105">
            <CheckCircle2 size={24} className="text-white transition-transform duration-300 ease-in-out" />
          </div>
          <div>
            <span className="text-xs font-bold text-[#00234a] block">Open Tasks</span>
            <span className="text-3xl font-black text-[#00234a] mt-0.5 block">
              {openTasksCount}
            </span>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 3. ANALYTICS CARDS (Guaranteed 3-in-a-row Flex on Desktop) */}
      {/* ========================================================= */}
      <div className="flex flex-col lg:flex-row gap-5 items-stretch">
        {/* Card 1: Sales Performance (Takes ~42% width) */}
        <div className="w-full lg:w-[42%] bg-white hover:border-[#FF7900]/40 rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_25px_-5px_rgba(255,121,0,0.12),0_4px_10px_-2px_rgba(255,121,0,0.04)] hover:-translate-y-[2px] transition-all duration-300 ease-in-out motion-reduce:transition-none motion-reduce:hover:transform-none flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <TrendingUp size={18} className="text-[#FF7900]" />
              <h3 className="text-sm font-bold text-[#00234a]">Sales Performance</h3>
            </div>

            {/* Line Chart Container */}
            <div className="mt-4 h-64 w-full">
              <Line data={lineChartData} options={lineChartOptions} />
            </div>
          </div>
        </div>

        {/* Card 2: Enquiry Status (Takes ~29% width) */}
        <div className="w-full lg:w-[29%] bg-white hover:border-[#3B82F6]/40 rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_25px_-5px_rgba(59,130,246,0.12),0_4px_10px_-2px_rgba(59,130,246,0.04)] hover:-translate-y-[2px] transition-all duration-300 ease-in-out motion-reduce:transition-none motion-reduce:hover:transform-none flex flex-col justify-between">

          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <Clock size={18} className="text-[#FF7900]" />
              <h3 className="text-sm font-bold text-[#00234a]">Enquiry Status</h3>
            </div>

            {/* Donut on left, Legends on right */}
            <div className="mt-6 flex items-center justify-between gap-4">
              {/* Doughnut with center count */}
              <div className="relative w-32 sm:w-36 h-32 sm:h-36 flex-shrink-0 flex items-center justify-center">
                <Doughnut data={enquiryDonutData} options={donutOptions} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-black text-[#00234a] leading-none">
                    {enquiryStatusDistribution.total}
                  </span>
                  <span className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider">
                    Total
                  </span>
                </div>
              </div>

              {/* Status Breakdown Legend */}
              <div className="flex-1 min-w-0 max-h-44 overflow-y-auto pr-1 space-y-2">
                {enquiryStatusDistribution.items.length > 0 ? (
                  enquiryStatusDistribution.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-gray-700 font-medium truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1 font-bold text-[#00234a] ml-2 flex-shrink-0">
                        <span>{item.count}</span>
                        <span className="text-gray-400 font-normal">({item.percentage}%)</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400">No enquiries found</p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Quotation Status (Takes ~29% width) */}
        <div className="w-full lg:w-[29%] bg-white hover:border-[#10B981]/40 rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_25px_-5px_rgba(16,185,129,0.12),0_4px_10px_-2px_rgba(16,185,129,0.04)] hover:-translate-y-[2px] transition-all duration-300 ease-in-out motion-reduce:transition-none motion-reduce:hover:transform-none flex flex-col justify-between">

          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-gray-100">
              <CheckCircle2 size={18} className="text-[#10B981]" />
              <h3 className="text-sm font-bold text-[#00234a]">Quotation Status</h3>
            </div>

            {/* Donut on left, Legends on right */}
            <div className="mt-6 flex items-center justify-between gap-4">
              {/* Doughnut with center count */}
              <div className="relative w-32 sm:w-36 h-32 sm:h-36 flex-shrink-0 flex items-center justify-center">
                <Doughnut data={quotationDonutData} options={donutOptions} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-black text-[#00234a] leading-none">
                    {quotationStatusDistribution.total}
                  </span>
                  <span className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider">
                    Total
                  </span>
                </div>
              </div>

              {/* Status Breakdown Legend */}
              <div className="flex-1 min-w-0 max-h-44 overflow-y-auto pr-1 space-y-2">
                {quotationStatusDistribution.items.length > 0 ? (
                  quotationStatusDistribution.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="text-gray-700 font-medium truncate">{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1 font-bold text-[#00234a] ml-2 flex-shrink-0">
                        <span>{item.count}</span>
                        <span className="text-gray-400 font-normal">({item.percentage}%)</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-gray-400">No quotations found</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 4. RECENT ENQUIRIES & UPCOMING TASKS (Bottom 2 Cards)     */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Card D: Recent Enquiries (Col Span 7) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <FileText size={18} className="text-[#FF7900]" />
                <h3 className="text-sm font-bold text-[#00234a]">Recent Enquiries</h3>
              </div>
              <button
                onClick={() => navigate("/rsm/enquiries")}
                className="text-xs font-bold text-[#FF7900] hover:text-[#e06b00] flex items-center gap-1 transition cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Table */}
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-[#00234a] font-bold border-b border-gray-100">
                    <th className="py-2.5 px-2.5">Enquiry No.</th>
                    <th className="py-2.5 px-2.5">Customer</th>
                    <th className="py-2.5 px-2.5">Requirement</th>
                    <th className="py-2.5 px-2.5">Status</th>
                    <th className="py-2.5 px-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {recentEnquiriesList.length > 0 ? (
                    recentEnquiriesList.map((enq) => {
                      const enqNum =
                        enq.enquiryNumber ||
                        `ENQ-${String(enq.enquiryId).padStart(4, "0")}`;
                      const reqText =
                        enq.requirementSubject ||
                        enq.productCategoryName ||
                        enq.customerRequirement ||
                        "-";
                      const dateText = formatDisplayDate(enq.enquiryDate);
                      const statusBadgeClass = getEnquiryStatusBadge(enq.enquiryStatusName);

                      return (
                        <tr
                          key={enq.enquiryId}
                          onClick={() => navigate("/rsm/enquiries")}
                          className="hover:bg-[#F0F7FF] transition-colors duration-250 ease-in-out motion-reduce:transition-none cursor-pointer group"
                        >
                          <td className="py-3 px-2.5 font-bold text-[#00234a] group-hover:text-[#FF7900] transition">
                            {enqNum}
                          </td>
                          <td className="py-3 px-2.5 font-medium text-gray-700 truncate max-w-[140px]">
                            {enq.customerName || "-"}
                          </td>
                          <td className="py-3 px-2.5 text-gray-600 truncate max-w-[180px]">
                            {reqText}
                          </td>
                          <td className="py-3 px-2.5">
                            <span
                              className={`text-xs px-2.5 py-0.5 rounded-full font-semibold inline-block ${statusBadgeClass}`}
                            >
                              {enq.enquiryStatusName || "New"}
                            </span>
                          </td>
                          <td className="py-3 px-2.5 text-gray-500 whitespace-nowrap">
                            {dateText}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-gray-400">
                        <FileText size={24} className="mx-auto text-gray-300 mb-2" />
                        No enquiries found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Card E: Upcoming Tasks (Col Span 5) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <CalendarCheck size={18} className="text-[#FF7900]" />
                <h3 className="text-sm font-bold text-[#00234a]">Upcoming Tasks</h3>
              </div>
              <button
                onClick={() => navigate("/rsm/task-assignment")}
                className="text-xs font-bold text-[#FF7900] hover:text-[#e06b00] flex items-center gap-1 transition cursor-pointer"
              >
                <span>View All</span>
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Task Items List */}
            <div className="mt-3 space-y-3">
              {upcomingTasksList.length > 0 ? (
                upcomingTasksList.map((task) => {
                  const isChecked = completedTaskIds.has(task.taskId);
                  const dateText = formatDisplayDate(task.dueDate || task.startDate);
                  const taskDate = parseRecordDate(task.dueDate || task.startDate);
                  const isOverdue = taskDate ? taskDate.getTime() < new Date().setHours(0, 0, 0, 0) : false;

                  return (
                    <div
                      key={task.taskId}
                      className={`p-3 rounded-xl border transition-all duration-250 ease-in-out motion-reduce:transition-none motion-reduce:hover:transform-none flex items-center justify-between gap-3 group hover:-translate-y-[2px] ${isOverdue ? "border-red-200/80 border-l-4 border-l-[#EF4444] bg-white hover:bg-[#FFF9F9] hover:shadow-[0_4px_14px_rgba(239,68,68,0.08)]" : "border-gray-100 border-l-4 border-l-[#3B82F6] bg-white hover:bg-[#F8FAFF] hover:border-blue-200 hover:shadow-[0_4px_14px_rgba(59,130,246,0.08)]"}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          onClick={() => toggleTaskCompletion(task.taskId)}
                          className="w-4.5 h-4.5 rounded-md border-2 border-gray-300 flex items-center justify-center hover:border-[#FF7900] transition flex-shrink-0 cursor-pointer"
                        >
                          {isChecked && <div className="w-2.5 h-2.5 bg-[#FF7900] rounded-xs" />}
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`text-xs font-bold text-[#00234a] truncate transition ${isChecked ? "line-through text-gray-400" : ""
                              }`}
                          >
                            {task.taskTitle || "Untitled Task"}
                          </p>
                          {task.assignedToName && (
                            <p className="text-[11px] text-gray-400 mt-0.5 truncate">
                              Assigned to: {task.assignedToName}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right container: Date & Overdue badge */}
                      <div className="flex items-center gap-2.5 flex-shrink-0">
                        <div className="flex items-center gap-1.5 text-xs text-gray-500 whitespace-nowrap">
                          <Calendar size={13} className="text-[#3B82F6]" />
                          <span>{dateText}</span>
                        </div>
                        {isOverdue ? (
                          <span className="bg-[#FEF2F2] text-[#DC2626] font-semibold text-[11px] px-2.5 py-0.5 rounded-full border border-red-200 whitespace-nowrap">
                            Overdue
                          </span>
                        ) : (
                          <span className="bg-[#EBF5FF] text-[#2563EB] font-semibold text-[11px] px-2.5 py-0.5 rounded-full border border-blue-200 whitespace-nowrap">
                            Upcoming
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-8 text-center text-gray-400">
                  <CheckCircle2 size={24} className="mx-auto text-gray-300 mb-2" />
                  No upcoming tasks scheduled.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* 5. STOCK & INVENTORY OVERVIEW (Live Inventory Mapping)    */}
      {/* ========================================================= */}
      <div className="space-y-5 pt-2">
        {/* Section Heading & Quick Module Shortcuts */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-7 bg-[#FF7900] rounded-full flex-shrink-0" />
            <h2 className="text-xl font-bold text-[#00234a] tracking-tight">
              Stock &amp; Inventory Overview
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/rsm/inventory")}
              className="px-3 py-1.5 rounded-xl bg-[#00234a] hover:bg-[#FF7900] text-white text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Package size={14} />
              <span>Open Inventory</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => navigate("/rsm/inventory?tab=sales-orders")}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-[#FF7900] hover:text-[#FF7900] text-xs font-semibold text-[#00234a] transition cursor-pointer"
            >
              Sales Orders
            </button>
            <button
              type="button"
              onClick={() => navigate("/rsm/inventory?tab=delivery-challans")}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-[#FF7900] hover:text-[#FF7900] text-xs font-semibold text-[#00234a] transition cursor-pointer"
            >
              Delivery Challans
            </button>
            <button
              type="button"
              onClick={() => navigate("/rsm/inventory?tab=purchase-orders")}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-[#FF7900] hover:text-[#FF7900] text-xs font-semibold text-[#00234a] transition cursor-pointer"
            >
              Purchase Orders
            </button>
            <button
              type="button"
              onClick={() => navigate("/rsm/inventory?tab=product-master")}
              className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white hover:border-[#FF7900] hover:text-[#FF7900] text-xs font-semibold text-[#00234a] transition cursor-pointer"
            >
              Product Master
            </button>
          </div>
        </div>

        {/* Inventory KPI Cards (4 Gradient Cards in One Row) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Physical & Available Stock */}
          <div
            onClick={() => navigate("/rsm/inventory")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/rsm/inventory");
              }
            }}
            className="group relative overflow-hidden bg-gradient-to-br from-white via-[#F4F8FF] to-[#E8F2FF] rounded-2xl border border-[#BFDBFE]/90 hover:border-[#3B82F6] p-5 shadow-[0_4px_20px_rgba(59,130,246,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(59,130,246,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
          >
            <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#2563EB] to-[#60A5FA] text-white shadow-[0_4px_14px_rgba(37,99,235,0.35)] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Boxes size={24} className="text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#00234a] block">Physical Stock</span>
              <span className="text-3xl font-black text-[#00234a] mt-0.5 block leading-none">
                {inventoryStats.totalPhysicalStock}
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 mt-1.5 block">
                Available: {inventoryStats.availableStock}
              </span>
            </div>
          </div>

          {/* Card 2: Reserved & Incoming Stock */}
          <div
            onClick={() => navigate("/rsm/inventory?tab=sales-orders")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/rsm/inventory?tab=sales-orders");
              }
            }}
            className="group relative overflow-hidden bg-gradient-to-br from-white via-[#FFF9F3] to-[#FFF0E2] rounded-2xl border border-[#FFD8B3]/90 hover:border-[#FF7900] p-5 shadow-[0_4px_20px_rgba(255,121,0,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(255,121,0,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
          >
            <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#FF7900] to-[#FFA74D] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#FF7900] to-[#FFA74D] text-white shadow-[0_4px_14px_rgba(255,121,0,0.35)] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Lock size={24} className="text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#00234a] block">Reserved Stock</span>
              <span className="text-3xl font-black text-[#00234a] mt-0.5 block leading-none">
                {inventoryStats.reservedStock}
              </span>
              <span className="text-[11px] font-semibold text-sky-700 mt-1.5 flex items-center gap-1">
                <Truck size={12} />
                <span>Incoming PO: {inventoryStats.incomingStock}</span>
              </span>
            </div>
          </div>

          {/* Card 3: Total Stock Value */}
          <div
            onClick={() => navigate("/rsm/inventory")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/rsm/inventory");
              }
            }}
            className="group relative overflow-hidden bg-gradient-to-br from-white via-[#F0FDF4] to-[#E3F9EC] rounded-2xl border border-[#A7F3D0]/90 hover:border-[#10B981] p-5 shadow-[0_4px_20px_rgba(16,185,129,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(16,185,129,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
          >
            <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#059669] to-[#34D399] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#059669] to-[#34D399] text-white shadow-[0_4px_14px_rgba(5,150,105,0.35)] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
              <IndianRupee size={24} className="text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#00234a] block">Total Stock Value</span>
              <span className="text-2xl font-black text-[#00234a] mt-0.5 block leading-tight truncate">
                {canViewPurchasePrice
                  ? formatCurrency(inventoryStats.totalStockValue)
                  : "Restricted"}
              </span>
              <span className="text-[11px] font-semibold text-gray-600 mt-1 block">
                {inventoryStats.totalProducts} Active Products
              </span>
            </div>
          </div>

          {/* Card 4: Low & Out of Stock Alerts */}
          <div
            onClick={() => navigate("/rsm/inventory")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigate("/rsm/inventory");
              }
            }}
            className="group relative overflow-hidden bg-gradient-to-br from-white via-[#FFF5F5] to-[#FFE8E8] rounded-2xl border border-[#FECACA]/90 hover:border-[#EF4444] p-5 shadow-[0_4px_20px_rgba(239,68,68,0.06)] hover:shadow-[0_12px_28px_-6px_rgba(239,68,68,0.22)] hover:-translate-y-1 transition-all duration-300 ease-in-out cursor-pointer flex items-center gap-4"
          >
            <span className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#DC2626] to-[#F87171] transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300 ease-in-out origin-left rounded-b-2xl pointer-events-none" />
            <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#DC2626] to-[#F87171] text-white shadow-[0_4px_14px_rgba(220,38,38,0.35)] flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-105">
              <AlertTriangle size={24} className="text-white" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#00234a] block">Stock Alerts</span>
              <span className="text-3xl font-black text-[#DC2626] mt-0.5 block leading-none">
                {inventoryStats.lowStockProducts + inventoryStats.outOfStockProducts}
              </span>
              <span className="text-[11px] font-semibold text-gray-600 mt-1.5 block">
                <span className="text-amber-700">{inventoryStats.lowStockProducts} Low</span>
                {" · "}
                <span className="text-rose-700">{inventoryStats.outOfStockProducts} Out</span>
              </span>
            </div>
          </div>
        </div>

        {/* Inventory Mapping Row: Stock Health Donut + Category-wise Mapping + Alerts/Logs */}
        <div className="flex flex-col lg:flex-row gap-5 items-stretch">
          {/* Card 1: Stock Status Donut (~28%) */}
          <div className="w-full lg:w-[28%] bg-white hover:border-[#10B981]/40 rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_25px_-5px_rgba(16,185,129,0.12)] transition-all duration-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <Package size={18} className="text-[#10B981]" />
                  <h3 className="text-sm font-bold text-[#00234a]">Stock Health</h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/rsm/inventory")}
                  className="text-xs font-bold text-[#FF7900] hover:text-[#e06b00] flex items-center gap-1 cursor-pointer"
                >
                  <span>Summary</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              <div className="mt-6 flex items-center justify-between gap-4">
                <div className="relative w-32 sm:w-36 h-32 sm:h-36 flex-shrink-0 flex items-center justify-center">
                  <Doughnut data={stockDonutData} options={donutOptions} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-2xl font-black text-[#00234a] leading-none">
                      {stockStatusDistribution.total}
                    </span>
                    <span className="text-[10px] font-bold text-gray-400 mt-1 uppercase tracking-wider">
                      Products
                    </span>
                  </div>
                </div>

                <div className="flex-1 min-w-0 space-y-2.5">
                  {stockStatusDistribution.items.length > 0 ? (
                    stockStatusDistribution.items.map((item) => (
                      <div key={item.label} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="text-gray-700 font-medium truncate">{item.label}</span>
                        </div>
                        <div className="flex items-center gap-1 font-bold text-[#00234a] ml-2 flex-shrink-0">
                          <span>{item.count}</span>
                          <span className="text-gray-400 font-normal">({item.percentage}%)</span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-gray-400">No inventory products found</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Category-wise Stock Mapping (~38%) */}
          <div className="w-full lg:w-[38%] bg-white hover:border-[#FF7900]/40 rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_25px_-5px_rgba(255,121,0,0.12)] transition-all duration-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <Layers size={18} className="text-[#FF7900]" />
                  <h3 className="text-sm font-bold text-[#00234a]">Category-wise Stock Mapping</h3>
                </div>
                <button
                  type="button"
                  onClick={() => navigate("/rsm/inventory")}
                  className="text-xs font-bold text-[#FF7900] hover:text-[#e06b00] flex items-center gap-1 cursor-pointer"
                >
                  <span>Explore</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              <div className="mt-3 space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {inventoryStats.categorySummary.length > 0 ? (
                  inventoryStats.categorySummary.map((cat) => {
                    const availPct =
                      cat.physicalStock > 0
                        ? Math.min(100, Math.round((cat.availableStock / cat.physicalStock) * 100))
                        : 0;
                    return (
                      <div
                        key={cat.categoryName}
                        onClick={() => navigate("/rsm/inventory")}
                        className="rounded-xl border border-gray-100 bg-slate-50/60 hover:bg-orange-50/40 hover:border-[#FF7900]/30 p-3 transition cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-xs font-bold text-[#00234a] truncate">
                              {cat.categoryName}
                            </span>
                            <span className="rounded-full bg-white border border-gray-200 px-2 py-0.5 text-[10px] font-semibold text-gray-600">
                              {cat.productCount} Items
                            </span>
                          </div>
                          {canViewPurchasePrice && (
                            <span className="text-xs font-bold text-[#00234a] whitespace-nowrap">
                              {formatCurrency(cat.stockValue)}
                            </span>
                          )}
                        </div>

                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#FF7900] to-[#10B981]"
                            style={{ width: `${availPct}%` }}
                          />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
                          <span className="text-[#00234a]">Physical: {cat.physicalStock}</span>
                          <span className="text-emerald-700">Available: {cat.availableStock}</span>
                          <span className="text-amber-700">Reserved: {cat.reservedStock}</span>
                          <span className="text-sky-700">Incoming: {cat.incomingStock}</span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-10 text-center text-xs text-gray-400">
                    <Layers size={24} className="mx-auto text-gray-300 mb-2" />
                    No category stock summary available.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Card 3: Stock Alerts & Recent Movements (~34%) */}
          <div className="w-full lg:w-[34%] bg-white hover:border-[#3B82F6]/40 rounded-2xl border border-gray-100 p-5 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_10px_25px_-5px_rgba(59,130,246,0.12)] transition-all duration-300 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 gap-2">
                <div className="flex items-center gap-2">
                  <ArrowDownUp size={18} className="text-[#FF7900]" />
                  <h3 className="text-sm font-bold text-[#00234a]">
                    {inventoryFeedTab === "alerts" ? "Low & Out Stock" : "Recent Movements"}
                  </h3>
                </div>

                <div className="flex items-center rounded-lg border border-gray-200 bg-gray-50 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setInventoryFeedTab("alerts")}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      inventoryFeedTab === "alerts"
                        ? "bg-[#FF7900] text-white shadow-2xs"
                        : "text-gray-600 hover:text-[#00234a]"
                    }`}
                  >
                    Stock Watch
                  </button>
                  <button
                    type="button"
                    onClick={() => setInventoryFeedTab("logs")}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      inventoryFeedTab === "logs"
                        ? "bg-[#FF7900] text-white shadow-2xs"
                        : "text-gray-600 hover:text-[#00234a]"
                    }`}
                  >
                    In/Out Logs
                  </button>
                </div>
              </div>

              <div className="mt-3 space-y-2 max-h-60 overflow-y-auto pr-1">
                {inventoryFeedTab === "alerts" ? (
                  stockAlertProducts.length > 0 ? (
                    stockAlertProducts.map((p) => {
                      const isOut = p.stockStatus === "Out of Stock";
                      const isLow = p.stockStatus === "Low Stock";
                      return (
                        <div
                          key={p.productId}
                          onClick={() => navigate("/rsm/inventory")}
                          className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white hover:bg-[#F0F7FF] p-2.5 transition cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#00234a] truncate">
                              {p.productName}
                            </p>
                            <p className="text-[11px] text-gray-500 mt-0.5">
                              {p.itemCode}
                              {p.minStock != null ? ` · Min Alert: ${p.minStock}` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs font-bold text-[#00234a]">
                              Avail: {p.availableStock}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                isOut
                                  ? "border-rose-200 bg-rose-50 text-rose-700"
                                  : isLow
                                    ? "border-amber-200 bg-amber-50 text-amber-700"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {p.stockStatus}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="py-10 text-center text-xs text-gray-400">
                      <Boxes size={24} className="mx-auto text-gray-300 mb-2" />
                      No tracked stock items yet.
                    </div>
                  )
                ) : recentStockLogs.length > 0 ? (
                  recentStockLogs.map((log) => {
                    const delta = log.newStock - log.previousStock;
                    const signedQty =
                      delta > 0 ? `+${log.quantity}` : delta < 0 ? `-${log.quantity}` : String(log.quantity);
                    return (
                      <div
                        key={log.transactionId}
                        onClick={() => navigate("/rsm/inventory")}
                        className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-white hover:bg-[#F0F7FF] p-2.5 transition cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#00234a] truncate">
                            {log.productName}
                          </p>
                          <p className="text-[11px] text-gray-500 mt-0.5 truncate">
                            {log.transactionType} · {log.referenceNo || "Manual"}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span
                            className={`block text-xs font-bold ${
                              delta > 0
                                ? "text-emerald-700"
                                : delta < 0
                                  ? "text-rose-700"
                                  : "text-slate-600"
                            }`}
                          >
                            {signedQty}
                          </span>
                          <span className="text-[10px] text-gray-400">
                            {log.previousStock} &rarr; {log.newStock}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-10 text-center text-xs text-gray-400">
                    <ArrowDownUp size={24} className="mx-auto text-gray-300 mb-2" />
                    No stock movements in selected range.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RSMDashboard;
