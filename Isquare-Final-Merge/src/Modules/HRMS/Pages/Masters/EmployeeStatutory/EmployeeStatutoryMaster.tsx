import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  fetchEmployeeStatutoryByEmployeeId,
  deleteEmployeeStatutoryByEmployeeId,
  type StatutoryDetails,
} from "./Services/EmployeeStatutoryMasterService";
import {
  getEmployeeSelectionList,
  type EmployeeSelectItem,
} from "../../../Services/MasterDataService";
import {
  getAllStatutorySettings,
  type StatutorySettingItem,
} from "../Statutory/Services/StatutorySettingService";
import EmployeeStatutoryModal, {
  type EmployeeStatutoryModalMode,
} from "./EmployeeStatutoryModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

const EmployeeStatutoryMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("EmployeeStatutory", "CanAdd");
  const canEdit = hasPermission("EmployeeStatutory", "CanEdit");
  const canDelete = hasPermission("EmployeeStatutory", "CanDelete");

  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [statutorySettings, setStatutorySettings] = useState<
    StatutorySettingItem[]
  >([]);
  const [statutoryByEmployee, setStatutoryByEmployee] = useState<
    Record<number, StatutoryDetails | null>
  >({});
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<EmployeeStatutoryModalMode>("add");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<number | null>(
    null,
  );
  const [selectedDetails, setSelectedDetails] =
    useState<StatutoryDetails | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [deleteTargetEmployee, setDeleteTargetEmployee] =
    useState<EmployeeSelectItem | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchInitialData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [empList, settingsList] = await Promise.all([
        getEmployeeSelectionList(),
        getAllStatutorySettings().catch(() => [] as StatutorySettingItem[]),
      ]);
      setEmployees(empList);
      setStatutorySettings(settingsList);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to load employees."
        : "Failed to load employees.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const filteredEmployees = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return employees.filter((emp) => {
      if (!term) return true;
      return (
        emp.fullName.toLowerCase().includes(term) ||
        emp.employeeCode.toLowerCase().includes(term) ||
        emp.designation.toLowerCase().includes(term)
      );
    });
  }, [employees, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage]);

  const totalPages = Math.ceil(filteredEmployees.length / itemsPerPage);
  const paginatedEmployees = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredEmployees.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredEmployees, currentPage, itemsPerPage]);

  const fetchPageStatutoryDetails = useCallback(
    async (pageEmps: EmployeeSelectItem[]) => {
      if (pageEmps.length === 0) return;
      setIsLoadingDetails(true);
      try {
        const results = await Promise.all(
          pageEmps.map(async (emp) => {
            try {
              const details = await fetchEmployeeStatutoryByEmployeeId(emp.id);
              return { employeeId: emp.id, details };
            } catch {
              return { employeeId: emp.id, details: null };
            }
          }),
        );
        setStatutoryByEmployee((prev) => {
          const next = { ...prev };
          for (const entry of results) {
            next[entry.employeeId] = entry.details;
          }
          return next;
        });
      } finally {
        setIsLoadingDetails(false);
      }
    },
    [],
  );

  useEffect(() => {
    fetchPageStatutoryDetails(paginatedEmployees);
  }, [paginatedEmployees, fetchPageStatutoryDetails]);

  const handleOpenAddGlobal = () => {
    setSelectedEmployeeId(null);
    setSelectedDetails(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const handleOpenAddForEmployee = (empId: number) => {
    setSelectedEmployeeId(empId);
    setSelectedDetails(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const handleOpenView = (empId: number, details: StatutoryDetails) => {
    setSelectedEmployeeId(empId);
    setSelectedDetails(details);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleOpenEdit = (empId: number, details: StatutoryDetails) => {
    setSelectedEmployeeId(empId);
    setSelectedDetails(details);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleDeleteRequest = (emp: EmployeeSelectItem) => {
    setDeleteTargetEmployee(emp);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetEmployee) return;
    try {
      await deleteEmployeeStatutoryByEmployeeId(deleteTargetEmployee.id);
      toast.success("Employee statutory details deleted successfully.");
      setIsConfirmModalOpen(false);
      setDeleteTargetEmployee(null);
      fetchPageStatutoryDetails(paginatedEmployees);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete statutory details."
        : "Failed to delete statutory details.";
      toast.error(message);
    }
  };

  return (
    <div className="min-h-screen bg-[#e4e8e1] p-4 sm:p-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-800">
                Employee Statutory Details
              </h1>
              <p className="text-xs text-slate-500">
                Manage employee Aadhaar, PAN, UAN, PF, and ESI statutory records
              </p>
            </div>
          </div>

          {canAdd && (
            <button
              type="button"
              onClick={handleOpenAddGlobal}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#10304d]"
            >
              <Plus className="h-4 w-4" />
              Add Statutory Details
            </button>
          )}
        </div>

        {statutorySettings.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
              Applicable Statutory Master Settings
            </h2>
            <div className="flex flex-wrap gap-2">
              {statutorySettings.map((setting) => (
                <div
                  key={setting.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                >
                  <span className="font-semibold text-slate-700">
                    {setting.settingName}:
                  </span>{" "}
                  <span className="font-bold text-[#153E63]">
                    {setting.settingValue}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search employee name, code, designation..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3.5 text-sm text-slate-700 outline-none transition focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div className="flex items-center gap-2.5">
              {isLoadingDetails && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#153E63]" />
                  Syncing records...
                </span>
              )}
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
                    Aadhaar No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    PAN No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    UAN No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">
                    PF / ESI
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
                      Loading employee statutory records...
                    </td>
                  </tr>
                ) : paginatedEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      No employees found.
                    </td>
                  </tr>
                ) : (
                  paginatedEmployees.map((emp, idx) => {
                    const details = statutoryByEmployee[emp.id] ?? null;
                    return (
                      <tr
                        key={emp.id}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {(currentPage - 1) * itemsPerPage + idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-800">
                            {emp.fullName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {emp.employeeCode || "-"}
                            {emp.designation ? ` • ${emp.designation}` : ""}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                          {details?.aadhaarNumber || "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-700">
                          {details?.panNumber || "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {details?.uanNo || "-"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {details
                            ? `PF: ${details.pfNo || "-"} | ESI: ${details.esiNo || "-"}`
                            : "Not Configured"}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {details ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenView(emp.id, details)}
                                  className={actionButtonStyles.view}
                                  title="View"
                                >
                                  <FaEye className="h-3.5 w-3.5" />
                                </button>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(emp.id, details)}
                                    className={actionButtonStyles.edit}
                                    title="Edit"
                                  >
                                    <FaEdit className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteRequest(emp)}
                                    className={actionButtonStyles.delete}
                                    title="Delete"
                                  >
                                    <FaTrash className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </>
                            ) : (
                              canAdd && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenAddForEmployee(emp.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#153E63]/10 px-2.5 py-1.5 text-xs font-semibold text-[#153E63] transition hover:bg-[#153E63] hover:text-white"
                                >
                                  <Plus className="h-3 w-3" />
                                  Configure
                                </button>
                              )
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

          {filteredEmployees.length > 0 && (
            <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500 sm:flex-row">
              <span>
                Showing {(currentPage - 1) * itemsPerPage + 1} to{" "}
                {Math.min(currentPage * itemsPerPage, filteredEmployees.length)}{" "}
                of {filteredEmployees.length} entries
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

      <EmployeeStatutoryModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={() => fetchPageStatutoryDetails(paginatedEmployees)}
        employees={employees}
        selectedEmployeeId={selectedEmployeeId}
        statutoryDetails={selectedDetails}
        mode={modalMode}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Statutory Details"
        message={`Are you sure you want to delete statutory details for "${deleteTargetEmployee?.fullName ?? ""}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default EmployeeStatutoryMaster;
