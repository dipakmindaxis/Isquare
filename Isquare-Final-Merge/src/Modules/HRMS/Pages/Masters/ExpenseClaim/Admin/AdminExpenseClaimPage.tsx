
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  RefreshCw,
  Search,
  Wallet,
  XCircle,
  Loader2,
  ReceiptText,
  History,
  Users,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

import {
  getAllExpenseClaims,
  type ExpenseClaim,
} from "../Service/ExpenseClaimService";

import ViewExpenseClaimModal from "./ViewExpenseClaimModal";
import ExpenseClaimDecisionModal from "./ExpenseClaimDecisionModal";
import PayExpenseClaimModal from "./PayExpenseClaimModal";

type DecisionMode = "approve" | "reject";
type AdminTab = "approval" | "history";

const normalizeStatus = (status?: string) =>
  (status || "").trim().toLowerCase();

const isPending = (status?: string) =>
  normalizeStatus(status) === "pending";

const isApprovedUnpaid = (status?: string) => {
  const value = normalizeStatus(status);

  return (
    value === "approved" ||
    value === "approved (unpaid)" ||
    value === "approved unpaid" ||
    value === "approved-unpaid"
  );
};

const isApproved = (status?: string) =>
  isApprovedUnpaid(status);

const isPaid = (status?: string) =>
  normalizeStatus(status) === "paid";

const isRejected = (status?: string) =>
  normalizeStatus(status) === "rejected";

const getDisplayStatus = (status?: string) => {
  if (isApprovedUnpaid(status)) return "Approved (Unpaid)";
  return status || "-";
};

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatDate = (date?: string) => {
  if (!date) return "-";

  const parsedDate = new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "-";

  return parsedDate.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusClasses = (status?: string) => {
  if (isPending(status)) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  if (isApproved(status)) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (isRejected(status)) {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  if (isPaid(status)) {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }

  return "border-slate-200 bg-slate-100 text-slate-700";
};

const AdminExpenseClaimPage: React.FC = () => {
  const [claims, setClaims] = useState<ExpenseClaim[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<AdminTab>("approval");

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(5);

  const [viewClaimId, setViewClaimId] = useState<number | null>(null);

  const [decisionClaim, setDecisionClaim] =
    useState<ExpenseClaim | null>(null);

  const [decisionMode, setDecisionMode] =
    useState<DecisionMode>("approve");

  const [isDecisionOpen, setIsDecisionOpen] = useState(false);

  const [payClaim, setPayClaim] = useState<ExpenseClaim | null>(null);
  const [isPayOpen, setIsPayOpen] = useState(false);

  // Fetch all claims

  const fetchClaims = useCallback(async () => {
    try {
      setIsLoading(true);

      const response = await getAllExpenseClaims();

      setClaims(Array.isArray(response) ? response : []);
    } catch (error: any) {
      console.error("Failed to fetch expense claims:", error);

      toast.error(
        error?.response?.data?.message ||
          error?.response?.data?.title ||
          "Failed to load expense claims."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClaims();
  }, [fetchClaims]);

  // Statistics

  const stats = useMemo(() => ({
    total: claims.length,
    pending: claims.filter((claim) => isPending(claim.status)).length,
    approved: claims.filter((claim) => isApproved(claim.status)).length,
    rejected: claims.filter((claim) => isRejected(claim.status)).length,
    paid: claims.filter((claim) => isPaid(claim.status)).length,
    totalAmount: claims.reduce(
      (total, claim) => total + (Number(claim.totalAmount) || 0),
      0
    ),
  }), [claims]);

  // Tab data

  const tabClaims = useMemo(() => {
    if (activeTab === "approval") {
      return claims.filter(
        (claim) =>
          isPending(claim.status) ||
          isApprovedUnpaid(claim.status)
      );
    }

    return claims.filter(
      (claim) =>
        isPaid(claim.status) ||
        isRejected(claim.status)
    );
  }, [claims, activeTab]);

  // Search and status filter

  const filteredClaims = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return tabClaims.filter((claim) => {
      const matchesStatus =
        statusFilter === "All" ||
        (statusFilter === "Pending" && isPending(claim.status)) ||
        (statusFilter === "Approved (Unpaid)" &&
          isApprovedUnpaid(claim.status)) ||
        (statusFilter === "Paid" && isPaid(claim.status)) ||
        (statusFilter === "Rejected" && isRejected(claim.status));

      const matchesSearch =
        !search ||
        [
          claim.claimCode,
          claim.employeeName,
          claim.employeeCode,
          claim.claimTitle,
          claim.departmentName,
        ]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(search)
          );

      return matchesStatus && matchesSearch;
    });
  }, [tabClaims, searchTerm, statusFilter]);

  // Pagination

  const totalPages = Math.max(
    1,
    Math.ceil(filteredClaims.length / rowsPerPage)
  );

  const safePage = Math.min(currentPage, totalPages);

  const startIndex = (safePage - 1) * rowsPerPage;

  const pagedClaims = useMemo(
    () => filteredClaims.slice(startIndex, startIndex + rowsPerPage),
    [filteredClaims, startIndex, rowsPerPage]
  );

  const handleTabChange = (tab: AdminTab) => {
    setActiveTab(tab);
    setSearchTerm("");
    setStatusFilter("All");
    setCurrentPage(1);
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, rowsPerPage]);

  // View

  const handleView = (claim: ExpenseClaim) => {
    setViewClaimId(claim.id);
  };

  // Approve / Reject

  const handleDecision = (
    claim: ExpenseClaim,
    mode: DecisionMode
  ) => {
    setDecisionClaim(claim);
    setDecisionMode(mode);
    setIsDecisionOpen(true);
  };

  const handleDecisionSuccess = () => {
    fetchClaims();
  };

  // Payment

  const handlePay = (claim: ExpenseClaim) => {
    setPayClaim(claim);
    setIsPayOpen(true);
  };

  const handlePaySuccess = () => {
    fetchClaims();
  };

  // Close modals

  const closeDecisionModal = () => {
    setIsDecisionOpen(false);
    setDecisionClaim(null);
  };

  const closePayModal = () => {
    setIsPayOpen(false);
    setPayClaim(null);
  };

  const closeViewModal = () => {
    setViewClaimId(null);
  };

  // Summary card

  const SummaryCard = ({
    title,
    count,
    icon,
    color,
  }: {
    title: string;
    count: React.ReactNode;
    icon: React.ReactNode;
    color: string;
  }) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {title}
          </p>
          <h3 className="mt-1 text-2xl font-bold text-[#153E63]">
            {count}
          </h3>
        </div>

        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${color}`}>
          {icon}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Header */}

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <ReceiptText className="h-5 w-5" />
            </div>

            <div>
              <h1 className="border-b-2 border-[#FF7900] pb-2 text-2xl font-bold tracking-[-0.03em] text-[#153E63] sm:text-3xl">
                Expense Claims
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Review and manage employee expense claims.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchClaims}
            disabled={isLoading}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#153E63] shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
            />
            Refresh
          </button>
        </div>

        {/* Summary Cards */}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <SummaryCard
            title="Total Claims"
            count={stats.total}
            icon={<ReceiptText size={20} />}
            color="bg-slate-100 text-slate-700"
          />

          <SummaryCard
            title="Pending"
            count={stats.pending}
            icon={<Clock size={20} />}
            color="bg-amber-100 text-amber-700"
          />

          <SummaryCard
            title="Approved"
            count={stats.approved}
            icon={<CheckCircle2 size={20} />}
            color="bg-emerald-100 text-emerald-700"
          />

          <SummaryCard
            title="Rejected"
            count={stats.rejected}
            icon={<XCircle size={20} />}
            color="bg-rose-100 text-rose-700"
          />

          <SummaryCard
            title="Paid"
            count={stats.paid}
            icon={<Wallet size={20} />}
            color="bg-blue-100 text-blue-700"
          />

          <SummaryCard
            title="Total Claimed Amount"
            count={formatCurrency(stats.totalAmount)}
            icon={<Wallet size={20} />}
            color="bg-blue-100 text-blue-700"
          />
        </div>

        {/* Tabs */}

        <div className="flex justify-center">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">

            <button
              type="button"
              onClick={() => handleTabChange("approval")}
              className={`inline-flex min-w-[180px] justify-center cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "approval"
                  ? "bg-[#153E63] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#153E63]"
              }`}
            >
              <Users className="h-4 w-4" />
              <span>Team Approval</span>

              <span className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "approval"
                  ? "bg-white/20 text-white"
                  : "bg-amber-100 text-amber-700"
              }`}>
                {stats.pending + stats.approved}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("history")}
              className={`inline-flex min-w-[180px] justify-center cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "history"
                  ? "bg-[#153E63] text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50 hover:text-[#153E63]"
              }`}
            >
              <History className="h-4 w-4" />
              <span>Claim History</span>

              <span className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === "history"
                  ? "bg-white/20 text-white"
                  : "bg-blue-100 text-blue-700"
              }`}>
                {stats.paid + stats.rejected}
              </span>
            </button>

          </div>
        </div>

        {/* Main Card */}

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">

          {/* Search and Filter */}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-[#153E63]">
                {activeTab === "approval"
                  ? "Team Expense Claims"
                  : "Claim History"}
              </h2>

              <p className="mt-1 text-xs text-slate-500">
                {activeTab === "approval"
                  ? "Review pending claims and process approved reimbursements."
                  : "Showing paid and rejected expense claims."}
              </p>
            </div>

            <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search employee or claim..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white"
                />
              </div>

              <div className="w-full sm:w-44">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
                >
                  <option value="All">All Statuses</option>

                  {activeTab === "approval" ? (
                    <>
                      <option value="Pending">Pending</option>
                      <option value="Approved (Unpaid)">
                        Approved (Unpaid)
                      </option>
                    </>
                  ) : (
                    <>
                      <option value="Paid">Paid</option>
                      <option value="Rejected">Rejected</option>
                    </>
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Table */}

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin" />
                Loading expense claims...
              </div>
            ) : (
              <table className="min-w-[1050px] divide-y divide-slate-200 text-sm w-full">

                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Claim Code
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Employee
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Department
                    </th>

                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Claim Title
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Submitted Date
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Amount
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                      Status
                    </th>

                    <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 bg-white">
                  {pagedClaims.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-12 text-center text-slate-500"
                      >
                        {activeTab === "approval"
                          ? "No expense claims found."
                          : "No paid or rejected expense claims found."}
                      </td>
                    </tr>
                  ) : (
                    pagedClaims.map((claim) => (
                      <tr
                        key={claim.id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-[#153E63]">
                          {claim.claimCode || "-"}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="font-semibold text-slate-800">
                            {claim.employeeName || "-"}
                          </div>

                          <div className="text-xs text-slate-500">
                            {claim.employeeCode || "-"}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                          {claim.departmentName || "-"}
                        </td>

                        <td className="max-w-[220px] px-4 py-3.5 text-slate-600">
                          <span className="line-clamp-2">
                            {claim.claimTitle || "-"}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                          {formatDate(claim.submittedDate)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-800">
                          {formatCurrency(claim.totalAmount)}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${getStatusClasses(
                              claim.status
                            )}`}
                          >
                            {getDisplayStatus(claim.status)}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-2">

                            {/* View */}

                            <button
                              type="button"
                              title="View Claim"
                              onClick={() => handleView(claim)}
                              className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-[#153E63]/20 bg-[#153E63]/5 p-2 text-[#153E63] transition hover:bg-[#153E63]/10"
                            >
                              <Eye className="h-4 w-4" />
                            </button>

                            {/* Pending: Approve / Reject */}

                            {activeTab === "approval" &&
                              isPending(claim.status) && (
                                <>
                                  <button
                                    type="button"
                                    title="Approve Claim"
                                    onClick={() =>
                                      handleDecision(claim, "approve")
                                    }
                                    className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-100"
                                  >
                                    <CheckCircle2 className="h-4 w-4" />
                                  </button>

                                  <button
                                    type="button"
                                    title="Reject Claim"
                                    onClick={() =>
                                      handleDecision(claim, "reject")
                                    }
                                    className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-700 transition hover:bg-rose-100"
                                  >
                                    <XCircle className="h-4 w-4" />
                                  </button>
                                </>
                              )}

                            {/* Approved: Mark as Paid */}

                            {activeTab === "approval" &&
                              isApprovedUnpaid(claim.status) && (
                                <button
                                  type="button"
                                  title="Mark as Paid"
                                  onClick={() => handlePay(claim)}
                                  className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-100"
                                >
                                  <Wallet className="h-4 w-4" />
                                </button>
                              )}

                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          {/* Pagination */}

          {!isLoading && (
            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">

              <div className="text-xs text-slate-500">
                Showing{" "}
                <span className="font-semibold text-[#153E63]">
                  {filteredClaims.length === 0 ? 0 : startIndex + 1}
                </span>
                {" "}to{" "}
                <span className="font-semibold text-[#153E63]">
                  {Math.min(startIndex + rowsPerPage, filteredClaims.length)}
                </span>
                {" "}of{" "}
                <span className="font-semibold text-[#153E63]">
                  {filteredClaims.length}
                </span>
                {" "}claims
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">

                <div className="flex items-center gap-2">
                  <span className="whitespace-nowrap text-xs text-slate-500">
                    Rows per page
                  </span>

                  <select
                    value={rowsPerPage}
                    onChange={(e) => {
                      setRowsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none focus:border-[#153E63]"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() =>
                      setCurrentPage((page) => Math.max(1, page - 1))
                    }
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-[#153E63] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>

                  <span className="px-2 text-xs font-semibold text-[#153E63]">
                    Page {safePage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setCurrentPage((page) =>
                        Math.min(totalPages, page + 1)
                      )
                    }
                    className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-[#153E63] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

              </div>
            </div>
          )}

        </div>
      </div>

      {/* View Claim Modal */}

      <ViewExpenseClaimModal
        isOpen={viewClaimId !== null}
        claimId={viewClaimId}
        canReview={activeTab === "approval"}
        onClose={closeViewModal}
        onApproveClick={(claim) => {
          closeViewModal();
          handleDecision(claim, "approve");
        }}
        onRejectClick={(claim) => {
          closeViewModal();
          handleDecision(claim, "reject");
        }}
        onPayClick={(claim) => {
          closeViewModal();
          handlePay(claim);
        }}
      />

      {/* Approve / Reject Modal */}

      <ExpenseClaimDecisionModal
        isOpen={isDecisionOpen}
        mode={decisionMode}
        claim={decisionClaim}
        onClose={closeDecisionModal}
        onSuccess={handleDecisionSuccess}
      />

      {/* Pay Modal */}

      <PayExpenseClaimModal
        isOpen={isPayOpen}
        claim={payClaim}
        onClose={closePayModal}
        onSuccess={handlePaySuccess}
      />

    </div>
  );
};

export default AdminExpenseClaimPage;
