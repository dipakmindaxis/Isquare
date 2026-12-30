import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  CheckCircle2,
  Eye,
  History,
  IndianRupee,
  Layers,
  Plus,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { FaEdit, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  deleteSalaryStructure,
  getSalaryStructureDashboardStats,
  getSalaryStructureSummaryList,
  type SalaryStructureDashboardStats,
  type SalaryStructureSummaryItem,
} from "./Services/SalaryStructureService";
import SalaryStructureForm, {
  type SalaryStructureFormMode,
} from "./SalaryStructureForm";
import {
  getEmployeeSelectionList,
  type EmployeeSelectItem,
} from "../../Services/MasterDataService";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import LogoLoader from "../../../../Components/Common/LogoLoader";
import Pagination from "../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../hooks/usePermissions";

const STATUS_OPTIONS: SearchableOption[] = [
  { value: "All", label: "All Statuses" },
  { value: "Active", label: "Active" },
  { value: "Inactive", label: "Inactive" },
];

const formatDateShort = (iso: string): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const SalaryStructurePage: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canView = hasPermission("SalaryStructure", "CanView");
  const canAdd = hasPermission("SalaryStructure", "CanAdd");
  const canEdit = hasPermission("SalaryStructure", "CanEdit");
  const canDelete = hasPermission("SalaryStructure", "CanDelete");

  const [items, setItems] = useState<SalaryStructureSummaryItem[]>([]);
  const [stats, setStats] = useState<SalaryStructureDashboardStats>({
    totalStructures: 0,
    activeStructures: 0,
    inactiveStructures: 0,
    totalGrossPayroll: 0,
  });
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [formMode, setFormMode] = useState<SalaryStructureFormMode>("create");
  const [selectedEmpId, setSelectedEmpId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<SalaryStructureSummaryItem | null>(null);

  const fetchData = useCallback(async () => {
    if (!canView) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const [list, dashStats, empList] = await Promise.all([
        getSalaryStructureSummaryList(),
        getSalaryStructureDashboardStats(),
        getEmployeeSelectionList().catch(() => []),
      ]);
      setItems(list);
      setStats(dashStats);
      setEmployees(empList);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load salary structures."
        : "Failed to load salary structures.";
      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [canView]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (
        statusFilter !== "All" &&
        item.status.toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        item.employeeName.toLowerCase().includes(q) ||
        item.employeeCode.toLowerCase().includes(q) ||
        item.departmentName.toLowerCase().includes(q) ||
        String(item.grossSalary).includes(q)
      );
    });
  }, [items, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSalaryStructure(deleteTarget.employeeID);
      toast.success("Salary structure deleted successfully.");
      setDeleteTarget(null);
      fetchData();
    } catch {
      toast.error("Failed to delete salary structure.");
      setDeleteTarget(null);
    }
  };

  if (!canView) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] p-6">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <h2 className="text-xl font-bold text-[#153E63]">Access Denied</h2>
            <p className="mt-1 text-sm text-slate-500">
              You do not have permission to view Salary Structure.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (formOpen) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] p-6">
        <div className="mx-auto max-w-7xl">
          <SalaryStructureForm
            mode={formMode}
            employeeId={selectedEmpId}
            employees={employees}
            onBack={() => setFormOpen(false)}
            onSuccess={() => {
              setFormOpen(false);
              fetchData();
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
              Salary Structure
            </h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Manage employee salary structures across all employees
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={fetchData}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#153E63] shadow-sm transition hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            {canAdd && (
              <button
                type="button"
                onClick={() => {
                  setSelectedEmpId(null);
                  setFormMode("create");
                  setFormOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Add Salary Structure</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 KPI Stat Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Structures
              </p>
              <p className="mt-1 text-2xl font-bold text-[#153E63]">
                {stats.totalStructures}
              </p>
              <p className="text-xs text-slate-400">All Assigned</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Layers className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active
              </p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">
                {stats.activeStructures}
              </p>
              <p className="text-xs text-slate-400">Active Structures</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Inactive
              </p>
              <p className="mt-1 text-2xl font-bold text-rose-700">
                {stats.inactiveStructures}
              </p>
              <p className="text-xs text-slate-400">Non-Active</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
              <XCircle className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Gross
              </p>
              <p className="mt-1 text-2xl font-bold text-[#153E63]">
                ₹{stats.totalGrossPayroll.toLocaleString("en-IN")}
              </p>
              <p className="text-xs text-slate-400">Gross Payroll</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF7900]/10 text-[#FF7900]">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Directory Card */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by employee name or salary..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div className="w-44">
              <SearchableSelect
                value={statusFilter}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="38px"
                options={STATUS_OPTIONS}
                onChange={(val: string | number | null) =>
                  setStatusFilter(val !== null ? String(val) : "All")
                }
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            {isLoading ? (
              <div className="py-12">
                <LogoLoader />
              </div>
            ) : (
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Sr. No.
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Employee
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Effective Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Gross Salary (₹)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Total Salary (₹)
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {pagedItems.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 text-center text-slate-500"
                      >
                        No salary structures found.
                      </td>
                    </tr>
                  ) : (
                    pagedItems.map((item, idx) => (
                      <tr
                        key={item.employeeID}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="px-4 py-3 text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800">
                            {item.employeeName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.employeeCode} &bull; {item.departmentName}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDateShort(item.effectiveDate)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#153E63]">
                          ₹{item.grossSalary.toLocaleString("en-IN")}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#FF7900]">
                          ₹{item.totalSalary.toLocaleString("en-IN")}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              item.status.toLowerCase() === "active"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "border-rose-200 bg-rose-50 text-rose-700"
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
                                setSelectedEmpId(item.employeeID);
                                setFormMode("view");
                                setFormOpen(true);
                              }}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                              title="View"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {canEdit && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEmpId(item.employeeID);
                                    setFormMode("edit");
                                    setFormOpen(true);
                                  }}
                                  className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                                  title="Edit"
                                >
                                  <FaEdit className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEmpId(item.employeeID);
                                    setFormMode("revise");
                                    setFormOpen(true);
                                  }}
                                  className={`${actionButtonStyles.base} border border-[#153E63]/20 bg-[#153E63]/5 text-[#153E63] hover:bg-[#153E63]/10`}
                                  title="Revise / History"
                                >
                                  <History className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(item)}
                                className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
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
            )}
          </div>

          <Pagination
            totalItems={filteredItems.length}
            rowsPerPage={rowsPerPage}
            setRowsPerPage={setRowsPerPage}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
          />
        </div>
      </div>

      <ConfirmationModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Salary Structure"
        message={`Are you sure you want to delete the salary structure for ${deleteTarget ? deleteTarget.employeeName : "this employee"}?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default SalaryStructurePage;
