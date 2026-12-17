import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  getAllOnboardings,
  getMyOnboarding,
  deleteOnboarding,
  type OnboardingSummaryItem,
} from "./Services/OnboardingService";
import {
  getEmployeeSelectionList,
  getActiveOnboardingChecklists,
  type EmployeeSelectItem,
  type OnboardingChecklistOption,
} from "../../Services/MasterDataService";
import OnboardingModal, { type OnboardingModalMode } from "./OnboardingModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

const OnboardingPage: React.FC = () => {
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const [items, setItems] = useState<OnboardingSummaryItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [checklists, setChecklists] = useState<OnboardingChecklistOption[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<OnboardingModalMode>("initiate");
  const [selectedItem, setSelectedItem] =
    useState<OnboardingSummaryItem | null>(null);
  const [itemToDelete, setItemToDelete] =
    useState<OnboardingSummaryItem | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  const fetchDropdowns = useCallback(async () => {
    try {
      const [empList, clList] = await Promise.all([
        getEmployeeSelectionList().catch(() => []),
        getActiveOnboardingChecklists().catch(() => []),
      ]);
      setEmployees(empList);
      setChecklists(clList.filter((c) => c.isActive));
    } catch {
      // ignore
    }
  }, []);

  const fetchOnboardings = useCallback(async () => {
    setIsLoading(true);
    try {
      if (isAdminOrHr) {
        const list = await getAllOnboardings();
        setItems(list);
      } else {
        const my = await getMyOnboarding();
        setItems(my ? [my] : []);
      }
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load onboarding records."
        : "Failed to load onboarding records.";
      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAdminOrHr]);

  useEffect(() => {
    fetchDropdowns();
    fetchOnboardings();
  }, [fetchDropdowns, fetchOnboardings]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.employeeName.toLowerCase().includes(q) ||
        item.employeeCode.toLowerCase().includes(q) ||
        (item.departmentName || "").toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        item.status.trim().toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [items, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteOnboarding(itemToDelete.id);
      toast.success("Onboarding record deleted successfully.");
      setItemToDelete(null);
      fetchOnboardings();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to delete onboarding record."
        : "Failed to delete onboarding record.";
      toast.error(msg);
      setItemToDelete(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Onboarding
            </h2>
          </div>

          {isAdminOrHr && (
            <button
              type="button"
              onClick={() => {
                setModalMode("initiate");
                setSelectedItem(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Initiate Onboarding</span>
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
                placeholder="Search employee, code, department..."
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
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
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
                    Department
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Joining Date
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    Progress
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
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                      Loading onboarding records...
                    </td>
                  </tr>
                ) : paginatedItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No onboarding records found.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {(currentPage - 1) * itemsPerPage + idx + 1}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="font-medium text-slate-800">
                          {item.employeeName}
                        </div>
                        <div className="text-xs text-slate-400">
                          {item.employeeCode}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {item.departmentName || "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                        {item.joiningDate ? item.joiningDate.split("T")[0] : "-"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full bg-[#FF7900]"
                              style={{ width: `${item.progress}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-700">
                            {item.completedChecklistItems}/{item.totalChecklistItems} ({item.progress}%)
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.status.toLowerCase() === "completed"
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : item.status.toLowerCase() === "in progress"
                                ? "border-blue-200 bg-blue-50 text-blue-700"
                                : "border-amber-200 bg-amber-50 text-amber-700"
                          }`}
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
                            title="View Details"
                          >
                            <FaEye className="h-3.5 w-3.5" />
                          </button>
                          {isAdminOrHr && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setModalMode("edit");
                                  setSelectedItem(item);
                                  setModalOpen(true);
                                }}
                                className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                                title="Edit"
                              >
                                <FaEdit className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setItemToDelete(item)}
                                className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                                title="Delete"
                              >
                                <FaTrash className="h-3.5 w-3.5" />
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

          <div className="mt-4 flex flex-col items-center justify-between gap-3 text-sm text-slate-600 sm:flex-row">
            <span>
              Showing{" "}
              {filteredItems.length === 0
                ? 0
                : (currentPage - 1) * itemsPerPage + 1}{" "}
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
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                className="rounded-lg border border-slate-200 p-1.5 transition hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <OnboardingModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedItem={selectedItem}
        employees={employees}
        checklists={checklists}
        isAdminOrHr={isAdminOrHr}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          fetchOnboardings();
        }}
      />

      <ConfirmationModal
        isOpen={Boolean(itemToDelete)}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Onboarding Record"
        message={`Are you sure you want to delete the onboarding record for ${itemToDelete?.employeeName || "this employee"}?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default OnboardingPage;
