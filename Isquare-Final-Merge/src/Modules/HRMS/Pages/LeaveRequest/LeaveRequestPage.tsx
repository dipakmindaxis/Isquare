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
  getTeamPendingLeaveRequests,
  getTeamLeaveHistory,
  getAllPendingLeaveRequests,
  getAllLeaveHistory,
  approveTeamLeave,
  rejectTeamLeave,
  cancelMyLeave,
  adminApproveLeave,
  adminRejectLeave,
  adminCancelLeave,
  type LeaveRequestItem,
  type LeaveBalanceItem,
  type LeaveCreditLedgerItem,
} from "./Services/LeaveRequestService";
import {
  allocateOnLeaveAttendanceForApprovedRequest,
  getAllCOffLedgersFromDatabase,
} from "../Attendance/Services/AttendanceService";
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

type LeaveViewTab =
  | "my"
  | "team-pending"
  | "team-history"
  | "admin-pending"
  | "admin-history"
  | "admin-ledger";

interface PendingActionState {
  item: LeaveRequestItem;
  action: "approve" | "reject" | "cancel";
  isAdminAction: boolean;
  confirmConflict?: boolean;
  conflictMessage?: string;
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

  const [activeTab, setActiveTab] = useState<LeaveViewTab>("my");
  const [items, setItems] = useState<LeaveRequestItem[]>([]);
  const [ledgerItems, setLedgerItems] = useState<LeaveCreditLedgerItem[]>([]);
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
      if (activeTab === "admin-ledger") {
        const ledgerData = await getAllCOffLedgersFromDatabase();
        setLedgerItems(ledgerData);
        setItems([]);
        return;
      }
      let data: LeaveRequestItem[] = [];
      if (activeTab === "my") {
        data = await getMyLeaveRequests();
      } else if (activeTab === "team-pending") {
        data = await getTeamPendingLeaveRequests();
      } else if (activeTab === "team-history") {
        data = await getTeamLeaveHistory();
      } else if (activeTab === "admin-pending") {
        data = await getAllPendingLeaveRequests();
      } else if (activeTab === "admin-history") {
        data = await getAllLeaveHistory();
      }
      setItems(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load leave requests."
        : "Failed to load leave requests.";
      toast.error(msg);
      setItems([]);
      setLedgerItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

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
        item.employeeName.toLowerCase().includes(q) ||
        item.leaveTypeName.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        item.status.trim().toLowerCase() === statusFilter.toLowerCase();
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
    const { item, action, isAdminAction, confirmConflict } = pendingAction;
    try {
      let res;
      if (action === "approve") {
        res = isAdminAction
          ? await adminApproveLeave(item.id, Boolean(confirmConflict))
          : await approveTeamLeave(item.id, Boolean(confirmConflict));
        await allocateOnLeaveAttendanceForApprovedRequest({
          employeeId: item.employeeId,
          fromDate: item.fromDate,
          toDate: item.toDate,
          leaveTypeName: item.leaveTypeName,
          isHalfDay: item.isHalfDay,
        });
      } else if (action === "reject") {
        res = isAdminAction
          ? await adminRejectLeave(item.id, item.status.trim().toLowerCase() === "approved")
          : await rejectTeamLeave(item.id);
      } else {
        res = isAdminAction
          ? await adminCancelLeave(item.id)
          : await cancelMyLeave(item.id);
      }

      toast.success(
        res.message ||
          `Leave request ${action === "approve" ? "approved" : action === "reject" ? "rejected" : "cancelled"} successfully.`,
      );
      setPendingAction(null);
      fetchLeaveRequests();
      fetchDropdownsAndBalances();
    } catch (err) {
      if (
        action === "approve" &&
        axios.isAxiosError<{
          message?: string;
          requiresConflictConfirmation?: boolean;
          conflictingDates?: string[];
        }>(err) &&
        err.response?.status === 409 &&
        err.response.data?.requiresConflictConfirmation
      ) {
        const dates = err.response.data.conflictingDates?.join(", ") || "";
        setPendingAction({
          item,
          action: "approve",
          isAdminAction,
          confirmConflict: true,
          conflictMessage:
            err.response.data.message ||
            `Conflict detected on: ${dates}. Do you still want to approve this leave request?`,
        });
        return;
      }

      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to update leave request."
        : "Failed to update leave request.";
      toast.error(msg);
      setPendingAction(null);
    }
  };

  const canReviewCurrentTab =
    activeTab === "team-pending" || activeTab === "admin-pending";

  const tabs: { id: LeaveViewTab; label: string }[] = [
    { id: "my", label: "My Requests" },
    { id: "team-pending", label: "Team Pending" },
    { id: "team-history", label: "Team History" },
    ...(isAdminOrHr
      ? [
          { id: "admin-pending" as const, label: "All Pending (HR)" },
          { id: "admin-history" as const, label: "All History (HR)" },
          { id: "admin-ledger" as const, label: "C-Off Ledger (HR)" },
        ]
      : []),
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
                key={b.leaveTypeID ?? b.leaveTypeName}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-xs"
              >
                <div className="flex items-center gap-1.5">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {b.leaveTypeName}
                  </span>
                  {b.isCompOff && (
                    <span className="rounded-full bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                      C-Off
                    </span>
                  )}
                </div>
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
              onClick={() => setActiveTab(t.id)}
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
                <option value="Cancelled">Cancelled</option>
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

          {activeTab === "admin-ledger" ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Sr. No</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Employee</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Leave Type</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Days</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Description</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Transaction Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Expiry Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                        Loading Comp-Off ledger...
                      </td>
                    </tr>
                  ) : ledgerItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-500">
                        No Comp-Off ledger entries found.
                      </td>
                    </tr>
                  ) : (
                    ledgerItems.map((entry, idx) => (
                      <tr key={entry.id} className="transition hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{idx + 1}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">{entry.employeeName}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">{entry.leaveTypeName}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              entry.transactionType === "CREDIT"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : entry.transactionType === "DEBIT"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : "bg-sky-50 text-sky-700 border-sky-200"
                            }`}
                          >
                            {entry.transactionType}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-800">{entry.days}</td>
                        <td className="max-w-[260px] truncate px-4 py-3 text-slate-600" title={entry.description}>
                          {entry.description || "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {entry.transactionDate ? entry.transactionDate.split("T")[0] : "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {entry.expiryDate ? entry.expiryDate.split("T")[0] : "-"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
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
                                      isAdminAction: activeTab === "admin-pending",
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
                                      isAdminAction: activeTab === "admin-pending",
                                    })
                                  }
                                  className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                                  title="Reject"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            {(activeTab === "my" ||
                              activeTab === "admin-pending" ||
                              activeTab === "admin-history") &&
                              (isPending ||
                                item.status.trim().toLowerCase() === "approved") && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPendingAction({
                                      item,
                                      action: "cancel",
                                      isAdminAction: activeTab !== "my",
                                    })
                                  }
                                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 cursor-pointer"
                                  title="Cancel Leave"
                                >
                                  Cancel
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
          )}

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
        onSuccess={() => {
          setModalOpen(false);
          fetchLeaveRequests();
          fetchDropdownsAndBalances();
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
        title={
          pendingAction?.confirmConflict
            ? "Confirm Leave Conflict"
            : pendingAction?.action === "approve"
              ? "Approve Leave Request"
              : pendingAction?.action === "reject"
                ? "Reject Leave Request"
                : "Cancel Leave Request"
        }
        message={
          pendingAction?.conflictMessage ||
          `Are you sure you want to ${pendingAction?.action || "update"} the leave request for ${pendingAction?.item.employeeName || "this employee"}?`
        }
        confirmText={
          pendingAction?.confirmConflict
            ? "Approve Anyway"
            : pendingAction?.action === "approve"
              ? "Approve"
              : pendingAction?.action === "reject"
                ? "Reject"
                : "Cancel Leave"
        }
      />
    </div>
  );
};

export default LeaveRequestPage;
