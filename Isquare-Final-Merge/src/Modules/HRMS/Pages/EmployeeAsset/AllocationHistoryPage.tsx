
import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Laptop,
  History,
} from "lucide-react";
import { FaEye } from "react-icons/fa";
import { toast } from "sonner";
import { useNavigate, useLocation } from "react-router-dom";

import {
  getEmployeeAssetHistory,
  type EmployeeAssetItem,
} from "./Services/EmployeeAssetService";

import EmployeeAssetModal from "./EmployeeAssetModal";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";

const getHistoryStatusBadge = (status: string): string => {
  const norm = status.trim().toLowerCase();

  if (norm === "returned") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }

  if (norm === "lost") {
    return "border-rose-200 bg-rose-50 text-rose-700";
  }

  return "border-emerald-200 bg-emerald-50 text-emerald-700";
};

const formatDate = (date?: string | null): string => {
  if (!date) return "-";

  return date.split("T")[0];
};

const AllocationHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const isActivePage =
    location.pathname === "/hrms/employee-assets/active";

  const isHistoryPage =
    location.pathname === "/hrms/employee-assets/history";

  const [items, setItems] = useState<EmployeeAssetItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [selectedItem, setSelectedItem] =
    useState<EmployeeAssetItem | null>(null);

  const [viewOpen, setViewOpen] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");

  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Fetch Allocation History
  const fetchHistory = useCallback(async () => {
    setIsLoading(true);

    try {
      const data = await getEmployeeAssetHistory({
        search: searchQuery,
        status: statusFilter,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });

      setItems(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message ||
          "Failed to load allocation history."
        : "Failed to load allocation history.";

      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, statusFilter, fromDate, toDate]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  // Reset Page on Filter Change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, fromDate, toDate, itemsPerPage]);

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(items.length / itemsPerPage)
  );

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;

    return items.slice(start, start + itemsPerPage);
  }, [items, currentPage, itemsPerPage]);

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Employee Asset – Allocation History
            </h2>
          </div>
        </div>

        {/* Employee Asset Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 px-2 sm:px-4">

          {/* Active Allocations Tab */}
          <button
            type="button"
            onClick={() =>
              navigate("/hrms/employee-assets/active")
            }
            className={`relative inline-flex cursor-pointer items-center gap-2 px-4 py-4 text-sm font-bold transition-all duration-200 sm:px-5 ${
              isActivePage
                ? "text-blue-600"
                : "text-slate-500 hover:text-blue-600"
            }`}
          >
            <Laptop className="h-[18px] w-[18px]" />
            <span>Active Allocations</span>

            {isActivePage && (
              <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-t-full bg-blue-600" />
            )}
          </button>

          {/* Allocation History Tab */}
          <button
            type="button"
            onClick={() =>
              navigate("/hrms/employee-assets/history")
            }
            className={`relative inline-flex cursor-pointer items-center gap-2 px-4 py-4 text-sm font-bold transition-all duration-200 sm:px-5 ${
              isHistoryPage
                ? "text-blue-600"
                : "text-slate-500 hover:text-blue-600"
            }`}
          >
            <History className="h-[18px] w-[18px]" />
            <span>Allocation History</span>

            {isHistoryPage && (
              <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-t-full bg-blue-600" />
            )}
          </button>
        </div>

        {/* Search and Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

            {/* Search */}
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee, asset, code..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2.5">

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Allocated">Allocated</option>
                <option value="Returned">Returned</option>
                <option value="Lost">Lost</option>
              </select>

              {/* From Date */}
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
                title="From Allocation Date"
              />

              {/* To Date */}
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
                title="To Allocation Date"
              />

              {/* Rows Per Page */}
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

          {/* Allocation History Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">

              {/* Table Header */}
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Employee
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Asset Code
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Asset Name
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Allocated
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Expected Return
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Actual Return
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Closure Date
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Status
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>

              {/* Table Body */}
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-12 text-center text-slate-500"
                    >
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading allocation history...
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-12 text-center text-slate-500"
                    >
                      No allocation history records found.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => (
                    <tr
                      key={item.employeeAssetID}
                      className="transition hover:bg-slate-50/80"
                    >
                      {/* Employee */}
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {item.employeeName || "-"}
                        </div>
                        <div className="text-xs text-slate-400">
                          {item.employeeCode || ""}
                        </div>
                      </td>

                      {/* Asset Code */}
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700">
                        {item.assetCode || "-"}
                      </td>

                      {/* Asset Name */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                        {item.assetName || "-"}
                      </td>

                      {/* Allocated */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(item.allocationDate)}
                      </td>

                      {/* Expected Return */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(item.expectedReturnDate)}
                      </td>

                      {/* Actual Return */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(item.actualReturnDate)}
                      </td>

                      {/* Closure Date */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {formatDate(item.closureDate)}
                      </td>

                      {/* Status */}
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getHistoryStatusBadge(
                            item.allocationStatus
                          )}`}
                        >
                          {item.allocationStatus}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedItem(item);
                            setViewOpen(true);
                          }}
                          className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                          title="View Details"
                        >
                          <FaEye className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-slate-600 sm:flex-row">

            <span>
              Showing{" "}
              {items.length === 0
                ? 0
                : (currentPage - 1) * itemsPerPage + 1}{" "}
              to{" "}
              {Math.min(currentPage * itemsPerPage, items.length)} of{" "}
              {items.length} entries
            </span>

            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() =>
                  setCurrentPage((p) => Math.max(1, p - 1))
                }
                className="cursor-pointer rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40"
                title="Previous Page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <span className="px-2 font-medium text-slate-700">
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) =>
                    Math.min(totalPages, p + 1)
                  )
                }
                className="cursor-pointer rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40"
                title="Next Page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Employee Asset View Modal */}
      <EmployeeAssetModal
        isOpen={viewOpen}
        mode="view"
        selectedItem={selectedItem}
        employees={[]}
        availableAssets={[]}
        onClose={() => setViewOpen(false)}
        onSuccess={() => setViewOpen(false)}
      />
    </div>
  );
};

export default AllocationHistoryPage;
