import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  CalendarOff,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  deleteWeekOff,
  getEmployeeOptions,
  getWeekOffs,
  getWeekOffSummary,
  getWorkLocationOptions,
  type EmployeeOption,
  type WeekOffItem,
  type WeekOffSummary,
  type WorkLocationOption,
} from "./Services/WeekOffService";
import WeekOffModal, { type WeekOffModalMode } from "./WeekOffModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import Pagination from "../../../../../Components/Common/Pagination";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";

const WeekOffMaster: React.FC = () => {
  const [items, setItems] = useState<WeekOffItem[]>([]);
  const [summary, setSummary] = useState<WeekOffSummary>({
    totalConfigurations: 0,
    activeConfigurations: 0,
    inactiveConfigurations: 0,
    totalAssignedEmployees: 0,
  });
  const [workLocations, setWorkLocations] = useState<WorkLocationOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<WeekOffModalMode>("add");
  const [selectedItem, setSelectedItem] = useState<WeekOffItem | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [listRes, summaryRes, locRes, empRes] = await Promise.allSettled([
        getWeekOffs(),
        getWeekOffSummary(),
        getWorkLocationOptions(),
        getEmployeeOptions(),
      ]);

      if (listRes.status === "fulfilled") {
        setItems(listRes.value);
      } else {
        const msg = axios.isAxiosError<{ message?: string }>(listRes.reason)
          ? listRes.reason.response?.data?.message ||
            "Failed to load week off configurations."
          : "Failed to load week off configurations.";
        toast.error(msg);
      }

      if (summaryRes.status === "fulfilled") {
        setSummary(summaryRes.value);
      }
      if (locRes.status === "fulfilled") {
        setWorkLocations(locRes.value);
      }
      if (empRes.status === "fulfilled") {
        setEmployees(empRes.value);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.weekOffName.toLowerCase().includes(q) ||
        (item.plantName || "").toLowerCase().includes(q) ||
        item.weekDays.some((d) => d.toLowerCase().includes(q));
      const matchType =
        typeFilter === "All" || item.assignmentType === typeFilter;
      const matchStatus =
        statusFilter === "All" ||
        (statusFilter === "Active" ? item.isActive : !item.isActive);
      return matchSearch && matchType && matchStatus;
    });
  }, [items, searchQuery, typeFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter, statusFilter, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  const handleOpenAdd = () => {
    setSelectedItem(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const handleOpenEdit = (item: WeekOffItem) => {
    setSelectedItem(item);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleOpenView = (item: WeekOffItem) => {
    setSelectedItem(item);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteWeekOff(selectedItem.id);
      toast.success("Week off configuration deleted.");
      setDeleteModalOpen(false);
      setSelectedItem(null);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to delete week off configuration."
        : "Failed to delete week off configuration.";
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f7fa] p-4 sm:p-6">
      <div className="mx-auto max-w-[1600px] space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="inline-block border-b-2 border-[#FF7900] pb-1 text-2xl font-bold text-[#00234a]">
              WeekOff Master
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#00234a] transition hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#001b38] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Add Week Off</span>
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#00234a]">
              <CalendarOff className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Total Rules
              </span>
              <span className="text-2xl font-bold text-[#00234a]">
                {summary.totalConfigurations}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Active Rules
              </span>
              <span className="text-2xl font-bold text-emerald-600">
                {summary.activeConfigurations}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Inactive Rules
              </span>
              <span className="text-2xl font-bold text-rose-600">
                {summary.inactiveConfigurations}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#FF7900]">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Covered Employees
              </span>
              <span className="text-2xl font-bold text-[#00234a]">
                {summary.totalAssignedEmployees}
              </span>
            </div>
          </div>
        </div>

        {/* Main Card */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          {/* Filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search week off name, plant, or day..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900] focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              >
                <option value="All">All Assignment Types</option>
                <option value="All Employees">All Employees</option>
                <option value="Specific Plant">Specific Plant</option>
                <option value="Specific Employees">Specific Employees</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-none border border-slate-200">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-[#FF7900] text-white">
                <tr>
                  <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Sr. No.
                  </th>
                  <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide">
                    Week Off Name
                  </th>
                  <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Assignment Type
                  </th>
                  <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Plant / Scope
                  </th>
                  <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide">
                    Week Days
                  </th>
                  <th className="px-3.5 py-3 text-center text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Employees
                  </th>
                  <th className="px-3.5 py-3 text-left text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-3.5 py-3 text-right text-[12.5px] font-bold uppercase tracking-wide whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                      Loading week off configurations...
                    </td>
                  </tr>
                ) : pagedItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-500">
                      No week off configurations found.
                    </td>
                  </tr>
                ) : (
                  pagedItems.map((item, idx) => (
                    <tr key={item.id} className="transition hover:bg-slate-50/80">
                      <td className="whitespace-nowrap px-3.5 py-3 text-sm font-medium text-slate-600">
                        {startIdx + idx + 1}
                      </td>
                      <td className="px-3.5 py-3 text-[14.5px] font-bold text-[#00234a]">
                        {item.weekOffName}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#00234a]">
                          {item.assignmentType}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-sm text-slate-700">
                        {item.assignmentType === "Specific Plant"
                          ? item.plantName || "—"
                          : item.assignmentType === "All Employees"
                            ? "Organization-wide"
                            : "Selected Employees"}
                      </td>
                      <td className="px-3.5 py-3">
                        <div className="flex flex-wrap gap-1">
                          {item.weekDays.map((day) => (
                            <span
                              key={day}
                              className="inline-flex rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-xs font-semibold text-[#9a3412]"
                            >
                              {day}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-center text-sm font-bold text-[#00234a]">
                        {item.employeeCount}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            item.isActive
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenView(item)}
                            className={actionButtonStyles.view}
                            title="View"
                          >
                            <FaEye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className={actionButtonStyles.edit}
                            title="Edit"
                          >
                            <FaEdit className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedItem(item);
                              setDeleteModalOpen(true);
                            }}
                            className={actionButtonStyles.delete}
                            title="Delete"
                          >
                            <FaTrash className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <Pagination
              totalItems={filteredItems.length}
              rowsPerPage={rowsPerPage}
              setRowsPerPage={setRowsPerPage}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
            />
          </div>
        </div>
      </div>

      <WeekOffModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedItem={selectedItem}
        workLocations={workLocations}
        employees={employees}
        onClose={() => setModalOpen(false)}
        onSuccess={loadData}
      />

      <ConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => {
          setDeleteModalOpen(false);
          setSelectedItem(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete Week Off Configuration"
        message={`Are you sure you want to delete "${selectedItem?.weekOffName || ""}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default WeekOffMaster;
