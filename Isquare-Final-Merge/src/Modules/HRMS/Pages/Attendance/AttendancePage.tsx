import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  AlertTriangle,
  Calendar,
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";
// import { FaEdit } from "react-icons/fa";
import { toast } from "sonner";
import {
  exportAttendanceCsv,
  getAttendanceByDate,
  type AttendanceRecord,
} from "./Services/AttendanceService";
import {
  getEmployeeSelectionList,
  type EmployeeSelectItem,
} from "../../Services/MasterDataService";
import ManualAttendanceModal from "./ManualAttendanceModal";
import BulkAttendanceModal from "./BulkAttendanceModal";
import EmployeeRangeAttendanceModal from "./EmployeeRangeAttendanceModal";
import AttendanceLocationLogModal from "./AttendanceLocationLogModal";
import Pagination from "../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

const getTodayIso = (): string => {
  const now = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const getStatusBadgeClass = (status: string): string => {
  const lower = status.toLowerCase();
  if (lower.includes("present") || lower.includes("outdoor"))
    return "bg-emerald-100 text-emerald-700";
  if (lower.includes("checked-in")) return "bg-sky-100 text-sky-700";
  if (lower.includes("absent")) return "bg-rose-100 text-rose-700";
  if (lower.includes("half")) return "bg-amber-100 text-amber-700";
  if (lower.includes("leave")) return "bg-purple-100 text-purple-700";
  if (lower.includes("holiday") || lower.includes("weekly off"))
    return "bg-indigo-100 text-indigo-700";
  return "bg-slate-100 text-slate-600";
};

const AttendancePage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");
  const loggedInEmployeeId =
    user && user.employeeId ? Number(user.employeeId) : 0;

  const isFromPayroll = searchParams.get("fromPayroll") === "1";
  const initialDateParam = searchParams.get("date") || "";

  const [selectedDate, setSelectedDate] = useState<string>(
    /^\d{4}-\d{2}-\d{2}$/.test(initialDateParam)
      ? initialDateParam
      : getTodayIso(),
  );
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [departmentFilter, setDepartmentFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [manualOpen, setManualOpen] = useState<boolean>(false);
  const [manualEmployeeId, setManualEmployeeId] = useState<number | null>(null);
  const [bulkOpen, setBulkOpen] = useState<boolean>(false);
  const [rangeOpen, setRangeOpen] = useState<boolean>(false);
  const [locationOpen, setLocationOpen] = useState<boolean>(false);
  const [locationEmployeeId, setLocationEmployeeId] = useState<number | null>(
    null,
  );

  const fetchEmployees = useCallback(async () => {
    if (!isAdminOrHr) return;
    try {
      const list = await getEmployeeSelectionList();
      setEmployees(list);
    } catch {
      setEmployees([]);
    }
  }, [isAdminOrHr]);

  const fetchAttendance = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await getAttendanceByDate(selectedDate);
      setRecords(list);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load attendance."
        : "Failed to load attendance.";
      toast.error(msg);
      setRecords([]);
    } finally {
      setIsLoading(false);
    }
  }, [selectedDate]);

  useEffect(() => {
    fetchEmployees();
  }, [fetchEmployees]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const departmentOptions = useMemo((): SearchableOption[] => {
    const set = new Set<string>();
    records.forEach((r) => {
      if (r.department && r.department !== "-") set.add(r.department);
    });
    return [
      { value: "All", label: "All Departments" },
      ...Array.from(set)
        .sort((a, b) => a.localeCompare(b))
        .map((d): SearchableOption => ({ value: d, label: d })),
    ];
  }, [records]);

  const statusOptions = useMemo((): SearchableOption[] => {
    const base = [
      "All",
      "Present",
      "Checked-In",
      "Absent",
      "Half Day",
      "OnLeave",
      "Half Leave",
      "Holiday",
      "Weekly Off",
      "Present/Outdoor Duty",
      "Pending",
    ];
    return base.map(
      (s): SearchableOption => ({
        value: s,
        label: s === "All" ? "All Statuses" : s,
      }),
    );
  }, []);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      const matchSearch =
        !q ||
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        r.department.toLowerCase().includes(q) ||
        r.plant.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        r.status.toLowerCase() === statusFilter.toLowerCase();
      const matchDept =
        departmentFilter === "All" || r.department === departmentFilter;
      return matchSearch && matchStatus && matchDept;
    });
  }, [records, searchQuery, statusFilter, departmentFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, departmentFilter, selectedDate, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedRecords = useMemo(
    () => filteredRecords.slice(startIdx, startIdx + rowsPerPage),
    [filteredRecords, startIdx, rowsPerPage],
  );

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    let halfOrLate = 0;
    let leaveOrOff = 0;
    records.forEach((r) => {
      const s = r.status.toLowerCase();
      if (s.includes("present") || s.includes("checked-in") || s.includes("outdoor"))
        present++;
      else if (s.includes("absent")) absent++;
      else if (s.includes("half")) halfOrLate++;
      else if (s.includes("leave") || s.includes("holiday") || s.includes("weekly off"))
        leaveOrOff++;
      if (r.inTime.lateInfo) halfOrLate++;
    });
    return { total: records.length, present, absent, halfOrLate, leaveOrOff };
  }, [records]);

  const holidayBanner = useMemo(() => {
    const first = records.find((r) => r.isHoliday);
    return first ? first.holidayDescription || "Company Holiday" : "";
  }, [records]);

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-[#00234a]">
              {isFromPayroll ? "Payroll Attendance Review" : "Attendance"}
            </h1>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-semibold text-[#00234a] outline-none focus:border-[#FF7900]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLocationEmployeeId(loggedInEmployeeId > 0 ? loggedInEmployeeId : null);
                setLocationOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
            >
              <MapPin className="h-4 w-4 text-[#FF7900]" />
              <span>GPS Punch / Logs</span>
            </button>

            {isAdminOrHr && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setManualEmployeeId(null);
                    setManualOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00234a] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#FF7900] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Manual</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBulkOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
                >
                  <Users className="h-4 w-4 text-blue-600" />
                  <span>Bulk</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRangeOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
                >
                  <CalendarRange className="h-4 w-4 text-emerald-600" />
                  <span>Range Entry</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => exportAttendanceCsv(filteredRecords, selectedDate)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={fetchAttendance}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#00234a] hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <CheckCircle2 className="h-8 w-8 text-emerald-600" />
            <div>
              <p className="text-xs font-bold uppercase text-emerald-700">
                Present
              </p>
              <p className="text-2xl font-extrabold text-[#00234a]">
                {stats.present}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
            <XCircle className="h-8 w-8 text-rose-600" />
            <div>
              <p className="text-xs font-bold uppercase text-rose-700">
                Absent
              </p>
              <p className="text-2xl font-extrabold text-[#00234a]">
                {stats.absent}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
            <Clock className="h-8 w-8 text-amber-600" />
            <div>
              <p className="text-xs font-bold uppercase text-amber-700">
                Late / Half Day
              </p>
              <p className="text-2xl font-extrabold text-[#00234a]">
                {stats.halfOrLate}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
            <Calendar className="h-8 w-8 text-indigo-600" />
            <div>
              <p className="text-xs font-bold uppercase text-indigo-700">
                Leave / Off / Holiday
              </p>
              <p className="text-2xl font-extrabold text-[#00234a]">
                {stats.leaveOrOff}
              </p>
            </div>
          </div>
        </div>

        {holidayBanner !== "" && (
          <div className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Holiday: {holidayBanner}</span>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative min-w-[240px] max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, code, department, plant..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <SearchableSelect
                value={departmentFilter}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="38px"
                options={departmentOptions}
                onChange={(val: string | number | null) =>
                  setDepartmentFilter(val !== null ? String(val) : "All")
                }
              />
            </div>
            <div className="w-48">
              <SearchableSelect
                value={statusFilter}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="38px"
                options={statusOptions}
                onChange={(val: string | number | null) =>
                  setStatusFilter(val !== null ? String(val) : "All")
                }
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-none border border-slate-200">
          <table className="w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Sr. No.
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Employee
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Department
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Plant
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  In Time
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Out Time
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Hours / OT
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Status
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase">
                  Notes
                </th>
                <th className="px-3 py-3 text-right text-[13px] font-bold uppercase whitespace-nowrap">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#00234a]" />
                    Loading attendance...
                  </td>
                </tr>
              ) : pagedRecords.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500">
                    No attendance records found.
                  </td>
                </tr>
              ) : (
                pagedRecords.map((r, idx) => (
                  <tr key={r.employeeDbId} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-600">
                      {startIdx + idx + 1}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="font-bold text-[#00234a]">
                        {r.employeeName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {r.employeeId}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                      {r.department}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                      {r.plant}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="text-sm font-medium text-slate-800">
                        {r.inTime.time || "-"}
                      </div>
                      {r.inTime.lateInfo && (
                        <span className="inline-flex rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-700">
                          {r.inTime.lateInfo}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                      {r.outTime || "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-700">
                      <div>{r.totalHours || "-"}</div>
                      {r.overtime !== "00:00" && (
                        <div className="font-semibold text-emerald-700">
                          OT: {r.overtime}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusBadgeClass(r.status)}`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      <div>{r.notes || "-"}</div>
                      {r.isCOffEligible && (
                        <span className="mt-0.5 inline-flex rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          C-Off Eligible
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {/* {isAdminOrHr && (
                          <button
                            type="button"
                            onClick={() => {
                              setManualEmployeeId(r.employeeDbId);
                              setManualOpen(true);
                            }}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                            title="Edit Attendance"
                          >
                            <FaEdit className="h-3.5 w-3.5" />
                          </button>
                        )} */}
                        <button
                          type="button"
                          onClick={() => {
                            setLocationEmployeeId(r.employeeDbId);
                            setLocationOpen(true);
                          }}
                          className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                          title="Location Logs"
                        >
                          <MapPin className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <Pagination
            totalItems={filteredRecords.length}
            rowsPerPage={rowsPerPage}
            setRowsPerPage={setRowsPerPage}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
          />
        </div>
      </div>

      <ManualAttendanceModal
        isOpen={manualOpen}
        employees={employees}
        defaultDate={selectedDate}
        initialEmployeeId={manualEmployeeId}
        onClose={() => setManualOpen(false)}
        onSuccess={fetchAttendance}
      />

      <BulkAttendanceModal
        isOpen={bulkOpen}
        employees={employees}
        defaultDate={selectedDate}
        onClose={() => setBulkOpen(false)}
        onSuccess={fetchAttendance}
      />

      <EmployeeRangeAttendanceModal
        isOpen={rangeOpen}
        employees={employees}
        defaultDate={selectedDate}
        onClose={() => setRangeOpen(false)}
        onSuccess={fetchAttendance}
      />

      <AttendanceLocationLogModal
        isOpen={locationOpen}
        isAdminOrHr={isAdminOrHr}
        loggedInEmployeeId={loggedInEmployeeId}
        employees={employees}
        initialEmployeeId={locationEmployeeId}
        onClose={() => setLocationOpen(false)}
        onPunchSuccess={fetchAttendance}
      />
    </div>
  );
};

export default AttendancePage;
