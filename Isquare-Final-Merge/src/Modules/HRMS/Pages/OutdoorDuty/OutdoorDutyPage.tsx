import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import {
  extractOutdoorDutyError,
  getMyOutdoorDuties,
  getOutdoorDutyHistory,
  getPendingOutdoorDutyApprovals,
  type OutdoorDutyItem,
} from "./Services/OutdoorDutyService";
import CreateOutdoorDutyModal from "./CreateOutdoorDutyModal";
import OutdoorDutyActionModal from "./OutdoorDutyActionModal";
import LogoLoader from "../../../../Components/Common/LogoLoader";
import Pagination from "../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";
import { useAuth } from "../../../../hooks/useAuth";
import { usePermissions } from "../../../../hooks/usePermissions";

type OdTab = "my-requests" | "team-approvals" | "history";

const STATUS_OPTIONS: SearchableOption[] = [
  { value: "All", label: "All Statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
];

const formatDateShort = (iso: string | null): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusBadgeClass = (status: string): string => {
  const s = status.toLowerCase();
  if (s === "approved")
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (s === "rejected") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
};

const OutdoorDutyPage: React.FC = () => {
  const { user } = useAuth();
  const { hasPermission } = usePermissions();

  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isCustomer = roleNorm === "customer";
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");
  const employeeId = user && user.employeeId ? Number(user.employeeId) : 0;

  const canView = !isCustomer && hasPermission("OutdoorDuty", "CanView");
  const canAdd =
    !isCustomer && employeeId > 0 && hasPermission("OutdoorDuty", "CanAdd");
  const canEdit =
    !isCustomer && isAdminOrHr && hasPermission("OutdoorDuty", "CanEdit");

  const [activeTab, setActiveTab] = useState<OdTab>("my-requests");
  const [myRequests, setMyRequests] = useState<OutdoorDutyItem[]>([]);
  const [teamApprovals, setTeamApprovals] = useState<OutdoorDutyItem[]>([]);
  const [historyItems, setHistoryItems] = useState<OutdoorDutyItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(5);

  const [createModalOpen, setCreateModalOpen] = useState<boolean>(false);
  const [viewRequestId, setViewRequestId] = useState<number | null>(null);

  const fetchTabData = useCallback(
    async (tab: OdTab) => {
      if (!canView) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        if (tab === "my-requests") {
          const list = await getMyOutdoorDuties();
          setMyRequests(list);
        } else if (tab === "team-approvals") {
          const list = await getPendingOutdoorDutyApprovals();
          setTeamApprovals(list);
        } else {
          const list = await getOutdoorDutyHistory();
          setHistoryItems(list);
        }
      } catch (err) {
        toast.error(
          extractOutdoorDutyError(
            err instanceof Error ? err : String(err),
            "Failed to load Outdoor Duty requests.",
          ),
        );
      } finally {
        setIsLoading(false);
      }
    },
    [canView],
  );

  const refreshAllLists = useCallback(async () => {
    await fetchTabData(activeTab);
    if (isAdminOrHr && activeTab !== "team-approvals") {
      getPendingOutdoorDutyApprovals()
        .then(setTeamApprovals)
        .catch(() => setTeamApprovals([]));
    }
  }, [activeTab, fetchTabData, isAdminOrHr]);

  useEffect(() => {
    fetchTabData(activeTab);
  }, [activeTab, fetchTabData]);

  useEffect(() => {
    setCurrentPage(1);
    setSearchQuery("");
    setStatusFilter("All");
  }, [activeTab]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const activeSourceList = useMemo(() => {
    if (activeTab === "team-approvals") return teamApprovals;
    if (activeTab === "history") return historyItems;
    return myRequests;
  }, [activeTab, myRequests, teamApprovals, historyItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activeSourceList.filter((item) => {
      if (
        (activeTab === "my-requests" || activeTab === "history") &&
        statusFilter !== "All" &&
        item.status.toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.id).includes(q) ||
        `#${item.id}`.includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q) ||
        item.employeeName.toLowerCase().includes(q) ||
        item.employeeCode.toLowerCase().includes(q)
      );
    });
  }, [activeSourceList, activeTab, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  if (!canView) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-white/60 bg-white/80 p-10 text-center shadow-sm backdrop-blur-xl">
          <h2 className="text-xl font-bold text-[#00234a]">Access Denied</h2>
          <p className="mt-1 text-sm text-slate-500">
            You do not have permission to view Outdoor Duty.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/60 bg-white/80 text-blue-600 shadow-xs backdrop-blur-xl">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#00234a]">
              Outdoor Duty (OD)
            </h1>
            <p className="text-sm text-slate-500">
              Manage outdoor visit requests and approvals.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchTabData(activeTab)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/80 px-3.5 py-2 text-sm font-semibold text-[#00234a] shadow-xs backdrop-blur-xl hover:bg-white cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Refresh</span>
          </button>
          {canAdd && (
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm hover:from-blue-700 hover:to-indigo-700 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Request</span>
            </button>
          )}
        </div>
      </div>

      {/* Segmented Pill Tabs */}
      <div className="flex justify-center">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-white/70 bg-white/70 p-1.5 shadow-xs backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setActiveTab("my-requests")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
              activeTab === "my-requests"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-slate-600 hover:text-[#00234a]"
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>My Requests</span>
          </button>
          {isAdminOrHr && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("team-approvals")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  activeTab === "team-approvals"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-[#00234a]"
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Team Approvals</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("history")}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition cursor-pointer ${
                  activeTab === "history"
                    ? "bg-white text-blue-600 shadow-xs"
                    : "text-slate-600 hover:text-[#00234a]"
                }`}
              >
                <History className="h-4 w-4" />
                <span>History</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Glassmorphic Card */}
      <div className="space-y-4 rounded-2xl border border-white/70 bg-white/80 p-5 shadow-sm backdrop-blur-xl">
        {/* Search & Status Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[260px] max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "my-requests"
                  ? "Search by ID, description, or status..."
                  : "Search by ID, employee name, code, or description..."
              }
              className="w-full rounded-xl border border-slate-200 bg-white/90 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-500"
            />
          </div>

          {(activeTab === "my-requests" || activeTab === "history") && (
            <div className="w-44">
              <SearchableSelect
                value={statusFilter}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="38px"
                options={STATUS_OPTIONS}
                onChange={(val: string | number | null) =>
                  setStatusFilter(val !== null ? String(val) : "All")
                }
              />
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200/70 bg-white/90">
          {isLoading ? (
            <div className="py-12">
              <LogoLoader />
            </div>
          ) : (
            <table className="w-full divide-y divide-slate-200/70 text-sm">
              <thead className="bg-slate-50/90 text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                    Request ID
                  </th>
                  {activeTab !== "my-requests" && (
                    <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                      Employee
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                    Duration / Dates
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide">
                    Description
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                    Applied On
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                    Status
                  </th>
                  {activeTab === "history" && (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                        Reviewed By
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                        Reviewed On
                      </th>
                    </>
                  )}
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wide whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={
                        activeTab === "history"
                          ? 9
                          : activeTab === "team-approvals"
                            ? 7
                            : 6
                      }
                      className="py-12 text-center text-slate-500"
                    >
                      No requests found.
                    </td>
                  </tr>
                ) : (
                  pagedItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-4 py-3.5 font-bold text-[#00234a]">
                        #{item.id}
                      </td>
                      {activeTab !== "my-requests" && (
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="font-bold text-[#00234a]">
                            {item.employeeName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.employeeCode}
                          </div>
                        </td>
                      )}
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <div className="font-semibold text-slate-800">
                          {formatDateShort(item.fromDate)} &ndash;{" "}
                          {formatDateShort(item.toDate)}
                        </div>
                        <div className="text-xs font-medium text-blue-600">
                          {item.totalDays} Day
                          {item.totalDays === 1 ? "" : "s"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">
                        <span className="line-clamp-2">{item.description}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {formatDateShort(item.appliedDate)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(item.status)}`}
                        >
                          {item.status}
                        </span>
                      </td>
                      {activeTab === "history" && (
                        <>
                          <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                            {item.approverName || "-"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                            {formatDateShort(item.approvalDate)}
                          </td>
                        </>
                      )}
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setViewRequestId(item.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <Pagination
          totalItems={filteredItems.length}
          rowsPerPage={rowsPerPage}
          setRowsPerPage={setRowsPerPage}
          currentPage={safePage}
          setCurrentPage={setCurrentPage}
        />
      </div>

      <CreateOutdoorDutyModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={refreshAllLists}
      />

      <OutdoorDutyActionModal
        isOpen={viewRequestId !== null}
        requestId={viewRequestId}
        isApprovalMode={activeTab === "team-approvals"}
        canEdit={canEdit}
        onClose={() => setViewRequestId(null)}
        onActionSuccess={refreshAllLists}
      />
    </div>
  );
};

export default OutdoorDutyPage;
