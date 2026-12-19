import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
} from "lucide-react";
import { FaEye } from "react-icons/fa";
import { toast } from "sonner";
import {
  getMyLeaveRequests,
  getMyLeaveBalances,
  getAllPendingLeaveRequests,
  getAllLeaveHistory,
  adminApproveLeave,
  adminRejectLeave,
  type LeaveRequestItem,
  type LeaveBalanceItem,
} from "./Services/LeaveRequestService";
import {
  getEmployeeSelectionList,
  getLeaveTypes,
  type EmployeeSelectItem,
  type LeaveTypeItem,
} from "../../Services/MasterDataService";
import LeaveRequestModal, {
  type LeaveRequestModalMode,
} from "./LeaveRequestModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

type LeaveViewTab = "my" | "admin-pending" | "admin-history" | "admin-all";

interface PendingActionState {
  item: LeaveRequestItem;
  action: "approve" | "reject";
}

const getStatusBadgeClasses = (status: string): string => {
  const norm = status.trim().toLowerCase();
  if (norm === "approved") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (norm === "rejected" || norm === "cancelled") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
};

const LeaveRequestPage: React.FC = () => {
  const { user } = useAuth();
  const currentEmployeeId = Number(user?.employeeId || 0);
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const [activeTab, setActiveTab] = useState<LeaveViewTab>(() =>
    isAdminOrHr ? "admin-pending" : "my",
  );
  const [items, setItems] = useState<LeaveRequestItem[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<LeaveRequestModalMode>("apply");
  const [selectedItem, setSelectedItem] = useState<LeaveRequestItem | null>(
    null,
  );
  const [pendingAction, setPendingAction] = useState<PendingActionState | null>(
    null,
  );

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const fetchDropdownsAndBalances = useCallback(async () => {
    try {
      const [empList, typeList, balList] = await Promise.all([
        getEmployeeSelectionList().catch(() => []),
        getLeaveTypes().catch(() => []),
        getMyLeaveBalances().catch(() => []),
      ]);
      setEmployees(empList);
      setLeaveTypes(typeList);
      setBalances(balList);
    } catch {
      // non-blocking
    }
  }, []);

  const fetchLeaveRequests = useCallback(async () => {
    setIsLoading(true);
    try {
      let data: LeaveRequestItem[] = [];
      if (activeTab === "my") {
        data = await getMyLeaveRequests();
      } else if (activeTab === "admin-pending") {
        data = isAdminOrHr ? await getAllPendingLeaveRequests() : [];
      } else if (activeTab === "admin-all") {
        if (isAdminOrHr) {
          const [pendingRows, historyRows] = await Promise.all([
            getAllPendingLeaveRequests(),
            getAllLeaveHistory(),
          ]);
          const byId = new Map<number, LeaveRequestItem>();
          for (const row of [...pendingRows, ...historyRows]) {
            byId.set(row.id, row);
          }
          data = Array.from(byId.values()).sort((a, b) =>
            (b.appliedDate || "").localeCompare(a.appliedDate || ""),
          );
        }
      } else if (activeTab === "admin-history") {
        if (isAdminOrHr) {
          data = await getAllLeaveHistory();
        } else {
          const myAll = await getMyLeaveRequests();
          data = myAll.filter(
            (r) => (r.status || "").trim().toLowerCase() !== "pending",
          );
        }
      }
      setItems(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load leave requests."
        : "Failed to load leave requests.";
      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, isAdminOrHr]);

  useEffect(() => {
    fetchDropdownsAndBalances();
  }, [fetchDropdownsAndBalances]);

  useEffect(() => {
    fetchLeaveRequests();
  }, [fetchLeaveRequests]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        (item.employeeName || "").toLowerCase().includes(q) ||
        (item.leaveTypeName || "").toLowerCase().includes(q) ||
        (item.reason || "").toLowerCase().includes(q) ||
        (item.status || "").toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        (item.status || "").trim().toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [items, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, itemsPerPage, activeTab]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { item, action } = pendingAction;
    try {
      const res =
        action === "approve"
          ? await adminApproveLeave(item.id)
          : await adminRejectLeave(item.id);
      toast.success(
        res.message ||
          `Leave request ${action === "approve" ? "approved" : "rejected"} successfully.`,
      );
      setPendingAction(null);
      fetchLeaveRequests();
      fetchDropdownsAndBalances();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to update leave request."
        : "Failed to update leave request.";
      toast.error(msg);
      setPendingAction(null);
    }
  };

  const historySummary = useMemo(() => {
    let approvedCount = 0;
    let approvedDays = 0;
    let rejectedCount = 0;
    let rejectedDays = 0;
    for (const item of items) {
      const st = (item.status || "").trim().toLowerCase();
      const d = Number(item.days) || 0;
      if (st === "approved") {
        approvedCount += 1;
        approvedDays += d;
      } else if (st === "rejected" || st === "cancelled") {
        rejectedCount += 1;
        rejectedDays += d;
      }
    }
    return {
      total: items.length,
      totalDays: approvedDays + rejectedDays,
      approvedCount,
      approvedDays,
      rejectedCount,
      rejectedDays,
    };
  }, [items]);

  const canReviewCurrentTab =
    isAdminOrHr &&
    (activeTab === "admin-pending" || activeTab === "admin-all");

  const tabs: { id: LeaveViewTab; label: string }[] = isAdminOrHr
    ? [
        { id: "my", label: "My Requests" },
        { id: "admin-pending", label: "All Team Pending" },
        { id: "admin-history", label: "All Team History" },
        { id: "admin-all", label: "All Team" },
      ]
    : [
        { id: "my", label: "My Requests" },
        { id: "admin-history", label: "All History" },
      ];

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Leave Request
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setModalMode("apply");
              setSelectedItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Apply Leave</span>
          </button>
        </div>

        {balances.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {balances.map((b) => (
              <div
                key={b.leaveTypeName}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs"
              >
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {b.leaveTypeName}
                </span>
                <span className="text-sm font-bold text-[#153E63]">
                  Balance: {b.balanceDays}
                </span>
                <span className="ml-2 text-xs text-slate-500">
                  (Used {b.availedDays} / {b.allocatedDays})
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-4 pt-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                setStatusFilter("All");
              }}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                activeTab === t.id
                  ? "border-[#FF7900] text-[#FF7900] font-semibold bg-orange-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {activeTab === "admin-history" && (
            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => setStatusFilter("All")}
                className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  statusFilter === "All"
                    ? "border-[#FF7900] bg-orange-50/40"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                }`}
              >
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Total History
                </span>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-xl font-bold text-[#153E63]">
                    {historySummary.total}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    ({historySummary.totalDays} days)
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("Approved")}
                className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  statusFilter === "Approved"
                    ? "border-emerald-500 bg-emerald-50/50"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                }`}
              >
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Approved Leaves
                </span>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-xl font-bold text-emerald-600">
                    {historySummary.approvedCount}
                  </span>
                  <span className="text-xs font-medium text-emerald-700/80">
                    ({historySummary.approvedDays} days)
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("Rejected")}
                className={`rounded-xl border p-3.5 text-left transition cursor-pointer ${
                  statusFilter === "Rejected"
                    ? "border-rose-500 bg-rose-50/50"
                    : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                }`}
              >
                <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Rejected Leaves
                </span>
                <div className="mt-0.5 flex items-baseline gap-2">
                  <span className="text-xl font-bold text-rose-600">
                    {historySummary.rejectedCount}
                  </span>
                  <span className="text-xs font-medium text-rose-700/80">
                    ({historySummary.rejectedDays} days)
                  </span>
                </div>
              </button>
            </div>
          )}

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee, leave type, reason..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
              </select>

              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              >
                <option value={10}>10 / page</option>
                <option value={25}>25 / page</option>
                <option value={50}>50 / page</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Sr. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Employee
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Leave Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    From - To
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Days
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Reason
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Applied Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Approved By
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
                    <td colSpan={10} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading leave requests...
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-500">
                      No leave requests found.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item, idx) => {
                    const isPending =
                      item.status.trim().toLowerCase() === "pending";
                    return (
                      <tr
                        key={item.id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                          {item.employeeName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {item.leaveTypeName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {item.fromDate} - {item.toDate}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">
                          {item.days}
                          {item.isHalfDay && item.halfDayPeriod
                            ? ` (${item.halfDayPeriod})`
                            : item.isHalfDay
                              ? " (Half Day)"
                              : ""}
                        </td>
                        <td
                          className="max-w-[200px] truncate px-4 py-3 text-slate-600"
                          title={item.reason || "-"}
                        >
                          {item.reason || "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {item.appliedDate ? item.appliedDate.split("T")[0] : "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {item.approvedBy || "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClasses(item.status)}`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setModalMode("view");
                                setSelectedItem(item);
                                setModalOpen(true);
                              }}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                              title="View"
                            >
                              <FaEye className="h-3.5 w-3.5" />
                            </button>
                            {canReviewCurrentTab && isPending && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({
                                      item,
                                      action: "approve",
                                    })
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white cursor-pointer"
                                  title="Approve"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({
                                      item,
                                      action: "reject",
                                    })
                                  }
                                  className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                                  title="Reject"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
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

          <div className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-slate-600 sm:flex-row">
            <span>
              Showing {filteredItems.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1}{" "}
              to {Math.min(currentPage * itemsPerPage, filteredItems.length)} of{" "}
              {filteredItems.length} entries
            </span>
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-medium text-slate-700">
                Page {currentPage} of {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <LeaveRequestModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedItem={selectedItem}
        currentEmployeeId={currentEmployeeId}
        canSelectEmployee={isAdminOrHr || currentEmployeeId <= 0}
        employees={employees}
        leaveTypes={leaveTypes}
        balances={balances}
        onClose={() => setModalOpen(false)}
        onSuccess={(appliedEmployeeId) => {
          setModalOpen(false);
          setStatusFilter("All");
          if (
            isAdminOrHr &&
            appliedEmployeeId &&
            appliedEmployeeId !== currentEmployeeId
          ) {
            if (activeTab === "admin-pending") {
              fetchLeaveRequests();
            } else {
              setActiveTab("admin-pending");
            }
          } else if (activeTab === "my" || activeTab === "admin-pending") {
            fetchLeaveRequests();
          } else {
            setActiveTab("my");
          }
          fetchDropdownsAndBalances();
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
        title={
          pendingAction?.action === "approve"
            ? "Approve Leave Request"
            : "Reject Leave Request"
        }
        message={`Are you sure you want to ${pendingAction?.action || "update"} the leave request for ${pendingAction?.item.employeeName || "this employee"}?`}
        confirmText={pendingAction?.action === "approve" ? "Approve" : "Reject"}
      />
    </div>
  );
};

export default LeaveRequestPage;
