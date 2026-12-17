import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Navigate } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { FaFileExcel } from "react-icons/fa";
import { toast } from "sonner";
import { exportToExcel } from "../../../../Utils/exportToExcel";
import { getEmployees } from "../Customer/Services/CustomerMasterDataService";
import { getCustomers } from "../Customer/Services/CustomerService";
import { useAuth } from "../../../../hooks/useAuth";
import {
  getAuditLogs,
  getAuditLogSummary,
  getAuditLogById,
  type AuditLogItem,
  type AuditLogSummary as SummaryData,
  type AuditLogFilterParams,
} from "./Services/auditLogService";
import { AuditLogSummary } from "./Components/AuditLogSummary";
import { AuditLogFilters } from "./Components/AuditLogFilters";
import { AuditLogTable } from "./Components/AuditLogTable";
import { AuditLogDetailsModal } from "./Components/AuditLogDetailsModal";

export const AuditLogPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const isAdmin = useMemo(() => {
    const roleNormalized = (user?.role || "").trim().toLowerCase();
    return (
      roleNormalized === "admin" ||
      roleNormalized === "administrator" ||
      roleNormalized === "superadmin" ||
      roleNormalized.includes("system admin")
    );
  }, [user?.role]);

  // Query / Filter state
  const [filters, setFilters] = useState<AuditLogFilterParams>({
    page: 1,
    pageSize: 10,
    sortField: "auditDate",
    sortOrder: "desc",
  });

  // Data states
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  // Loading & error states
  const [isLoadingLogs, setIsLoadingLogs] = useState(true);
  const [isLoadingSummary, setIsLoadingSummary] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail Modal state
  const [selectedAuditLog, setSelectedAuditLog] = useState<AuditLogItem | null>(null);
  const [selectedSrNo, setSelectedSrNo] = useState<number | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Director Filter states (matching Quotation & Enquiry modules)
  const [selectedDirector, setSelectedDirector] = useState<string>("");
  const [directorOptions, setDirectorOptions] = useState<{ key: string; name: string }[]>([]);
  const [empIdDirectorMap, setEmpIdDirectorMap] = useState<Record<string, string>>({});
  const [empNameDirectorMap, setEmpNameDirectorMap] = useState<Record<string, string>>({});
  const [companyDirectorMap, setCompanyDirectorMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let mounted = true;
    Promise.all([
      getEmployees().catch(() => []),
      getCustomers().catch(() => []),
    ]).then(([empList, custList]) => {
      if (!mounted) return;
      const empById = new Map<number, (typeof empList)[number]>();
      const dirMap = new Map<string, { key: string; name: string }>();

      empList.forEach((emp) => {
        empById.set(emp.id, emp);
        if ((emp.designation || "").toLowerCase().includes("director")) {
          const name = (emp.fullName || "").trim();
          if (name) {
            const key = name.toLowerCase();
            if (!dirMap.has(key)) dirMap.set(key, { key, name });
          }
        }
      });
      setDirectorOptions(
        Array.from(dirMap.values()).sort((a, b) => a.name.localeCompare(b.name))
      );

      const idMap: Record<string, string> = {};
      const nameMap: Record<string, string> = {};
      empList.forEach((emp) => {
        const visited = new Set<number>();
        let curr: (typeof empList)[number] | undefined = emp;
        let resolvedDir = "";
        for (let depth = 0; depth < 10 && curr; depth += 1) {
          if (visited.has(curr.id)) break;
          visited.add(curr.id);
          if ((curr.designation || "").toLowerCase().includes("director")) {
            resolvedDir = (curr.fullName || "").trim();
            break;
          }
          if (curr.reportingTo && empById.has(curr.reportingTo)) {
            curr = empById.get(curr.reportingTo);
          } else {
            if (curr.reportingToName) resolvedDir = curr.reportingToName.trim();
            break;
          }
        }
        if (resolvedDir) {
          idMap[String(emp.id)] = resolvedDir;
          const empNameKey = (emp.fullName || "").trim().toLowerCase();
          if (empNameKey) nameMap[empNameKey] = resolvedDir;
        }
      });
      setEmpIdDirectorMap(idMap);
      setEmpNameDirectorMap(nameMap);

      const cMap: Record<string, string> = {};
      custList.forEach((c) => {
        const cid = String(c.customerId || c.companyId || "");
        if (cid && c.directorName) cMap[cid] = c.directorName.trim();
      });
      setCompanyDirectorMap(cMap);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const resolveLogDirectorName = useCallback(
    (item: AuditLogItem): string => {
      if (item.userId && Number(item.userId) > 0 && empIdDirectorMap[String(item.userId)]) {
        return empIdDirectorMap[String(item.userId)];
      }
      const empName = (item.employeeName || item.createdByEmployeeName || "").trim().toLowerCase();
      if (empName && empNameDirectorMap[empName]) {
        return empNameDirectorMap[empName];
      }
      if (item.companyId && Number(item.companyId) > 0 && companyDirectorMap[String(item.companyId)]) {
        return companyDirectorMap[String(item.companyId)];
      }
      return "-";
    },
    [empIdDirectorMap, empNameDirectorMap, companyDirectorMap]
  );

  const fetchAllMatchingLogs = useCallback(
    async (currentFilters: AuditLogFilterParams): Promise<AuditLogItem[]> => {
      const firstBatch = await getAuditLogs({
        ...currentFilters,
        page: 1,
        pageSize: Math.max(totalCount, 1000),
      });
      const allLogs: AuditLogItem[] = [...(firstBatch.items || [])];
      if ((firstBatch.totalPages || 1) > 1) {
        for (let p = 2; p <= firstBatch.totalPages; p += 1) {
          const nextBatch = await getAuditLogs({
            ...currentFilters,
            page: p,
            pageSize: firstBatch.pageSize,
          });
          if (nextBatch.items?.length) {
            allLogs.push(...nextBatch.items);
          }
        }
      }
      return allLogs;
    },
    [totalCount]
  );

  /**
   * Fetch paginated audit log activities.
   */
  const fetchLogs = useCallback(async (currentFilters: AuditLogFilterParams) => {
    setIsLoadingLogs(true);
    setError(null);
    try {
      if (selectedDirector) {
        const allLogs = await fetchAllMatchingLogs(currentFilters);
        const dirFiltered = allLogs.filter(
          (item) => resolveLogDirectorName(item).trim().toLowerCase() === selectedDirector
        );
        const pSize = currentFilters.pageSize || 10;
        const pNum = currentFilters.page || 1;
        const startIdx = (pNum - 1) * pSize;
        setLogs(dirFiltered.slice(startIdx, startIdx + pSize));
        setTotalCount(dirFiltered.length);
        setTotalPages(Math.max(1, Math.ceil(dirFiltered.length / pSize)));
        setSummary({
          totalActivities: dirFiltered.length,
          createActivities: dirFiltered.filter((l) => (l.action || "").toUpperCase() === "CREATE").length,
          updateActivities: dirFiltered.filter((l) => (l.action || "").toUpperCase() === "UPDATE").length,
          deleteActivities: dirFiltered.filter((l) => (l.action || "").toUpperCase() === "DELETE").length,
        });
        setIsLoadingSummary(false);
        return;
      }

      const result = await getAuditLogs(currentFilters);
      setLogs(result.items || []);
      setTotalCount(result.totalCount || 0);
      setTotalPages(result.totalPages || 0);
    } catch (err: any) {
      console.error("Error fetching audit logs:", err);
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Could not load audit activities. Please try again.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoadingLogs(false);
    }
  }, [selectedDirector, fetchAllMatchingLogs, resolveLogDirectorName]);

  /**
   * Fetch audit log summary cards count with current filters applied.
   */
  const fetchSummary = useCallback(async (currentFilters: AuditLogFilterParams) => {
    setIsLoadingSummary(true);
    try {
      const summaryData = await getAuditLogSummary({
        search: currentFilters.search,
        tableName: currentFilters.tableName,
        action: currentFilters.action,
        userId: currentFilters.userId,
        recordId: currentFilters.recordId,
        fromDate: currentFilters.fromDate,
        toDate: currentFilters.toDate,
      });
      setSummary(summaryData);
    } catch (err) {
      console.error("Error fetching audit log summary:", err);
      // Fallback empty summary
      setSummary({
        totalActivities: 0,
        createActivities: 0,
        updateActivities: 0,
        deleteActivities: 0,
      });
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  // Fetch data whenever filters change
  useEffect(() => {
    fetchLogs(filters);
    if (!selectedDirector) {
      fetchSummary(filters);
    }
  }, [filters, selectedDirector, fetchLogs, fetchSummary]);

  /**
   * Handler to apply new filters from the filter bar.
   */
  const handleApplyFilters = (newFilters: Partial<AuditLogFilterParams>) => {
    setFilters((prev) => ({
      ...prev,
      ...newFilters,
      page: 1, // Reset to first page
    }));
  };

  /**
   * Handler to reset all filters.
   */
  const handleResetFilters = () => {
    setSelectedDirector("");
    setFilters({
      page: 1,
      pageSize: 10,
      sortField: "auditDate",
      sortOrder: "desc",
      search: undefined,
      tableName: undefined,
      action: undefined,
      userId: undefined,
      recordId: undefined,
      fromDate: undefined,
      toDate: undefined,
    });
  };

  /**
   * Sorting handler.
   */
  const handleSortChange = (field: string) => {
    setFilters((prev) => {
      const isSameField = prev.sortField?.toLowerCase() === field.toLowerCase();
      const nextOrder = isSameField && prev.sortOrder === "asc" ? "desc" : "asc";
      return {
        ...prev,
        sortField: field,
        sortOrder: nextOrder,
        page: 1,
      };
    });
  };

  /**
   * Pagination handlers.
   */
  const handlePageChange = (newPage: number) => {
    setFilters((prev) => ({
      ...prev,
      page: newPage,
    }));
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setFilters((prev) => ({
      ...prev,
      pageSize: newPageSize,
      page: 1,
    }));
  };

  /**
   * View details click handler: opens modal and fetches full details by ID.
   */
  const handleViewDetails = async (item: AuditLogItem, srNo?: number) => {
    setSelectedAuditLog(item);
    setSelectedSrNo(srNo ?? null);
    setIsModalOpen(true);
    setIsLoadingDetail(true);

    try {
      const detailedLog = await getAuditLogById(item.auditLogId);
      if (detailedLog) {
        setSelectedAuditLog(detailedLog);
      }
    } catch (err) {
      console.error("Failed to fetch detailed audit log:", err);
      // Fallback to already populated table item
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleManualRefresh = () => {
    toast.info("Refreshing audit activities...");
    fetchLogs(filters);
    fetchSummary(filters);
  };

  const handleExportExcel = async () => {
    setIsExporting(true);
    try {
      const rawLogs = await fetchAllMatchingLogs(filters);
      const allLogs = selectedDirector
        ? rawLogs.filter(
            (item) => resolveLogDirectorName(item).trim().toLowerCase() === selectedDirector
          )
        : rawLogs;

      if (allLogs.length === 0) {
        toast.warning("No matching audit log records available to export.");
        return;
      }

      const exportData = allLogs.map((item, idx) => ({
        "Sr. No.": idx + 1,
        "Date & Time": item.auditDate
          ? new Date(item.auditDate).toLocaleString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
            })
          : "-",
        Employee: item.employeeName || item.createdByEmployeeName || "System",
        "Director Name": resolveLogDirectorName(item),
        "User ID": item.userId ?? 0,
        Action: item.action || "-",
        "Module / Table": item.tableName || item.entityName || "-",
        "Record ID": item.recordId ?? "-",
        "Company ID": item.companyId ?? 0,
        Description: item.description || "-",
      }));

      const dateStr = new Date().toISOString().slice(0, 10);
      exportToExcel(exportData, `Audit_Log_Export_${dateStr}`, "AuditLogs");
      toast.success(`Exported ${allLogs.length} audit log records to Excel.`);
    } catch {
      toast.error("Failed to export audit logs.");
    } finally {
      setIsExporting(false);
    }
  };

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/rsm" replace />;
  }

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-full space-y-6">
      {/* Main Listing Section */}
      <div className="space-y-6">
        {/* Listing Title & Actions matching Enquiry Module */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
              Audit Log
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting || isLoadingLogs}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-600/30 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50 cursor-pointer disabled:opacity-50"
              title="Export filtered audit logs to Excel"
            >
              <FaFileExcel size={15} />
              <span>{isExporting ? "Exporting..." : "Export"}</span>
            </button>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isLoadingLogs || isLoadingSummary}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              title="Refresh logs and summary"
            >
              <RefreshCw
                size={15}
                className={isLoadingLogs || isLoadingSummary ? "animate-spin" : ""}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Analytics / Stats Bar */}
        <AuditLogSummary
          summary={summary}
          isLoading={isLoadingSummary}
        />

        {/* Filter & Search Bar */}
        <AuditLogFilters
          filters={filters}
          onApplyFilters={handleApplyFilters}
          onResetFilters={handleResetFilters}
          isLoading={isLoadingLogs}
          selectedDirector={selectedDirector}
          onDirectorChange={(dirKey) => {
            setSelectedDirector(dirKey);
            setFilters((prev) => ({ ...prev, page: 1 }));
          }}
          directorOptions={directorOptions}
        />

        {/* Activity Table Section */}
        <AuditLogTable
          logs={logs}
          isLoading={isLoadingLogs}
          error={error}
          onRetry={() => fetchLogs(filters)}
          page={filters.page || 1}
          pageSize={filters.pageSize || 10}
          totalCount={totalCount}
          totalPages={totalPages}
          sortField={filters.sortField}
          sortOrder={filters.sortOrder}
          onSortChange={handleSortChange}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
          onViewDetails={handleViewDetails}
        />
      </div>

      {/* Activity Detail Modal */}
      {isModalOpen && (
        <AuditLogDetailsModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedAuditLog(null);
            setSelectedSrNo(null);
          }}
          auditLog={selectedAuditLog}
          srNo={selectedSrNo}
          isLoading={isLoadingDetail}
        />
      )}
    </div>
  );
};

export default AuditLogPage;
