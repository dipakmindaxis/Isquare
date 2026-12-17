import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import DataTable, { type TableColumn } from "react-data-table-component";
import {
  FaPlus,
  FaSearch,
  FaUsers,
  FaFileExcel,
  FaEye,
  FaEdit,
  FaTrash,
  FaFileInvoice,
  FaCheckCircle,
} from "react-icons/fa";
import {
  RefreshCw,
  FileText,
  Clock,
  Calendar,
  Filter,
  RotateCcw,
  X,
  AlertCircle,
  Building2,
  UserCheck,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import apiClient from "../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../API/apiConfig";
import { getEnquiries, getEnquiryById, deleteEnquiry } from "./Services/EnquiryService";
import { getActiveQuotationStatuses } from "../../../Quotation/services/quotationStatusService";
import {
  getEnquiryStatuses,
  getBdeUsers,
} from "./Services/EnquiryMasterDataService";
import { getCustomers } from "../Customer/Services/CustomerService";
import {
  getDirectors,
  getEmployees,
} from "../Customer/Services/CustomerMasterDataService";
import type { Customer } from "../Customer/Types/CustomerTypes";
import type { DirectorItem } from "../Customer/Types/CustomerTypes";
import type { EnquiryDto, MasterItem } from "./Types/EnquiryTypes";
import AddEnquiryModal from "./Components/AddEnquiryModal";
import SearchableSelect from "../../../../Components/Common/SearchableSelect";

// TODO: Import your View and Edit components once created
import EditEnquiryModal from "./Components/EditEnquiryModal";
 import ViewEnquiryModal from "./Components/ViewEnquiryModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { exportToExcel } from "../../../../Utils/exportToExcel";
import { listingTableStyles } from "../../../../Components/Common/listingTableStyles";

interface RawQuotationLookupItem {
  enquiryId?: number;
  EnquiryId?: number;
  quotationId?: number;
  QuotationId?: number;
  quotationNumber?: string;
  QuotationNumber?: string;
  revisionNumber?: number;
  RevisionNumber?: number;
  status?: string;
  Status?: string;
  isDeleted?: boolean;
  IsDeleted?: boolean;
}

interface WrappedQuotationsResponse {
  data?: RawQuotationLookupItem[];
}

const customTableStyles = listingTableStyles;
const actionButtonStyles = {
  base: "p-2 rounded-lg transition-all duration-200 flex items-center justify-center shadow-sm hover:shadow",
  view: "bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white",
  edit: "bg-amber-50 text-amber-600 hover:bg-amber-600 hover:text-white",
  delete: "bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white",
};

type QuickFilterType = "ALL" | "PENDING" | "IN_PROCESS" | "LAST_3_MONTHS" | "COMPLETED";

const COMPLETED_STATUS_KEYWORDS = [
  "completed",
  "complete",
  "closed",
  "won",
  "converted",
  "done",
  "order received",
  "approved",
];

const IN_PROCESS_STATUS_KEYWORDS = [
  "in process",
  "in-process",
  "in progress",
  "in-progress",
  "processing",
];

const getEnquiryRecordDate = (e: EnquiryDto): Date | null => {
  const raw = e.enquiryDate || e.createdDate;
  if (!raw) return null;
  const d = new Date(raw);
  return isNaN(d.getTime()) ? null : d;
};

const isWithinLastMonths = (e: EnquiryDto, months: number): boolean => {
  if (!months || months <= 0) return true;
  const d = getEnquiryRecordDate(e);
  if (!d) return false;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setMonth(cutoff.getMonth() - months);
  return d >= cutoff;
};

const isWithinLastDays = (e: EnquiryDto, days: number): boolean => {
  if (!days || days <= 0) return true;
  const d = getEnquiryRecordDate(e);
  if (!d) return false;
  const cutoff = new Date();
  cutoff.setHours(0, 0, 0, 0);
  cutoff.setDate(cutoff.getDate() - days);
  return d >= cutoff;
};

const isWithinCalendarPeriod = (
  e: EnquiryDto,
  period: "daily" | "weekly" | "monthly" | "yearly"
): boolean => {
  const d = getEnquiryRecordDate(e);
  if (!d) return false;
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (period === "daily") {
    return d >= startOfToday;
  }
  if (period === "weekly") {
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfWeek.getDate() - 6);
    return d >= startOfWeek;
  }
  if (period === "monthly") {
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    return d >= startOfMonth;
  }
  if (period === "yearly") {
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    return d >= startOfYear;
  }
  return true;
};

const isInProcessEnquiry = (e: EnquiryDto): boolean => {
  const statusText = (e.enquiryStatusName || "").trim().toLowerCase();
  const stageText = (e.enquiryStageName || "").trim().toLowerCase();
  return IN_PROCESS_STATUS_KEYWORDS.some(
    (kw) => statusText.includes(kw) || stageText.includes(kw)
  );
};

const isCompletedEnquiry = (e: EnquiryDto): boolean => {
  const statusText = (e.enquiryStatusName || "").trim().toLowerCase();
  const stageText = (e.enquiryStageName || "").trim().toLowerCase();
  return COMPLETED_STATUS_KEYWORDS.some(
    (kw) => statusText.includes(kw) || stageText.includes(kw)
  );
};

const isPendingEnquiry = (e: EnquiryDto): boolean => {
  const statusText = (e.enquiryStatusName || "").trim().toLowerCase();
  const stageText = (e.enquiryStageName || "").trim().toLowerCase();
  return statusText.includes("pending") || stageText.includes("pending");
};

const EnquiryMaster: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [enquiries, setEnquiries] = useState<EnquiryDto[]>([]);
  const [companyNameMap, setCompanyNameMap] = useState<Record<number, string>>({});
  const [customerDirectorMap, setCustomerDirectorMap] = useState<
    Record<number, { directorId?: number; directorName?: string }>
  >({});
  const [statusOptions, setStatusOptions] = useState<MasterItem[]>([]);
  const [customerOptions, setCustomerOptions] = useState<{ id: number; name: string }[]>([]);
  const [directorOptions, setDirectorOptions] = useState<{ key: string; id?: number; name: string }[]>([]);
  const [salesUserOptions, setSalesUserOptions] = useState<
    { key: string; id?: number; name: string; directorKey?: string; directorId?: number }[]
  >([]);
  const [enquiryQuotationStatuses, setEnquiryQuotationStatuses] = useState<Record<number, string[]>>({});
  const [quotationStatusOptions, setQuotationStatusOptions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Filter States
  const [filterText, setFilterText] = useState("");
  const [quickFilter, setQuickFilter] = useState<QuickFilterType>("ALL");
  const [periodPreset, setPeriodPreset] = useState<string>("");
  const [customMonths, setCustomMonths] = useState<string>("");
  const [customDays, setCustomDays] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [dateError, setDateError] = useState<string | null>(null);
  const [selectedEnquiryStatus, setSelectedEnquiryStatus] = useState<string>("");
  const [selectedQuotationStatus, setSelectedQuotationStatus] = useState<string>("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [selectedDirector, setSelectedDirector] = useState<string>("");
  const [selectedSalesUser, setSelectedSalesUser] = useState<string>("");
  const [isFiltersExpanded, setIsFiltersExpanded] = useState(false);
  const [resetPaginationToggle, setResetPaginationToggle] = useState(false);

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Selection States
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<number | null>(null);
  const [enquiryToDelete, setEnquiryToDelete] = useState<{
    id: number;
    number: string;
  } | null>(null);

  const fetchEnquiries = async () => {
    setIsLoading(true);
    try {
      const [
        data,
        custList,
        statusesRes,
        bdesRes,
        directorsRes,
        employeesRes,
        quotationsRes,
        quotationStatusesRes,
      ] = await Promise.all([
        getEnquiries(),
        getCustomers().catch(() => []),
        getEnquiryStatuses().catch(() => []),
        getBdeUsers().catch(() => []),
        getDirectors().catch(() => []),
        getEmployees().catch(() => []),
        apiClient
          .get<RawQuotationLookupItem[] | WrappedQuotationsResponse>(API_ENDPOINTS.Quotations)
          .catch(() => ({ data: [] as RawQuotationLookupItem[] })),
        getActiveQuotationStatuses().catch(() => []),
      ]);

      const enquiryList = Array.isArray(data) ? data : [];
      setEnquiries(enquiryList);

      // Build Customer / Company Name & Director lookup & dropdown options dynamically
      const map: Record<number, string> = {};
      const custDirMap: Record<number, { directorId?: number; directorName?: string }> = {};
      const custMap = new Map<number, string>();
      (custList || []).forEach((c: Customer) => {
        const cid = Number(c.customerId || c.companyId || 0);
        const cName = (c.companyName || c.customerName || "").trim();
        if (cid > 0 && cName) {
          map[cid] = cName;
          custMap.set(cid, cName);
        }
        if (cid > 0 && (c.directorId || c.directorName?.trim())) {
          custDirMap[cid] = {
            directorId: c.directorId && c.directorId > 0 ? c.directorId : undefined,
            directorName: c.directorName?.trim() || undefined,
          };
        }
      });
      enquiryList.forEach((e) => {
        if (e.customerId > 0 && !custMap.has(e.customerId) && e.customerName?.trim()) {
          custMap.set(e.customerId, e.customerName.trim());
        }
      });
      setCompanyNameMap(map);
      setCustomerDirectorMap(custDirMap);
      setCustomerOptions(
        Array.from(custMap.entries())
          .map(([id, name]) => ({ id, name }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );

      // Build Enquiry Status dropdown options dynamically
      const statusMap = new Map<string, MasterItem>();
      (statusesRes || []).forEach((s) => {
        if (s.name) statusMap.set(s.name.toLowerCase(), s);
      });
      enquiryList.forEach((e) => {
        const sName = (e.enquiryStatusName || "").trim();
        if (sName && !statusMap.has(sName.toLowerCase())) {
          statusMap.set(sName.toLowerCase(), {
            id: e.enquiryStatusId || 0,
            name: sName,
          });
        }
      });
      setStatusOptions(
        Array.from(statusMap.values()).sort((a, b) => a.name.localeCompare(b.name))
      );

      // Build Director & Sales User hierarchy dynamically (Employee ID is authoritative)
      const dirMap = new Map<string, { key: string; id?: number; name: string }>();
      const addDirector = (id?: number | null, name?: string | null, preferId = false) => {
        const clean = (name || "").trim();
        if (!clean || clean === "-") return;
        const key = clean.toLowerCase();
        if (!dirMap.has(key)) {
          dirMap.set(key, { key, id: id && id > 0 ? id : undefined, name: clean });
        } else if (id && id > 0 && (preferId || !dirMap.get(key)!.id)) {
          dirMap.get(key)!.id = id;
        }
      };

      (directorsRes || [])
        .filter((d: DirectorItem) => d.isActive)
        .forEach((d: DirectorItem) =>
          addDirector(
            Number(d.directorId || 0) || undefined,
            d.directorName
          )
        );
      (employeesRes || []).forEach((emp) => {
        if ((emp.designation || "").toLowerCase().includes("director")) {
          addDirector(emp.id, emp.fullName, true);
        }
      });
      setDirectorOptions(
        Array.from(dirMap.values()).sort((a, b) => a.name.localeCompare(b.name))
      );

      const suMap = new Map<
        string,
        { key: string; id?: number; name: string; directorKey?: string; directorId?: number }
      >();
      const addSalesUser = (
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

      (employeesRes || []).forEach((emp) => {
        addSalesUser(emp.id, emp.fullName, emp.reportingTo, emp.reportingToName);
      });
      (bdesRes || []).forEach((b: MasterItem) => addSalesUser(b.id, b.name));
      enquiryList.forEach((e) => {
        addSalesUser(e.bdeUserId, e.bdeUserName, e.salesManagerId, e.salesManagerName);
      });
      setSalesUserOptions(
        Array.from(suMap.values()).sort((a, b) => a.name.localeCompare(b.name))
      );

      // Build Enquiry -> Quotation Status lookup (deduplicated by latest revision per QuotationNumber)
      const qData = quotationsRes?.data;
      const rawQuotations: RawQuotationLookupItem[] = Array.isArray(qData)
        ? qData
        : Array.isArray(qData?.data)
          ? qData.data
          : [];
      const latestQuotationMap = new Map<string, RawQuotationLookupItem>();
      rawQuotations.forEach((q) => {
        if (q.isDeleted || q.IsDeleted) return;
        const qNum = String(q.quotationNumber ?? q.QuotationNumber ?? "").trim().toUpperCase();
        const qId = Number(q.quotationId ?? q.QuotationId ?? 0);
        const rev = Number(q.revisionNumber ?? q.RevisionNumber ?? 0);
        const groupKey = qNum || `ID-${qId}`;
        const existing = latestQuotationMap.get(groupKey);
        if (
          !existing ||
          rev > Number(existing.revisionNumber ?? existing.RevisionNumber ?? 0) ||
          (rev === Number(existing.revisionNumber ?? existing.RevisionNumber ?? 0) &&
            qId > Number(existing.quotationId ?? existing.QuotationId ?? 0))
        ) {
          latestQuotationMap.set(groupKey, q);
        }
      });

      const eqStatusMap: Record<number, string[]> = {};
      const discoveredStatuses = new Set<string>(
        (quotationStatusesRes || [])
          .map((s) => s.quotationStatusName.trim())
          .filter(Boolean),
      );
      latestQuotationMap.forEach((q) => {
        const eid = Number(q.enquiryId ?? q.EnquiryId ?? 0);
        const st = String(q.status ?? q.Status ?? "").trim();
        if (eid > 0 && st) {
          if (!eqStatusMap[eid]) eqStatusMap[eid] = [];
          if (!eqStatusMap[eid].some((x) => x.toLowerCase() === st.toLowerCase())) {
            eqStatusMap[eid].push(st);
          }
        }
      });
      setEnquiryQuotationStatuses(eqStatusMap);
      setQuotationStatusOptions(Array.from(discoveredStatuses));
    } catch (error) {
      toast.error("Failed to load enquiries.");
      setEnquiries([]);
    } finally {
      setIsLoading(false);
    }
  };

  const getDisplayCompanyName = (row: EnquiryDto) =>
    (row.customerId && companyNameMap[row.customerId]) || row.customerName || "-";

  useEffect(() => {
    fetchEnquiries();
  }, []);

  useEffect(() => {
    const enquiryIdParam = searchParams.get("enquiryId");
    if (!enquiryIdParam) return;

    const targetId = Number(enquiryIdParam);
    if (!Number.isInteger(targetId) || targetId <= 0) return;

    let cancelled = false;
    getEnquiryById(targetId)
      .then((item) => {
        if (cancelled) return;
        if (item && item.enquiryId > 0) {
          setSelectedEnquiryId(item.enquiryId);
          setIsViewModalOpen(true);
        } else {
          toast.error("Enquiry not found or has been deleted.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Enquiry not found or you do not have access.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete("enquiryId");
          setSearchParams(nextParams, { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams]);

  const validateDates = (from: string, to: string): boolean => {
    if (from && to) {
      const f = new Date(from);
      const t = new Date(to);
      if (f > t) {
        setDateError("From Date cannot be later than To Date.");
        return false;
      }
    }
    setDateError(null);
    return true;
  };

  const handleFromDateChange = (val: string) => {
    setFromDate(val);
    validateDates(val, toDate);
    setResetPaginationToggle((p) => !p);
  };

  const handleToDateChange = (val: string) => {
    setToDate(val);
    validateDates(fromDate, val);
    setResetPaginationToggle((p) => !p);
  };

  const handleQuickFilterSelect = (qf: QuickFilterType) => {
    setQuickFilter(qf);
    if (qf === "LAST_3_MONTHS") {
      setPeriodPreset("3");
    } else if (periodPreset === "3" && qf === "ALL") {
      setPeriodPreset("");
    }
    setResetPaginationToggle((p) => !p);
  };

  const handleResetFilters = () => {
    setFilterText("");
    setQuickFilter("ALL");
    setPeriodPreset("");
    setCustomMonths("");
    setCustomDays("");
    setFromDate("");
    setToDate("");
    setDateError(null);
    setSelectedEnquiryStatus("");
    setSelectedQuotationStatus("");
    setSelectedCustomerId("");
    setSelectedDirector("");
    setSelectedSalesUser("");
    setResetPaginationToggle((p) => !p);
  };

  const hasActiveFilters = Boolean(
    filterText.trim() ||
      quickFilter !== "ALL" ||
      periodPreset ||
      customMonths ||
      customDays ||
      fromDate ||
      toDate ||
      selectedEnquiryStatus ||
      selectedQuotationStatus ||
      selectedCustomerId ||
      selectedDirector ||
      selectedSalesUser
  );

  const selectedDirectorObj = useMemo(
    () =>
      directorOptions.find((d) =>
        d.id ? String(d.id) === selectedDirector : d.key === selectedDirector
      ) || null,
    [directorOptions, selectedDirector]
  );

  const filteredSalesUserOptions = useMemo(() => {
    if (!selectedDirector) return salesUserOptions;
    return salesUserOptions.filter((u) => {
      if (
        selectedDirectorObj?.id &&
        u.directorId &&
        u.directorId === selectedDirectorObj.id
      ) {
        return true;
      }
      if (selectedDirectorObj?.key && u.directorKey === selectedDirectorObj.key) {
        return true;
      }
      return false;
    });
  }, [salesUserOptions, selectedDirector, selectedDirectorObj]);

  const activePeriodFilter = useMemo(() => {
    if (
      periodPreset === "daily" ||
      periodPreset === "weekly" ||
      periodPreset === "monthly" ||
      periodPreset === "yearly"
    ) {
      return {
        unit: "calendar" as const,
        period: periodPreset as "daily" | "weekly" | "monthly" | "yearly",
      };
    }
    if (periodPreset === "custom_days") {
      const n = Number(customDays);
      return Number.isFinite(n) && n > 0 ? { unit: "days" as const, value: n } : null;
    }
    if (periodPreset.endsWith("d")) {
      const n = Number(periodPreset.slice(0, -1));
      return Number.isFinite(n) && n > 0 ? { unit: "days" as const, value: n } : null;
    }
    if (periodPreset === "custom") {
      const n = Number(customMonths);
      return Number.isFinite(n) && n > 0 ? { unit: "months" as const, value: n } : null;
    }
    if (periodPreset) {
      const n = Number(periodPreset);
      return Number.isFinite(n) && n > 0 ? { unit: "months" as const, value: n } : null;
    }
    if (quickFilter === "LAST_3_MONTHS") return { unit: "months" as const, value: 3 };
    return null;
  }, [periodPreset, customMonths, customDays, quickFilter]);

  const resolveEnquiryDirectorInfo = (
    e: EnquiryDto,
  ): { id?: number; name: string } => {
    if (e.directorId && e.directorId > 0) {
      const dirObj = directorOptions.find((d) => d.id === e.directorId);
      return {
        id: e.directorId,
        name: e.directorName?.trim() || dirObj?.name || "-",
      };
    }
    if (e.directorName && e.directorName.trim() && e.directorName.trim() !== "-") {
      const dirKey = e.directorName.trim().toLowerCase();
      const dirObj = directorOptions.find((d) => d.key === dirKey);
      return {
        id: dirObj?.id,
        name: e.directorName.trim(),
      };
    }

    const smName = (e.salesManagerName || "").trim();
    const smValid = Boolean(smName && smName !== "-");
    const smIsDirector =
      (smValid &&
        directorOptions.some((d) => d.key === smName.toLowerCase())) ||
      Boolean(
        e.salesManagerId &&
          directorOptions.some((d) => d.id === e.salesManagerId)
      );
    if (smIsDirector) {
      return {
        id: e.salesManagerId && e.salesManagerId > 0 ? e.salesManagerId : undefined,
        name: smValid
          ? smName
          : directorOptions.find((d) => d.id === e.salesManagerId)?.name || "-",
      };
    }

    const custDir = customerDirectorMap[e.customerId];
    if (custDir && (custDir.directorName || custDir.directorId)) {
      const dirObj = directorOptions.find(
        (d) =>
          (custDir.directorName &&
            d.key === custDir.directorName.toLowerCase()) ||
          (custDir.directorId && d.id === custDir.directorId)
      );
      return {
        id: custDir.directorId ?? dirObj?.id,
        name: custDir.directorName || dirObj?.name || "-",
      };
    }

    const bdeKey = (e.bdeUserName || "").trim().toLowerCase();
    const suEntry = salesUserOptions.find(
      (u) => (bdeKey && u.key === bdeKey) || (e.bdeUserId && u.id === e.bdeUserId),
    );
    if (suEntry?.directorKey || suEntry?.directorId) {
      const dirObj = directorOptions.find(
        (d) =>
          (suEntry.directorKey && d.key === suEntry.directorKey) ||
          (suEntry.directorId && d.id === suEntry.directorId)
      );
      return {
        id: suEntry.directorId ?? dirObj?.id,
        name: dirObj?.name || suEntry.directorKey || "-",
      };
    }

    if (smValid) {
      return {
        id: e.salesManagerId && e.salesManagerId > 0 ? e.salesManagerId : undefined,
        name: smName,
      };
    }
    return { name: "-" };
  };

  const resolveEnquiryDirectorName = (e: EnquiryDto): string =>
    resolveEnquiryDirectorInfo(e).name;

  const filteredEnquiries = useMemo(() => {
    if (dateError) return [];

    const search = filterText.trim().toLowerCase();
    const fromBoundary = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    const toBoundary = toDate ? new Date(`${toDate}T23:59:59.999`) : null;

    return enquiries.filter((e) => {
      const companyDisplay = (e.customerId && companyNameMap[e.customerId]) || e.customerName || "";

      const matchesSearch =
        !search ||
        (e.enquiryNumber || "").toLowerCase().includes(search) ||
        companyDisplay.toLowerCase().includes(search) ||
        (e.customerName || "").toLowerCase().includes(search) ||
        (e.requirementSubject || "").toLowerCase().includes(search) ||
        (e.enquiryStatusName || "").toLowerCase().includes(search) ||
        (e.salesManagerName || "").toLowerCase().includes(search) ||
        (e.bdeUserName || "").toLowerCase().includes(search);

      const matchesQuickFilter =
        quickFilter === "ALL" ||
        (quickFilter === "PENDING" && isPendingEnquiry(e)) ||
        (quickFilter === "IN_PROCESS" && isInProcessEnquiry(e)) ||
        (quickFilter === "COMPLETED" && isCompletedEnquiry(e)) ||
        (quickFilter === "LAST_3_MONTHS" && isWithinLastMonths(e, 3));

      const matchesPeriod =
        !activePeriodFilter ||
        (activePeriodFilter.unit === "calendar"
          ? isWithinCalendarPeriod(e, activePeriodFilter.period)
          : activePeriodFilter.unit === "days"
            ? isWithinLastDays(e, activePeriodFilter.value)
            : isWithinLastMonths(e, activePeriodFilter.value));

      let matchesDateRange = true;
      if (fromBoundary || toBoundary) {
        const recDate = getEnquiryRecordDate(e);
        if (!recDate) {
          matchesDateRange = false;
        } else {
          if (fromBoundary && recDate < fromBoundary) matchesDateRange = false;
          if (toBoundary && recDate > toBoundary) matchesDateRange = false;
        }
      }

      const matchesStatus =
        !selectedEnquiryStatus ||
        (e.enquiryStatusName || "").trim().toLowerCase() ===
          selectedEnquiryStatus.trim().toLowerCase();

      const linkedQuotationStatuses = enquiryQuotationStatuses[e.enquiryId] || [];
      const matchesQuotationStatus =
        !selectedQuotationStatus ||
        (selectedQuotationStatus === "NOT_QUOTED"
          ? linkedQuotationStatuses.length === 0
          : linkedQuotationStatuses.some(
              (qs) => qs.trim().toLowerCase() === selectedQuotationStatus.trim().toLowerCase()
            ));

      const matchesCustomer =
        !selectedCustomerId || String(e.customerId) === selectedCustomerId;

      const matchesDirector = (() => {
        if (!selectedDirector) return true;
        const targetDirId = selectedDirectorObj?.id;
        const targetDirKey = selectedDirectorObj?.key || selectedDirector.toLowerCase();
        const dirInfo = resolveEnquiryDirectorInfo(e);
        if (dirInfo.id && targetDirId) {
          return dirInfo.id === targetDirId;
        }
        if (dirInfo.name && dirInfo.name !== "-") {
          return dirInfo.name.trim().toLowerCase() === targetDirKey;
        }
        return false;
      })();

      const matchesSalesUser =
        !selectedSalesUser ||
        (e.bdeUserName || "").trim().toLowerCase() === selectedSalesUser ||
        (e.salesManagerName || "").trim().toLowerCase() === selectedSalesUser;

      return (
        matchesSearch &&
        matchesQuickFilter &&
        matchesPeriod &&
        matchesDateRange &&
        matchesStatus &&
        matchesQuotationStatus &&
        matchesCustomer &&
        matchesDirector &&
        matchesSalesUser
      );
    });
  }, [
    enquiries,
    companyNameMap,
    filterText,
    quickFilter,
    activePeriodFilter,
    fromDate,
    toDate,
    dateError,
    selectedEnquiryStatus,
    selectedQuotationStatus,
    enquiryQuotationStatuses,
    selectedCustomerId,
    selectedDirector,
    selectedDirectorObj,
    directorOptions,
    customerDirectorMap,
    salesUserOptions,
    selectedSalesUser,
  ]);

  // Analytics / Statistics (computed dynamically from loaded enquiries)
  const stats = useMemo(() => {
    const total = enquiries.length;
    const pending = enquiries.filter((e) => isPendingEnquiry(e)).length;
    const last3Months = enquiries.filter((e) => isWithinLastMonths(e, 3)).length;
    const completed = enquiries.filter((e) => isCompletedEnquiry(e)).length;
    return { total, pending, last3Months, completed };
  }, [enquiries]);

  const handleDeleteRequest = (enquiry: EnquiryDto) => {
    setEnquiryToDelete({
      id: enquiry.enquiryId,
      number: enquiry.enquiryNumber,
    });
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!enquiryToDelete) return;
    try {
      await deleteEnquiry(enquiryToDelete.id);
      toast.success(`Enquiry "${enquiryToDelete.number}" deleted successfully.`);
      fetchEnquiries();
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete enquiry.");
    } finally {
      setIsDeleteModalOpen(false);
      setEnquiryToDelete(null);
    }
  };

  const handleExportClick = () => {
    if (filteredEnquiries.length === 0) {
      toast.warning("No enquiry data available to export.");
      return;
    }
    const dataToExport = filteredEnquiries.map((e) => ({
      "Enquiry No": e.enquiryNumber || "-",
      "Date": e.enquiryDate ? e.enquiryDate.substring(0, 10) : "-",
      "Company Name": getDisplayCompanyName(e),
      "Director Name": resolveEnquiryDirectorName(e),
      "Sales Executive": e.bdeUserName || "-",
      "Subject": e.requirementSubject || "-",
      "Value": e.expectedOrderValue || 0,
      "Status": e.enquiryStatusName || "-",
      "Stage": e.enquiryStageName || "-",
    }));
    exportToExcel(dataToExport, `Enquiries_Export_${new Date().toISOString().slice(0, 10)}`, "Enquiries");
  };

  const columns: TableColumn<EnquiryDto>[] = [
    {
      name: "Sr. No.",
      cell: (_row, index) => (index ?? 0) + 1,
      width: "70px",
    },
    {
      name: "Enquiry No.",
      selector: (row) => row.enquiryNumber,
      sortable: true,
      width: "140px",
    },
    {
      name: "Date",
      selector: (row) => row.enquiryDate?.substring(0, 10),
      sortable: true,
      width: "110px",
    },
    {
      name: "Company Name",
      selector: (row) => getDisplayCompanyName(row),
      cell: (row) => (
        <div className="py-2">
          <p className="font-semibold text-gray-900 leading-tight">
            {getDisplayCompanyName(row)}
          </p>
          <p className="text-xs text-gray-500 mt-0.5">{row.requirementSubject}</p>
        </div>
      ),
      sortable: true,
      grow: 2,
    },
    {
      name: "Status / Stage",
      cell: (row) => (
        <div className="text-sm py-1">
          <p className="font-semibold text-gray-800">{row.enquiryStatusName || "-"}</p>
          <p className="text-gray-500">{row.enquiryStageName || "-"}</p>
        </div>
      ),
      sortable: true,
      width: "140px",
    },
    {
      name: "Value",
      selector: (row) => row.expectedOrderValue || 0,
      cell: (row) => (
        <span className="font-medium text-gray-700">
          {row.expectedOrderValue ? `₹${row.expectedOrderValue.toLocaleString()}` : "-"}
        </span>
      ),
      sortable: true,
      right: true,
      width: "120px",
    },
    {
      name: "Actions",
      cell: (row) => (
        <div className="flex justify-center items-center gap-3 w-full">
          <button
            type="button"
            onClick={() => {
              setSelectedEnquiryId(row.enquiryId);
              setIsViewModalOpen(true);
            }}
            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
            title="View Enquiry"
          >
            <FaEye size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedEnquiryId(row.enquiryId);
              setIsEditModalOpen(true);
            }}
            className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
            title="Edit Enquiry"
          >
            <FaEdit size={16} />
          </button>
          <button
            type="button"
            onClick={() => handleDeleteRequest(row)}
            className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
            title="Delete Enquiry"
          >
            <FaTrash size={16} />
          </button>
        </div>
      ),
      width: "130px",
    },
  ];

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-full space-y-6">
      <div className="w-full">
        {isAddModalOpen ? (
          <AddEnquiryModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            onSuccess={() => {
              setIsAddModalOpen(false);
              fetchEnquiries();
            }}
          />
        ) : isEditModalOpen && selectedEnquiryId ? (
          <EditEnquiryModal
            isOpen={isEditModalOpen}
            enquiryId={selectedEnquiryId}
            onClose={() => {
              setIsEditModalOpen(false);
              setSelectedEnquiryId(null);
            }}
            onSuccess={() => {
              setIsEditModalOpen(false);
              setSelectedEnquiryId(null);
              fetchEnquiries();
            }}
          />
        ) : (
          <div className="space-y-6">
            
            {/* Listing Sub-Header Actions */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
                  Enquiries
                </h2>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={fetchEnquiries}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw size={15} className={isLoading ? "animate-spin" : ""} />
                  <span>Refresh</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportClick}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
                >
                  <FaFileExcel className="text-emerald-600 text-sm" />
                  <span>Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(true)}
                  className="rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2"
                >
                  <FaPlus size={12} />
                  <span>Create New</span>
                </button>
              </div>
            </div>

            {/* Analytics / Summary Cards (Clickable to Filter) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => handleQuickFilterSelect("ALL")}
                className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${
                  quickFilter === "ALL"
                    ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
                    : "border-gray-100"
                }`}
              >
                <div className="p-3 bg-blue-50 text-blue-600 rounded-xl shrink-0">
                  <FaFileInvoice size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
                    Total Enquiries
                  </p>
                  <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFilterSelect("PENDING")}
                className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${
                  quickFilter === "PENDING"
                    ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
                    : "border-gray-100"
                }`}
              >
                <div className="p-3 bg-amber-50 text-amber-600 rounded-xl shrink-0">
                  <Clock size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
                    Pending Enquiries
                  </p>
                  <p className="text-2xl font-bold text-amber-600">{stats.pending}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFilterSelect("LAST_3_MONTHS")}
                className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${
                  quickFilter === "LAST_3_MONTHS"
                    ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
                    : "border-gray-100"
                }`}
              >
                <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
                  <Calendar size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
                    Last 3 Months Enquiries
                  </p>
                  <p className="text-2xl font-bold text-indigo-600">{stats.last3Months}</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleQuickFilterSelect("COMPLETED")}
                className={`bg-white p-4 rounded-xl border shadow-sm flex items-center gap-3 sm:gap-4 text-left transition cursor-pointer hover:shadow-md ${
                  quickFilter === "COMPLETED"
                    ? "border-[#FF7900] ring-1 ring-[#FF7900]/30 bg-orange-50/20"
                    : "border-gray-100"
                }`}
              >
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl shrink-0">
                  <FaCheckCircle size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-gray-400 tracking-wider truncate">
                    Completed Enquiries
                  </p>
                  <p className="text-2xl font-bold text-emerald-600">{stats.completed}</p>
                </div>
              </button>
            </div>

            {/* Filter & Search Bar (Audit Log Reference Style) */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-3 sm:p-4 space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (validateDates(fromDate, toDate)) {
                    setResetPaginationToggle((p) => !p);
                  }
                }}
                className="space-y-3"
              >
                <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 sm:gap-4">
                  {/* Main Search Input */}
                  <div className="relative w-full lg:w-80 xl:w-96">
                    <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs pointer-events-none" />
                    <input
                      type="text"
                      value={filterText}
                      onChange={(e) => {
                        setFilterText(e.target.value);
                        setResetPaginationToggle((p) => !p);
                      }}
                      placeholder="Search by number, company, subject, user..."
                      className="w-full pl-9 pr-8 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500]"
                    />
                    {filterText && (
                      <button
                        type="button"
                        onClick={() => {
                          setFilterText("");
                          setResetPaginationToggle((p) => !p);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Quick View Pills */}
                  <div className="flex items-center justify-between sm:justify-start gap-2 w-full lg:w-auto">
                    <span className="text-xs font-semibold text-gray-500 whitespace-nowrap">
                      View:
                    </span>
                    <div className="flex bg-gray-100 p-1 rounded-lg flex-1 sm:flex-initial overflow-x-auto">
                      {(
                        [
                          { id: "ALL", label: "All Enquiries" },
                          { id: "PENDING", label: "Pending" },
                          { id: "IN_PROCESS", label: "In Process" },
                          { id: "LAST_3_MONTHS", label: "Last 3 Months" },
                          { id: "COMPLETED", label: "Completed" },
                        ] as { id: QuickFilterType; label: string }[]
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleQuickFilterSelect(tab.id)}
                          className={`flex-1 sm:flex-initial px-3 py-1.5 sm:py-1 text-xs font-medium rounded-md transition-all text-center whitespace-nowrap cursor-pointer ${
                            quickFilter === tab.id
                              ? "bg-white text-[#FF8500] shadow-sm font-semibold"
                              : "text-gray-500 hover:text-gray-900"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Always-visible Director Filter matching Quotation Module */}
                  <div className="w-full sm:w-48 shrink-0">
                    <SearchableSelect
                      value={selectedDirector}
                      onChange={(selected) => {
                        const newDir = selected ? String(selected) : "";
                        setSelectedDirector(newDir);
                        if (newDir && selectedSalesUser) {
                          const dirObj = directorOptions.find((d) =>
                            d.id ? String(d.id) === newDir : d.key === newDir
                          );
                          const suStillValid = salesUserOptions.some(
                            (u) =>
                              u.key === selectedSalesUser &&
                              ((dirObj?.id && u.directorId === dirObj.id) ||
                                (dirObj?.key && u.directorKey === dirObj.key))
                          );
                          if (!suStillValid) setSelectedSalesUser("");
                        }
                        setResetPaginationToggle((p) => !p);
                      }}
                      options={directorOptions.map((d) => ({
                        value: d.id ? String(d.id) : d.key,
                        label: d.name,
                      }))}
                      placeholder="All Directors"
                      minHeight="38px"
                      className="text-sm text-slate-700"
                    />
                  </div>

                  {/* Action Buttons: Filters Toggle, Reset */}
                  <div className="flex items-center gap-2 self-end lg:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsFiltersExpanded((prev) => !prev)}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-semibold transition cursor-pointer ${
                        isFiltersExpanded || hasActiveFilters
                          ? "border-[#FF7900] bg-orange-50 text-[#FF7900]"
                          : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 shadow-sm"
                      }`}
                      title="Toggle advanced filters"
                    >
                      <Filter className="w-3.5 h-3.5" />
                      <span>Filters</span>
                      {hasActiveFilters && (
                        <span className="w-2 h-2 rounded-full bg-[#FF7900]" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleResetFilters}
                      disabled={isLoading}
                      title="Reset all filters"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-gray-600 font-semibold text-sm shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-gray-500" />
                      <span>Reset</span>
                    </button>
                  </div>
                </div>

                {/* Date Validation Alert */}
                {dateError && (
                  <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{dateError}</span>
                  </div>
                )}

                {/* Collapsible Advanced Filter Drawer */}
                {isFiltersExpanded && (
                  <div className="pt-3 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {/* Flexible Months / Calendar Period */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-gray-400" />
                        <span>Time Period</span>
                      </label>
                      <SearchableSelect
                        value={periodPreset}
                        onChange={(selected) => {
                          const val = selected ? String(selected) : "";
                          setPeriodPreset(val);
                          if (val !== "custom") setCustomMonths("");
                          if (val !== "custom_days") setCustomDays("");
                          setResetPaginationToggle((p) => !p);
                        }}
                        options={[
                          { value: "daily", label: "Daily (Today)" },
                          { value: "weekly", label: "Weekly (Last 7 Days)" },
                          { value: "monthly", label: "Monthly (This Month)" },
                          { value: "yearly", label: "Yearly (This Year)" },
                          { value: "2d", label: "Last 2 Days" },
                          { value: "7d", label: "Last 7 Days" },
                          { value: "15d", label: "Last 15 Days" },
                          { value: "30d", label: "Last 30 Days" },
                          { value: "2", label: "Last 2 Months" },
                          { value: "3", label: "Last 3 Months" },
                          { value: "6", label: "Last 6 Months" },
                          { value: "12", label: "Last 12 Months" },
                          { value: "15", label: "Last 15 Months" },
                          { value: "custom_days", label: "Custom Days..." },
                          { value: "custom", label: "Custom Months..." },
                        ]}
                        placeholder="All Time"
                        minHeight="38px"
                        className="text-sm text-slate-700"
                      />
                      {periodPreset === "custom_days" && (
                        <input
                          type="number"
                          min="1"
                          max="3650"
                          placeholder="Enter days ago (e.g. 2)"
                          value={customDays}
                          onChange={(e) => {
                            setCustomDays(e.target.value);
                            setResetPaginationToggle((p) => !p);
                          }}
                          className="mt-1.5 w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
                        />
                      )}
                      {periodPreset === "custom" && (
                        <input
                          type="number"
                          min="1"
                          max="120"
                          placeholder="Enter months (e.g. 4)"
                          value={customMonths}
                          onChange={(e) => {
                            setCustomMonths(e.target.value);
                            setResetPaginationToggle((p) => !p);
                          }}
                          className="mt-1.5 w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
                        />
                      )}
                    </div>

                    {/* From Date */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>From Date</span>
                      </label>
                      <input
                        type="date"
                        value={fromDate}
                        onChange={(e) => handleFromDateChange(e.target.value)}
                        className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
                      />
                    </div>

                    {/* To Date */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span>To Date</span>
                      </label>
                      <input
                        type="date"
                        value={toDate}
                        onChange={(e) => handleToDateChange(e.target.value)}
                        className="w-full px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#FF8500]/20 focus:border-[#FF8500] bg-white"
                      />
                    </div>

                    {/* Sales User (Filtered by Director) */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-gray-400" />
                        <span>Sales User</span>
                      </label>
                      <SearchableSelect
                        value={selectedSalesUser}
                        onChange={(selected) => {
                          setSelectedSalesUser(selected ? String(selected) : "");
                          setResetPaginationToggle((p) => !p);
                        }}
                        options={filteredSalesUserOptions.map((u) => ({
                          value: u.key,
                          label: u.name,
                        }))}
                        placeholder="All Sales Users"
                        minHeight="38px"
                        className="text-sm text-slate-700"
                      />
                    </div>

                    {/* Customer / Company Name */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-gray-400" />
                        <span>Customer / Company</span>
                      </label>
                      <SearchableSelect
                        value={selectedCustomerId}
                        onChange={(selected) => {
                          setSelectedCustomerId(selected ? String(selected) : "");
                          setResetPaginationToggle((p) => !p);
                        }}
                        options={customerOptions.map((c) => ({
                          value: String(c.id),
                          label: c.name,
                        }))}
                        placeholder="All Companies"
                        minHeight="38px"
                        className="text-sm text-slate-700"
                      />
                    </div>

                    {/* Enquiry Status */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-gray-400" />
                        <span>Enquiry Status</span>
                      </label>
                      <SearchableSelect
                        value={selectedEnquiryStatus}
                        onChange={(selected) => {
                          setSelectedEnquiryStatus(selected ? String(selected) : "");
                          setResetPaginationToggle((p) => !p);
                        }}
                        options={statusOptions.map((st) => ({
                          value: st.name,
                          label: st.name,
                        }))}
                        placeholder="All Statuses"
                        minHeight="38px"
                        className="text-sm text-slate-700"
                      />
                    </div>

                    {/* Quotation Status */}
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-1 flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-gray-400" />
                        <span>Quotation Status</span>
                      </label>
                      <SearchableSelect
                        value={selectedQuotationStatus}
                        onChange={(selected) => {
                          setSelectedQuotationStatus(selected ? String(selected) : "");
                          setResetPaginationToggle((p) => !p);
                        }}
                        options={[
                          {
                            value: "NOT_QUOTED",
                            label: "Pending Quotation (Not Quoted)",
                          },
                          ...quotationStatusOptions.map((qs) => ({
                            value: qs,
                            label: qs,
                          })),
                        ]}
                        placeholder="All Quotation Statuses"
                        minHeight="38px"
                        className="text-sm text-slate-700"
                      />
                    </div>
                  </div>
                )}
              </form>

              {hasActiveFilters && (
                <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-500">
                  <span>
                    Showing{" "}
                    <strong className="text-gray-800">{filteredEnquiries.length}</strong>{" "}
                    of <strong className="text-gray-800">{enquiries.length}</strong>{" "}
                    enquiries
                  </span>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-[#FF7900] hover:underline font-semibold cursor-pointer"
                  >
                    Clear all filters
                  </button>
                </div>
              )}
            </div>

            {/* Data Table */}
            <div className="bg-white rounded-none shadow-sm border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto w-full">
                <div className="min-w-[850px]">
                  <DataTable
                    columns={columns}
                    data={filteredEnquiries}
                    progressPending={isLoading}
                    pagination
                    paginationPerPage={10}
                    paginationRowsPerPageOptions={[10, 25, 50, 100]}
                    paginationResetDefaultPage={resetPaginationToggle}
                    customStyles={customTableStyles}
                    highlightOnHover
                    pointerOnHover
                    responsive
                    noDataComponent={
                      <div className="py-12 text-center text-gray-400">
                        <FaUsers size={32} className="mx-auto mb-2 opacity-50" />
                        <p className="text-sm font-medium">No enquiries found</p>
                      </div>
                    }
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {isViewModalOpen && (
        <ViewEnquiryModal
          isOpen={isViewModalOpen}
          enquiryId={selectedEnquiryId}
          onClose={() => {
            setIsViewModalOpen(false);
            setSelectedEnquiryId(null);
          }}
        />
      )}

     

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setEnquiryToDelete(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Enquiry"
        message={`Are you sure you want to delete enquiry "${enquiryToDelete?.number}"?`}
        confirmText="Delete"
        confirmButtonVariant="danger"
      />
    </div>
  );
};

export default EnquiryMaster;