
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import DataTable, { type TableColumn } from "react-data-table-component";
import {
  Plus,
  RefreshCw,
  Search,
  Eye,
  Pencil,
  Trash2,
  ReceiptText,
  CalendarDays,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";

import {
  getMyExpenseClaims,
  deleteExpenseClaim,
  type ExpenseClaim,
} from "./Service/ExpenseClaimService";

import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";

const PRIMARY_COLOR = "#153E63";
const ACCENT_COLOR = "#FF7900";

const customStyles = {
  table: {
    style: {
      backgroundColor: "#ffffff",
    },
  },
  headRow: {
    style: {
      backgroundColor: ACCENT_COLOR,
      color: "#ffffff",
      fontWeight: "600",
      fontSize: "12px",
      minHeight: "48px",
      borderBottomWidth: "0px",
    },
  },
  headCells: {
    style: {
      color: "#ffffff",
      fontWeight: "600",
      paddingLeft: "14px",
      paddingRight: "14px",
    },
  },
  rows: {
    style: {
      minHeight: "55px",
      fontSize: "13px",
      color: "#374151",
      "&:not(:last-of-type)": {
        borderBottomStyle: "solid",
        borderBottomWidth: "1px",
        borderBottomColor: "#e5e7eb",
      },
    },
    highlightOnHoverStyle: {
      backgroundColor: "#f8fafc",
      transitionDuration: "0.15s",
      outline: "none",
    },
  },
  cells: {
    style: {
      paddingLeft: "14px",
      paddingRight: "14px",
    },
  },
  pagination: {
    style: {
      borderTop: "1px solid #e5e7eb",
      fontSize: "13px",
      color: "#475569",
      minHeight: "56px",
    },
    pageButtonsStyle: {
      borderRadius: "8px",
      height: "32px",
      width: "32px",
      padding: "4px",
      margin: "2px",
      cursor: "pointer",
      transition: "all 0.2s",
      color: PRIMARY_COLOR,
      fill: PRIMARY_COLOR,
      backgroundColor: "#ffffff",
      "&:disabled": {
        cursor: "not-allowed",
        color: "#cbd5e1",
        fill: "#cbd5e1",
      },
      "&:hover:not(:disabled)": {
        backgroundColor: "#eff6ff",
      },
    },
  },
};

const actionButtonStyles: React.CSSProperties = {
  width: "32px",
  height: "32px",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid transparent",
  borderRadius: "8px",
  cursor: "pointer",
  marginRight: "6px",
  transition: "all 0.2s",
};

const formatDate = (date?: string | null) => {
  if (!date) return "-";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatAmount = (amount?: number | null) => {
  return `₹ ${Number(amount ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const normalizeStatus = (status?: string) =>
  (status ?? "").trim().toLowerCase();

const getStatusStyle = (status?: string) => {
  const normalizedStatus = normalizeStatus(status);

  if (normalizedStatus === "approved" ||
      normalizedStatus === "approved (unpaid)") {
    return {
      background: "#dcfce7",
      color: "#15803d",
    };
  }

  if (normalizedStatus === "rejected") {
    return {
      background: "#fee2e2",
      color: "#b91c1c",
    };
  }

  if (normalizedStatus === "paid") {
    return {
      background: "#dbeafe",
      color: "#1d4ed8",
    };
  }

  return {
    background: "#fef3c7",
    color: "#92400e",
  };
};

const getDisplayStatus = (status?: string) => {
  if (!status) return "Pending";

  if (
    normalizeStatus(status) === "approved" ||
    normalizeStatus(status) === "approved (unpaid)"
  ) {
    return "Approved (Unpaid)";
  }

  return status;
};

const ExpenseClaimPage: React.FC = () => {
  const navigate = useNavigate();

  const [claims, setClaims] = useState<ExpenseClaim[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedClaim, setSelectedClaim] = useState<ExpenseClaim | null>(
    null
  );

  const fetchClaims = useCallback(async () => {
    try {
      setLoading(true);

      const response = await getMyExpenseClaims();

      setClaims(Array.isArray(response) ? response : []);
    } catch (error: any) {
      console.error("Error fetching expense claims:", error);

      toast.error(
        error?.response?.data?.message ||
          "Failed to load expense claims."
      );

      setClaims([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClaims();
  }, [fetchClaims]);

  const filteredClaims = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    return claims.filter((claim) => {
      const matchesSearch =
        !search ||
        (claim.claimCode ?? "").toLowerCase().includes(search) ||
        (claim.claimTitle ?? "").toLowerCase().includes(search) ||
        (claim.purpose ?? "").toLowerCase().includes(search) ||
        (claim.status ?? "").toLowerCase().includes(search);

      const matchesStatus =
        statusFilter === "All" ||
        (
          statusFilter === "Approved" &&
          (
            normalizeStatus(claim.status) === "approved" ||
            normalizeStatus(claim.status) === "approved (unpaid)"
          )
        ) ||
        (
          statusFilter !== "Approved" &&
          normalizeStatus(claim.status) === normalizeStatus(statusFilter)
        );

      return matchesSearch && matchesStatus;
    });
  }, [claims, searchText, statusFilter]);

  const handleAdd = () => {
    navigate("/hrms/expense-claims/add");
  };

  const handleView = (claim: ExpenseClaim) => {
    navigate(`/hrms/expense-claims/view/${claim.id}`);
  };

 const handleEdit = (claim: ExpenseClaim) => {
  console.log("Selected Claim:", claim);
  console.log("Actual Status:", claim.status);
  console.log("Normalized Status:", normalizeStatus(claim.status));

  if (normalizeStatus(claim.status) !== "pending") {
    toast.warning("Only pending expense claims can be edited.");
    return;
  }

  navigate(`/hrms/expense-claims/edit/${claim.id}`);
};

  const openDeleteModal = (claim: ExpenseClaim) => {
    if (normalizeStatus(claim.status) !== "pending") {
      toast.warning("Only pending expense claims can be deleted.");
      return;
    }

    setSelectedClaim(claim);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!selectedClaim) return;

    try {
      await deleteExpenseClaim(selectedClaim.id);

      toast.success("Expense claim deleted successfully.");

      setShowDeleteModal(false);
      setSelectedClaim(null);

      await fetchClaims();
    } catch (error: any) {
      console.error("Error deleting expense claim:", error);

      toast.error(
        error?.response?.data?.message ||
          "Failed to delete expense claim."
      );
    }
  };

  const columns: TableColumn<ExpenseClaim>[] = [
    {
      name: "Sr. No.",
      width: "75px",
      center: true,
      cell: (_row, index) => index + 1,
    },
    {
      name: "Claim Code",
      selector: (row) => row.claimCode ?? "-",
      sortable: true,
      minWidth: "150px",
      cell: (row) => (
        <span className="font-semibold text-[#153E63]">
          {row.claimCode || "-"}
        </span>
      ),
    },
    {
      name: "Claim Title",
      selector: (row) => row.claimTitle ?? "",
      sortable: true,
      minWidth: "180px",
      wrap: true,
      cell: (row) => (
        <div className="py-2">
          <div className="font-medium text-gray-800">
            {row.claimTitle || "-"}
          </div>

          {row.purpose && (
            <div className="text-xs text-gray-500 mt-1">
              {row.purpose.length > 45
                ? `${row.purpose.substring(0, 45)}...`
                : row.purpose}
            </div>
          )}
        </div>
      ),
    },
    {
      name: "Claim Period",
      minWidth: "170px",
      sortable: true,
      selector: (row) => row.startDate ?? "",
      cell: (row) => (
        <div className="flex flex-col gap-1 text-xs">
          <span className="flex items-center gap-1">
            <CalendarDays size={13} className="text-gray-500" />
            {formatDate(row.startDate)}
          </span>

          <span className="text-gray-500 pl-4">
            To: {formatDate(row.endDate)}
          </span>
        </div>
      ),
    },
    {
      name: "Total Amount",
      selector: (row) => row.totalAmount ?? 0,
      sortable: true,
      right: true,
      minWidth: "140px",
      cell: (row) => (
        <span className="font-semibold text-gray-800">
          {formatAmount(row.totalAmount)}
        </span>
      ),
    },
    {
      name: "Submitted Date",
      selector: (row) => row.submittedDate ?? "",
      sortable: true,
      minWidth: "135px",
      cell: (row) => formatDate(row.submittedDate),
    },
    {
      name: "Status",
      selector: (row) => row.status ?? "",
      sortable: true,
      center: true,
      minWidth: "145px",
      cell: (row) => {
        const style = getStatusStyle(row.status);

        return (
          <span
            className="px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: style.background,
              color: style.color,
            }}
          >
            {getDisplayStatus(row.status)}
          </span>
        );
      },
    },
    {
      name: "Actions",
      center: true,
      width: "145px",
      cell: (row) => {
        const isPending = normalizeStatus(row.status) === "pending";

        return (
          <div className="flex items-center justify-center">
            <button
              type="button"
              title="View"
              onClick={() => handleView(row)}
              style={{
                ...actionButtonStyles,
                backgroundColor: "#eff6ff",
                borderColor: "#bfdbfe",
                color: PRIMARY_COLOR,
              }}
              className="hover:bg-blue-100"
            >
              <Eye size={16} />
            </button>

            {isPending && (
              <>
                <button
                  type="button"
                  title="Edit"
                  onClick={() => handleEdit(row)}
                  style={{
                    ...actionButtonStyles,
                    backgroundColor: "#fff7ed",
                    borderColor: "#fed7aa",
                    color: ACCENT_COLOR,
                  }}
                  className="hover:bg-orange-100"
                >
                  <Pencil size={15} />
                </button>

                <button
                  type="button"
                  title="Delete"
                  onClick={() => openDeleteModal(row)}
                  style={{
                    ...actionButtonStyles,
                    backgroundColor: "#fff1f2",
                    borderColor: "#fecdd3",
                    color: "#e11d48",
                    marginRight: 0,
                  }}
                  className="hover:bg-rose-100"
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const pendingCount = claims.filter(
    (claim) => normalizeStatus(claim.status) === "pending"
  ).length;

  const approvedCount = claims.filter(
    (claim) =>
      normalizeStatus(claim.status) === "approved" ||
      normalizeStatus(claim.status) === "approved (unpaid)"
  ).length;

  const paidCount = claims.filter(
    (claim) => normalizeStatus(claim.status) === "paid"
  ).length;

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-2 border-[#FF7900] pb-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-bold text-[#153E63] flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10">
                <ReceiptText size={24} className="text-[#153E63]" />
              </span>
              Expense Claims
            </h2>

            <p className="text-sm text-gray-500 mt-2 ml-1">
              Manage and track your expense claims.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchClaims}
              disabled={loading}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-[#153E63] text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin" : ""}
              />
              Refresh
            </button>

            <button
              type="button"
              onClick={handleAdd}
              className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-sm hover:opacity-90 transition-opacity"
              style={{ backgroundColor: PRIMARY_COLOR }}
            >
              <Plus size={17} />
              Add Expense Claim
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">
                  Total Claims
                </p>
                <h3 className="text-2xl font-bold text-[#153E63] mt-1">
                  {claims.length}
                </h3>
              </div>

              <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
                <ReceiptText size={22} className="text-[#153E63]" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">
                  Pending
                </p>
                <h3 className="text-2xl font-bold text-amber-600 mt-1">
                  {pendingCount}
                </h3>
              </div>

              <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center">
                <CalendarDays size={22} className="text-amber-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">
                  Approved (Unpaid)
                </p>
                <h3 className="text-2xl font-bold text-green-600 mt-1">
                  {approvedCount}
                </h3>
              </div>

              <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center">
                <ReceiptText size={22} className="text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">
                  Paid
                </p>
                <h3 className="text-2xl font-bold text-blue-600 mt-1">
                  {paidCount}
                </h3>
              </div>

              <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
                <ReceiptText size={22} className="text-blue-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Claims Table */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[#153E63]">
                  My Expense Claims
                </h3>

                <p className="text-xs text-slate-500 mt-1">
                  View and manage your submitted claims.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative">
                  <Search
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />

                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search claims..."
                    className="w-full sm:w-60 pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#153E63] transition-all"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-100 focus:border-[#153E63] transition-all"
                >
                  <option value="All">All Status</option>
                  <option value="Pending">Pending</option>
                  <option value="Approved">Approved (Unpaid)</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
            </div>
          </div>

          <DataTable
            columns={columns}
            data={filteredClaims}
            customStyles={customStyles}
            progressPending={loading}
            progressComponent={
              <div className="flex items-center justify-center gap-2 py-12 text-slate-500">
                <Loader2 size={20} className="animate-spin text-[#153E63]" />
                <span className="text-sm">Loading expense claims...</span>
              </div>
            }
            pagination
            paginationPerPage={10}
            paginationRowsPerPageOptions={[5, 10, 20, 50]}
            paginationComponentOptions={{
              rowsPerPageText: "Rows per page:",
              rangeSeparatorText: "of",
              selectAllRowsItem: false,
            }}
            highlightOnHover
            responsive
            persistTableHead
            noDataComponent={
              <div className="py-12 text-center">
                <ReceiptText
                  size={40}
                  className="mx-auto text-slate-300 mb-3"
                />

                <p className="text-slate-700 font-semibold">
                  No expense claims found
                </p>

                <p className="text-slate-400 text-sm mt-1">
                  {searchText || statusFilter !== "All"
                    ? "Try changing your search or filter."
                    : "Click Add Expense Claim to create your first claim."}
                </p>
              </div>
            }
          />
        </div>
      </div>

      {/* Delete Confirmation */}
      <ConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedClaim(null);
        }}
        onConfirm={handleDelete}
        title="Delete Expense Claim"
        message="Are you sure you want to delete this expense claim?"
      />
    </div>
  );
};

export default ExpenseClaimPage;
