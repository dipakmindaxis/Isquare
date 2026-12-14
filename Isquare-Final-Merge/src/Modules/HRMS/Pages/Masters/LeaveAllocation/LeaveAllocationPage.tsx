import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  getLeaveAllocations,
  deleteLeaveAllocation,
  type LeaveAllocationItem,
} from "./Services/LeaveAllocationService";
import {
  getEmployeeSelectionList,
  getLeaveTypes,
  type EmployeeSelectItem,
  type LeaveTypeItem,
} from "../../../Services/MasterDataService";
import LeaveAllocationModal, {
  type LeaveAllocationModalMode,
} from "./LeaveAllocationModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

const LeaveAllocationPage: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("LeaveAllocation", "CanAdd");
  const canEdit = hasPermission("LeaveAllocation", "CanEdit");
  const canDelete = hasPermission("LeaveAllocation", "CanDelete");

  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () => [
      currentYear - 1,
      currentYear,
      currentYear + 1,
      currentYear + 2,
    ],
    [currentYear],
  );

  const [financialYear, setFinancialYear] = useState<number>(currentYear);
  const [selectedLeaveTypeId, setSelectedLeaveTypeId] = useState<string>("");

  const [items, setItems] = useState<LeaveAllocationItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<LeaveAllocationModalMode>("add");
  const [selectedItem, setSelectedItem] = useState<LeaveAllocationItem | null>(
    null,
  );
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchDropdowns = useCallback(async () => {
    try {
      const [empList, typeList] = await Promise.all([
        getEmployeeSelectionList(),
        getLeaveTypes(),
      ]);
      setEmployees(empList);
      setLeaveTypes(typeList);
    } catch {
      toast.error("Failed to load employee or leave type options.");
    }
  }, []);

  const fetchAllocations = useCallback(async () => {
    setIsLoading(true);
    try {
      const ltId = selectedLeaveTypeId ? Number(selectedLeaveTypeId) : null;
      const data = await getLeaveAllocations(financialYear, ltId);
      setItems(data);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to fetch leave allocations."
        : "Failed to fetch leave allocations.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, [financialYear, selectedLeaveTypeId]);

  useEffect(() => {
    fetchDropdowns();
  }, [fetchDropdowns]);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  const filteredItems = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      if (!term) return true;
      return (
        item.employeeName.toLowerCase().includes(term) ||
        item.leaveTypeName.toLowerCase().includes(term) ||
        String(item.financialYear).includes(term)
      );
    });
  }, [items, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage, financialYear, selectedLeaveTypeId]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const handleOpenAdd = () => {
    setSelectedItem(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const handleOpenView = (item: LeaveAllocationItem) => {
    setSelectedItem(item);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleOpenEdit = (item: LeaveAllocationItem) => {
    setSelectedItem(item);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleDeleteRequest = (item: LeaveAllocationItem) => {
    setSelectedItem(item);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      const res = await deleteLeaveAllocation(selectedItem.assignLeaveTypeID);
      toast.success(res.message || "Leave allocation deleted successfully.");
      setIsConfirmModalOpen(false);
      setSelectedItem(null);
      fetchAllocations();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete leave allocation."
        : "Failed to delete leave allocation.";
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-[#e4e8e1] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <CalendarCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-800">
                Leave Allocation
              </h1>
              <p className="text-xs text-slate-500">
                Allocate and manage employee-wise annual leave quotas
              </p>
            </div>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#10304d]"
            >
              <Plus className="h-4 w-4" />
              Allocate Leave
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee or leave type..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={financialYear}
                onChange={(e) => setFinancialYear(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              >
                {yearOptions.map((yr) => (
                  <option key={yr} value={yr}>
                    FY {yr}
                  </option>
                ))}
              </select>

              <select
                value={selectedLeaveTypeId}
                onChange={(e) => setSelectedLeaveTypeId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              >
                <option value="">All Leave Types</option>
                {leaveTypes.map((lt) => (
                  <option key={lt.id} value={String(lt.id)}>
                    {lt.leaveTypeName}
                  </option>
                ))}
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
                    Employee Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Leave Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Allocated Days
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Financial Year
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading leave allocations...
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      No leave allocations found for FY {financialYear}.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item, idx) => (
                    <tr
                      key={item.assignLeaveTypeID}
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
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#153E63]">
                        {item.allocatedDays}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {item.financialYear}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenView(item)}
                            className={actionButtonStyles.view}
                            title="View"
                          >
                            <FaEye className="h-3.5 w-3.5" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className={actionButtonStyles.edit}
                              title="Edit"
                            >
                              <FaEdit className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRequest(item)}
                              className={actionButtonStyles.delete}
                              title="Delete"
                            >
                              <FaTrash className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filteredItems.length > 0 && (
            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row">
              <span>
                Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                {Math.min(currentPage * itemsPerPage, filteredItems.length)} of{" "}
                {filteredItems.length} entries
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 font-semibold text-slate-700">
                  Page {currentPage} of {totalPages || 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <LeaveAllocationModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchAllocations}
        item={selectedItem}
        mode={modalMode}
        employees={employees}
        leaveTypes={leaveTypes}
        defaultFinancialYear={financialYear}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Leave Allocation"
        message={`Are you sure you want to delete the leave allocation for "${selectedItem?.employeeName ?? ""}" (${selectedItem?.leaveTypeName ?? ""})?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default LeaveAllocationPage;
