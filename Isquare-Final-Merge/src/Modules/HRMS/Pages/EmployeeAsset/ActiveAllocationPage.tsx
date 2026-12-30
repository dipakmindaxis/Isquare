
import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  AlertTriangle,
  Laptop,
  History,
} from "lucide-react";
import { FaEye } from "react-icons/fa";
import { toast } from "sonner";
import { useNavigate, useLocation } from "react-router-dom";

import {
  getActiveEmployeeAssets,
  getAvailableAssetsForAllocation,
  getEligibleEmployeesForAllocation,
  type AvailableAssetOption,
  type EligibleEmployeeOption,
  type EmployeeAssetItem,
} from "./Services/EmployeeAssetService";

import EmployeeAssetModal, {
  type EmployeeAssetModalMode,
} from "./EmployeeAssetModal";

import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../hooks/usePermissions";

const ActiveAllocationPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const { hasPermission } = usePermissions();

  const canAdd = hasPermission("EmployeeAsset", "CanAdd");
  const canEdit = hasPermission("EmployeeAsset", "CanEdit");

  const isActivePage =
    location.pathname === "/hrms/employee-assets/active";

  const isHistoryPage =
    location.pathname === "/hrms/employee-assets/history";

  const [items, setItems] = useState<EmployeeAssetItem[]>([]);
  const [employees, setEmployees] = useState<EligibleEmployeeOption[]>([]);
  const [availableAssets, setAvailableAssets] = useState<
    AvailableAssetOption[]
  >([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] =
    useState<EmployeeAssetModalMode>("assign");
  const [selectedItem, setSelectedItem] =
    useState<EmployeeAssetItem | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Fetch Dropdown Data
  const fetchDropdowns = useCallback(async () => {
    try {
      const [empList, assetList] = await Promise.all([
        getEligibleEmployeesForAllocation().catch(() => []),
        getAvailableAssetsForAllocation().catch(() => []),
      ]);

      setEmployees(empList);
      setAvailableAssets(assetList);
    } catch {
      // Non-blocking
    }
  }, []);

  // Fetch Active Allocations
  const fetchActiveAllocations = useCallback(async () => {
    setIsLoading(true);

    try {
      const data = await getActiveEmployeeAssets();
      setItems(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message ||
          "Failed to load active allocations."
        : "Failed to load active allocations.";

      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDropdowns();
    fetchActiveAllocations();
  }, [fetchDropdowns, fetchActiveAllocations]);

  // Search Filter
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    if (!q) return items;

    return items.filter(
      (item) =>
        (item.employeeName ?? "").toLowerCase().includes(q) ||
        (item.employeeCode ?? "").toLowerCase().includes(q) ||
        (item.assetName ?? "").toLowerCase().includes(q) ||
        (item.assetCode ?? "").toLowerCase().includes(q) ||
        (item.category ?? "").toLowerCase().includes(q) ||
        (item.departmentName ?? "").toLowerCase().includes(q) ||
        (item.allocationStatus ?? "").toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  // Reset Page on Search
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage]);

  // Pagination
  const totalPages = Math.max(
    1,
    Math.ceil(filteredItems.length / itemsPerPage)
  );

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;

    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Employee Asset – Active Allocation
            </h2>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={() => {
                setModalMode("assign");
                setSelectedItem(null);
                setModalOpen(true);
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454]"
            >
              <Plus className="h-4 w-4" />
              <span>Allocate Asset</span>
            </button>
          )}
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

            <span>Active Allocations ({items.length})</span>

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

        {/* Search and Pagination Filter */}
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

            {/* Rows Per Page */}
            <select
              value={itemsPerPage}
              onChange={(e) =>
                setItemsPerPage(Number(e.target.value))
              }
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
            >
              <option value={10}>10 / page</option>
              <option value={25}>25 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>

          {/* Active Allocation Table */}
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
                    Category
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Allocation Date
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Expected Return
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Status
                  </th>

                  <th className="whitespace-nowrap px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>

              {/* Table Body */}
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-12 text-center text-slate-500"
                    >
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading active allocations...
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-12 text-center text-slate-500"
                    >
                      No active asset allocations found.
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
                          {item.employeeName}
                        </div>

                        <div className="text-xs text-slate-400">
                          {item.employeeCode}
                          {item.departmentName
                            ? ` • ${item.departmentName}`
                            : ""}
                        </div>
                      </td>

                      {/* Asset Code */}
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-[#153E63]">
                        {item.assetCode || "-"}
                      </td>

                      {/* Asset Name */}
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                        {item.assetName || "-"}
                      </td>

                      {/* Category */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {item.category || "-"}
                      </td>

                      {/* Allocation Date */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {item.allocationDate
                          ? item.allocationDate.split("T")[0]
                          : "-"}
                      </td>

                      {/* Expected Return */}
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {item.expectedReturnDate
                          ? item.expectedReturnDate.split("T")[0]
                          : "-"}
                      </td>

                      {/* Status */}
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.isOverdue
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          {item.isOverdue
                            ? `${item.allocationStatus} (Overdue)`
                            : item.allocationStatus}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">

                          {/* View */}
                          <button
                            type="button"
                            onClick={() => {
                              setModalMode("view");
                              setSelectedItem(item);
                              setModalOpen(true);
                            }}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                            title="View Details"
                          >
                            <FaEye className="h-3.5 w-3.5" />
                          </button>

                          {/* Return and Lost */}
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalMode("return");
                                  setSelectedItem(item);
                                  setModalOpen(true);
                                }}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-600 hover:text-white"
                                title="Return Asset"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Return</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setModalMode("lost");
                                  setSelectedItem(item);
                                  setModalOpen(true);
                                }}
                                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-600 hover:text-white"
                                title="Mark Lost"
                              >
                                <AlertTriangle className="h-3.5 w-3.5" />
                                <span>Lost</span>
                              </button>
                            </>
                          )}
                        </div>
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
              {filteredItems.length === 0
                ? 0
                : (currentPage - 1) * itemsPerPage + 1}{" "}
              to{" "}
              {Math.min(
                currentPage * itemsPerPage,
                filteredItems.length
              )}{" "}
              of {filteredItems.length} entries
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

      {/* Employee Asset Modal */}
      <EmployeeAssetModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedItem={selectedItem}
        employees={employees}
        availableAssets={availableAssets}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          fetchDropdowns();
          fetchActiveAllocations();
        }}
      />
    </div>
  );
};

export default ActiveAllocationPage;
