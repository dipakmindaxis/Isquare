import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Banknote,
  CheckCircle2,
  Wallet,
} from "lucide-react";
import { FaEye, FaEdit, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import type {
  AdvanceDashboardStats,
  AdvanceListItem,
  AdvanceRepayment,
} from "./AdvanceTypes";
import {
  cancelAdvanceRequest,
  extractAdvanceError,
  formatAdvanceDate,
  formatInr,
  getAdvanceDashboardStats,
  getAllAdvances,
  getMyAdvances,
  getMyRepayments,
  getTeamApprovalAdvances,
} from "./Services/AdvanceService";
import AdvanceStatusBadge from "./AdvanceStatusBadge";
import AddEditAdvanceModal from "./AddEditAdvanceModal";
import ReviewAdvanceModal from "./ReviewAdvanceModal";
import AcceptAdvanceTermsModal from "./AcceptAdvanceTermsModal";
import AdvanceDisbursementModal from "./AdvanceDisbursementModal";
import AdvanceRepaymentModal from "./AdvanceRepaymentModal";
import ViewAdvanceModal from "./ViewAdvanceModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";
import { usePermissions } from "../../../../hooks/usePermissions";

type AdvanceTab =
  | "pending-requests"
  | "advances"
  | "my-requests"
  | "my-advances"
  | "repayment-history";

const Advances: React.FC = () => {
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

  const canView = !isCustomer && hasPermission("AdvanceManagement", "CanView");
  const canAdd = !isCustomer && hasPermission("AdvanceManagement", "CanAdd");
  const canEdit = !isCustomer && hasPermission("AdvanceManagement", "CanEdit");
  const canDelete = !isCustomer && hasPermission("AdvanceManagement", "CanDelete");

  const [activeTab, setActiveTab] = useState<AdvanceTab>(
    isAdminOrHr ? "pending-requests" : "my-requests",
  );
  const [stats, setStats] = useState<AdvanceDashboardStats | null>(null);
  const [items, setItems] = useState<AdvanceListItem[]>([]);
  const [repayments, setRepayments] = useState<AdvanceRepayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [addEditOpen, setAddEditOpen] = useState(false);
  const [editItem, setEditItem] = useState<AdvanceListItem | null>(null);
  const [reviewItem, setReviewItem] = useState<AdvanceListItem | null>(null);
  const [termsItem, setTermsItem] = useState<AdvanceListItem | null>(null);
  const [disburseItem, setDisburseItem] = useState<AdvanceListItem | null>(null);
  const [repayItem, setRepayItem] = useState<AdvanceListItem | null>(null);
  const [viewItem, setViewItem] = useState<AdvanceListItem | null>(null);
  const [cancelItem, setCancelItem] = useState<AdvanceListItem | null>(null);

  const fetchStats = useCallback(async () => {
    if (!canView) return;
    try {
      setStats(await getAdvanceDashboardStats());
    } catch {
      // non-blocking
    }
  }, [canView]);

  const fetchData = useCallback(async () => {
    if (!canView) return;
    setIsLoading(true);
    try {
      if (activeTab === "repayment-history") {
        const res = await getMyRepayments(page, pageSize);
        setRepayments(Array.isArray(res?.items) ? res.items : []);
        setTotalPages(Math.max(1, Number(res?.totalPages) || 1));
        setTotalCount(Number(res?.totalCount) || 0);
        return;
      }

      const filter = {
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        pageSize,
      };
      const res =
        activeTab === "pending-requests"
          ? await getTeamApprovalAdvances(filter)
          : activeTab === "advances"
            ? await getAllAdvances(filter)
            : await getMyAdvances({
                ...filter,
                status:
                  activeTab === "my-advances"
                    ? statusFilter || "Disbursed"
                    : statusFilter || undefined,
              });
      setItems(Array.isArray(res?.items) ? res.items : []);
      setTotalPages(Math.max(1, Number(res?.totalPages) || 1));
      setTotalCount(Number(res?.totalCount) || 0);
    } catch (err) {
      setItems([]);
      setRepayments([]);
      setTotalPages(1);
      setTotalCount(0);
      toast.error(extractAdvanceError(err, "Failed to load advances."));
    } finally {
      setIsLoading(false);
    }
  }, [canView, activeTab, search, statusFilter, page, pageSize]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, statusFilter]);

  if (!canView) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] p-6">
        <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600 shadow-sm">
          You do not have permission to view Advance Management.
        </div>
      </div>
    );
  }

  const tabs: { id: AdvanceTab; label: string }[] = [
    ...(isAdminOrHr
      ? [
          { id: "pending-requests" as const, label: "Pending Approvals" },
          { id: "advances" as const, label: "All Advances" },
        ]
      : []),
    { id: "my-requests", label: "My Requests" },
    { id: "my-advances", label: "My Advances" },
    { id: "repayment-history", label: "Repayment History" },
  ];

  const handleConfirmCancel = async () => {
    if (!cancelItem) return;
    try {
      await cancelAdvanceRequest(cancelItem.id, "Cancelled by user");
      toast.success("Advance request cancelled.");
      setCancelItem(null);
      fetchData();
      fetchStats();
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to cancel advance."));
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
            Advance Management
          </h2>
          {canAdd && (
            <button
              type="button"
              onClick={() => {
                setEditItem(null);
                setAddEditOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#103454]"
            >
              <Plus className="h-4 w-4" />
              Request Advance
            </button>
          )}
        </div>

        {stats && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Pending Requests</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{stats.pendingRequests}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Active Advances</p>
              <p className="mt-1 text-2xl font-bold text-[#153E63]">{stats.activeAdvances}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Total Disbursed</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{formatInr(stats.totalDisbursedAmount)}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase text-slate-400">Total Outstanding</p>
              <p className="mt-1 text-2xl font-bold text-rose-600">{formatInr(stats.totalOutstandingAmount)}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 bg-white px-4 pt-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
                activeTab === t.id
                  ? "border-[#FF7900] bg-orange-50/50 font-semibold text-[#FF7900]"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {activeTab !== "repayment-history" && (
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search code, employee, reason..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#153E63] focus:bg-white"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
              >
                <option value="">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="AwaitingEmployeeAcceptance">Awaiting Acceptance</option>
                <option value="Approved">Approved</option>
                <option value="Disbursed">Disbursed</option>
                <option value="PartiallyRepaid">Partially Repaid</option>
                <option value="Closed">Closed</option>
                <option value="Rejected">Rejected</option>
                <option value="DeclinedByEmployee">Declined</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          )}

          {activeTab === "repayment-history" ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Advance</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Source / Mode</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Amount</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr><td colSpan={5} className="py-10 text-center text-slate-500"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading...</td></tr>
                  ) : repayments.length === 0 ? (
                    <tr><td colSpan={5} className="py-10 text-center text-slate-500">No repayments found.</td></tr>
                  ) : (
                    repayments.map((r) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3 font-medium text-[#153E63]">{r.advanceCode}</td>
                        <td className="px-4 py-3 text-slate-600">{formatAdvanceDate(r.repaymentDate)}</td>
                        <td className="px-4 py-3 text-slate-600">{r.repaymentSource} {r.paymentMode ? `(${r.paymentMode})` : ""}</td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800">{formatInr(r.amount)}</td>
                        <td className="px-4 py-3"><AdvanceStatusBadge status={r.isReversal ? "Reversal" : r.isReversed ? "Reversed" : r.status} /></td>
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
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Code</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Employee</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Date</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Requested</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Approved</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Outstanding</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Status</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr><td colSpan={8} className="py-12 text-center text-slate-500"><Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />Loading advances...</td></tr>
                  ) : items.length === 0 ? (
                    <tr><td colSpan={8} className="py-12 text-center text-slate-500">No advance records found.</td></tr>
                  ) : (
                    items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#153E63]">
                          <Link to={`/advances/${item.id}`} className="hover:underline">{item.advanceCode}</Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-800">{item.employeeName}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatAdvanceDate(item.requestDate)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">{formatInr(item.requestedAmount)}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-slate-700">{item.approvedAmount != null ? formatInr(item.approvedAmount) : "-"}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-[#153E63]">{formatInr(item.outstandingAmount)}</td>
                        <td className="whitespace-nowrap px-4 py-3"><AdvanceStatusBadge status={item.status} /></td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button type="button" onClick={() => setViewItem(item)} className={`${actionButtonStyles.base} ${actionButtonStyles.view}`} title="Quick View"><FaEye className="h-3.5 w-3.5" /></button>
                            {canEdit && item.status === "Pending" && activeTab === "my-requests" && (
                              <button type="button" onClick={() => { setEditItem(item); setAddEditOpen(true); }} className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`} title="Edit"><FaEdit className="h-3.5 w-3.5" /></button>
                            )}
                            {canEdit && isAdminOrHr && item.status === "Pending" && (
                              <button type="button" onClick={() => setReviewItem(item)} className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-600 hover:text-white" title="Review"><CheckCircle2 className="h-4 w-4" /></button>
                            )}
                            {canEdit && item.status === "AwaitingEmployeeAcceptance" && item.employeeID === Number(user?.employeeId || 0) && (
                              <button type="button" onClick={() => setTermsItem(item)} className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700">Terms</button>
                            )}
                            {canEdit && isAdminOrHr && item.status === "Approved" && (
                              <button type="button" onClick={() => setDisburseItem(item)} className="rounded-lg border border-sky-200 bg-sky-50 p-1.5 text-sky-700 hover:bg-sky-600 hover:text-white" title="Disburse"><Banknote className="h-4 w-4" /></button>
                            )}
                            {canEdit && isAdminOrHr && (item.status === "Disbursed" || item.status === "PartiallyRepaid") && (
                              <button type="button" onClick={() => setRepayItem(item)} className="rounded-lg border border-teal-200 bg-teal-50 p-1.5 text-teal-700 hover:bg-teal-600 hover:text-white" title="Record Repayment"><Wallet className="h-4 w-4" /></button>
                            )}
                            {canDelete && (item.status === "Pending" || item.status === "AwaitingEmployeeAcceptance") && (
                              <button type="button" onClick={() => setCancelItem(item)} className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`} title="Cancel"><FaTrash className="h-3.5 w-3.5" /></button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <span>Total: {totalCount}</span>
            <div className="inline-flex items-center gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
              <span>Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-slate-200 p-1.5 disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        </div>
      </div>

      <AddEditAdvanceModal isOpen={addEditOpen} item={editItem} onClose={() => setAddEditOpen(false)} onSuccess={() => { fetchData(); fetchStats(); }} />
      <ReviewAdvanceModal isOpen={Boolean(reviewItem)} item={reviewItem} onClose={() => setReviewItem(null)} onSuccess={() => { fetchData(); fetchStats(); }} />
      <AcceptAdvanceTermsModal isOpen={Boolean(termsItem)} item={termsItem} onClose={() => setTermsItem(null)} onSuccess={() => { fetchData(); fetchStats(); }} />
      <AdvanceDisbursementModal isOpen={Boolean(disburseItem)} item={disburseItem} onClose={() => setDisburseItem(null)} onSuccess={() => { fetchData(); fetchStats(); }} />
      <AdvanceRepaymentModal isOpen={Boolean(repayItem)} item={repayItem} onClose={() => setRepayItem(null)} onSuccess={() => { fetchData(); fetchStats(); }} />
      <ViewAdvanceModal isOpen={Boolean(viewItem)} item={viewItem} onClose={() => setViewItem(null)} />
      <ConfirmationModal
        isOpen={Boolean(cancelItem)}
        onClose={() => setCancelItem(null)}
        onConfirm={handleConfirmCancel}
        title="Cancel Advance Request"
        message={`Cancel advance ${cancelItem?.advanceCode ?? ""}?`}
        confirmText="Cancel Advance"
      />
    </div>
  );
};

export default Advances;
