import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Play,
  Search,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  exportPayrollExcel,
  getPayrollOverview,
  getPayrollVerification,
  runPayroll,
  type EmployeePayrollRow,
  type PayrollOverview,
  type PayrollVerificationSummary,
} from "./Services/PayrollService";
import PrePayrollVerificationSection from "./PrePayrollVerificationSection";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import LogoLoader from "../../../../Components/Common/LogoLoader";
import Pagination from "../../../../Components/Common/Pagination";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";

const MONTHS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const formatInr = (val: number): string =>
  `₹ ${val.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const PayrollDashboard: React.FC = () => {
  const now = useMemo(() => new Date(), []);
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());

  const [overview, setOverview] = useState<PayrollOverview | null>(null);
  const [verification, setVerification] =
    useState<PayrollVerificationSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [runConfirmOpen, setRunConfirmOpen] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [breakdownRow, setBreakdownRow] = useState<EmployeePayrollRow | null>(
    null,
  );

  const years = useMemo(() => {
    const base = now.getFullYear();
    return [base - 2, base - 1, base, base + 1];
  }, [now]);

  const monthLabel =
    MONTHS.find((m) => m.value === month)?.label || String(month);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const [ov, ver] = await Promise.all([
        getPayrollOverview(month, year),
        getPayrollVerification(month, year),
      ]);
      setOverview(ov);
      setVerification(ver);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message ||
          "An error occurred while loading payroll overview."
        : "An error occurred while loading payroll overview.";
      setErrorMsg(msg);
      setOverview(null);
      setVerification(null);
    } finally {
      setIsLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const employees = useMemo(
    () => (overview ? overview.employees : []),
    [overview],
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (
        statusFilter !== "All" &&
        emp.status.toLowerCase() !== statusFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        emp.employeeName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.departmentName.toLowerCase().includes(q) ||
        emp.designationName.toLowerCase().includes(q)
      );
    });
  }, [employees, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage, month, year]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEmployees.length / rowsPerPage),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedEmployees = useMemo(
    () => filteredEmployees.slice(startIdx, startIdx + rowsPerPage),
    [filteredEmployees, startIdx, rowsPerPage],
  );

  const handleRunPayroll = async () => {
    setIsRunning(true);
    try {
      const result = await runPayroll(month, year);
      setOverview(result);
      toast.success(`Payroll processed for ${monthLabel} ${year}.`);
      setRunConfirmOpen(false);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to run payroll."
        : "Failed to run payroll.";
      toast.error(msg);
      setRunConfirmOpen(false);
    } finally {
      setIsRunning(false);
    }
  };

  const handleExport = async () => {
    try {
      const blob = await exportPayrollExcel(month, year);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Payroll_${monthLabel}_${year}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Payroll exported successfully.");
    } catch {
      toast.error("Failed to export payroll.");
    }
  };

  const totalEmployees = overview ? overview.totalEmployees : 0;
  const processedCount = overview ? overview.processedCount : 0;
  const pendingCount = overview ? overview.pendingCount : 0;
  const totalNetSalary = overview ? overview.totalNetSalary : 0;
  const processedPct =
    totalEmployees > 0
      ? Math.round((processedCount / totalEmployees) * 100)
      : 0;
  const pendingPct =
    totalEmployees > 0 ? Math.round((pendingCount / totalEmployees) * 100) : 0;
  const isVerified = overview ? overview.isVerified : false;
  const isProcessed = overview ? overview.isProcessed : false;

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="border-b-2 border-[#FF7900] pb-1 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
                Payroll Dashboard
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-2.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Payroll Month
              </label>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#153E63] shadow-sm outline-none focus:border-[#153E63]"
              >
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Year
              </label>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#153E63] shadow-sm outline-none focus:border-[#153E63]"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {isProcessed && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 rounded-xl border border-[#153E63]/20 bg-white px-4 py-2 text-sm font-semibold text-[#153E63] shadow-sm transition hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-4 w-4 text-[#FF7900]" />
                <span>Export Excel</span>
              </button>
            )}

            <button
              type="button"
              disabled={!isVerified || isProcessed || isRunning}
              onClick={() => setRunConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
            >
              <Play className="h-4 w-4" />
              <span>{isProcessed ? "Payroll Processed" : "Run Payroll"}</span>
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {errorMsg !== "" && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3 text-sm font-medium text-rose-700">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={loadData}
              className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-rose-700 shadow-xs hover:bg-rose-100 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* 4 KPI Summary Cards (Clean iSquare style) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Total Employees
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {totalEmployees}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                {monthLabel} {year}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Users className="h-6 w-6" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Payroll Processed
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {processedCount}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                {processedPct}% of employees
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF7900]/10 text-[#FF7900]">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Payroll Pending
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {pendingCount}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                {pendingPct}% of employees
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF7900]/10 text-[#FF7900]">
              <Clock className="h-6 w-6" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Total Net Salary
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {formatInr(totalNetSalary)}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                {isProcessed ? "Completed" : "Awaiting Run"}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Wallet className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* Pre-Payroll Verification Section */}
        <PrePayrollVerificationSection
          month={month}
          year={year}
          verification={verification}
          isLoading={isLoading}
          isProcessed={isProcessed}
          onRefresh={loadData}
        />

        {/* Employee Payroll Table — visible ONLY after Payroll is Run */}
        {isProcessed && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#153E63]">
                Employee Payroll Summary
              </h2>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employee, code, dept..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#153E63] focus:bg-white"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
              >
                <option value="All">All Statuses</option>
                <option value="Processed">Processed</option>
                <option value="Pending">Pending</option>
                <option value="Not Assigned">Not Assigned</option>
              </select>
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
                      Employee
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Dept / Designation
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Payable / LOP
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Gross Salary
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Earnings
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Deductions
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Net Salary
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Status
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {pagedEmployees.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-12 text-center text-slate-500"
                      >
                        No employees found for {monthLabel} {year}.
                      </td>
                    </tr>
                  ) : (
                    pagedEmployees.map((emp) => (
                      <tr
                        key={emp.employeeID}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#153E63]">
                            {emp.employeeName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {emp.employeeCode}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          <div>{emp.departmentName}</div>
                          <div className="text-xs text-slate-400">
                            {emp.designationName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span className="font-semibold text-[#153E63]">
                            {emp.payableDays}
                          </span>
                          <span className="text-slate-400"> / </span>
                          <span className="font-semibold text-rose-600">
                            {emp.lopDays}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-slate-700 whitespace-nowrap">
                          {formatInr(emp.grossSalary)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-emerald-700 whitespace-nowrap">
                          {formatInr(emp.totalEarnings)}
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-rose-600 whitespace-nowrap">
                          {formatInr(emp.totalDeductions)}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#153E63] whitespace-nowrap">
                          {formatInr(emp.netSalary)}
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              emp.status === "Processed"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : emp.status === "Not Assigned"
                                  ? "border-slate-200 bg-slate-100 text-slate-600"
                                  : "border-amber-200 bg-amber-50 text-amber-700"
                            }`}
                          >
                            {emp.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setBreakdownRow(emp)}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                            title="View Breakdown"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </div>

          <Pagination
            totalItems={filteredEmployees.length}
            rowsPerPage={rowsPerPage}
            setRowsPerPage={setRowsPerPage}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
          />
          </div>
        )}
      </div>

      {/* Breakdown Modal */}
      {breakdownRow !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-[#153E63]">
                  {breakdownRow.employeeName} ({breakdownRow.employeeCode})
                </h3>
                <p className="text-xs text-slate-500">
                  Salary Breakdown &bull; {monthLabel} {year}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBreakdownRow(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-slate-400">Total Days</span>
                  <p className="font-bold text-[#153E63]">
                    {breakdownRow.totalDaysInMonth}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Payable Days</span>
                  <p className="font-bold text-emerald-700">
                    {breakdownRow.payableDays}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">LOP Days</span>
                  <p className="font-bold text-rose-600">
                    {breakdownRow.lopDays}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">OD Days</span>
                  <p className="font-bold text-[#FF7900]">
                    {breakdownRow.outdoorDutyDays}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-3">
                  <h4 className="mb-2 text-xs font-bold uppercase text-emerald-700">
                    Earnings
                  </h4>
                  <div className="space-y-1.5 text-sm">
                    {breakdownRow.components
                      .filter((c) => c.type.toLowerCase() === "earning")
                      .map((c, idx) => (
                        <div key={`e-${idx}`} className="flex justify-between">
                          <span className="text-slate-600">{c.name}</span>
                          <span className="font-semibold text-slate-800">
                            {formatInr(c.amount)}
                          </span>
                        </div>
                      ))}
                    <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-emerald-700">
                      <span>Total Earnings</span>
                      <span>{formatInr(breakdownRow.totalEarnings)}</span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <h4 className="mb-2 text-xs font-bold uppercase text-rose-600">
                    Deductions
                  </h4>
                  <div className="space-y-1.5 text-sm">
                    {breakdownRow.components.filter(
                      (c) => c.type.toLowerCase() === "deduction",
                    ).length === 0 ? (
                      <p className="text-xs text-slate-400">No deductions.</p>
                    ) : (
                      breakdownRow.components
                        .filter((c) => c.type.toLowerCase() === "deduction")
                        .map((c, idx) => (
                          <div
                            key={`d-${idx}`}
                            className="flex justify-between"
                          >
                            <span className="text-slate-600">
                              {c.name}
                              {(c.source === "Advance" ||
                                c.source === "Canteen") && (
                                <span className="ml-1 rounded bg-[#FF7900]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#FF7900]">
                                  {c.source}
                                </span>
                              )}
                            </span>
                            <span className="font-semibold text-slate-800">
                              {formatInr(c.amount)}
                            </span>
                          </div>
                        ))
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-1.5 font-bold text-rose-600">
                      <span>Total Deductions</span>
                      <span>{formatInr(breakdownRow.totalDeductions)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#153E63] px-4 py-3 text-white">
                <span className="text-sm font-semibold">
                  Net Salary Payable
                </span>
                <span className="text-xl font-extrabold">
                  {formatInr(breakdownRow.netSalary)}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        isOpen={runConfirmOpen}
        onClose={() => setRunConfirmOpen(false)}
        onConfirm={handleRunPayroll}
        title="Run Payroll"
        message={`Process and finalize payroll for ${monthLabel} ${year}? This will lock salary calculations for this period.`}
        confirmText={isRunning ? "Processing..." : "Run Payroll"}
        confirmButtonVariant="primary"
      />
    </div>
  );
};

export default PayrollDashboard;
