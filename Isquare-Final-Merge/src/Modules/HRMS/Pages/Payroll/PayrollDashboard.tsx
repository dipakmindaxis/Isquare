import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Loader2,
  Play,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import {
  exportPayrollExcel,
  getPayrollOverview,
  getPayrollVerification,
  runPayroll,
  type PayrollOverview,
  type PayrollVerificationSummary,
} from "./Services/PayrollService";
import PrePayrollVerificationSection from "./PrePayrollVerificationSection";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";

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

const formatDdMmYyyy = (iso: string | null): string => {
  if (!iso) {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
};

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
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [runConfirmOpen, setRunConfirmOpen] = useState<boolean>(false);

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
    setIsExporting(true);
    try {
      const { blob, fileName } = await exportPayrollExcel(month, year);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Payroll Excel downloaded successfully.");
    } catch {
      toast.error("Failed to export payroll Excel.");
    } finally {
      setIsExporting(false);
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
  const processedDate = overview ? formatDdMmYyyy(overview.processedAt) : "";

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
              {isProcessed ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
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
                {isProcessed ? "Payroll Completed" : "Awaiting Run"}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Wallet className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* Compact Payroll Details Card (Visible ONLY after Payroll Run) */}
        {isProcessed && (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-[#153E63]">
                Payroll Details
              </h2>
              {pendingCount === 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                  <span>Processed</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
                  <span>Partially Processed ({pendingCount} Pending)</span>
                </span>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Employee Count
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Payroll Date
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Gross Salary
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white">
                  <tr className="transition hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 text-sm font-semibold text-[#153E63] whitespace-nowrap">
                      {processedCount}{" "}
                      <span className="font-normal text-slate-500">
                        {processedCount === 1 ? "employee" : "employees"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-sm font-semibold text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-[#FF7900]" />
                        <span>{processedDate}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right text-sm font-bold text-[#153E63] whitespace-nowrap">
                      {formatInr(totalNetSalary)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={handleExport}
                        title="Download Payroll Excel"
                        className="inline-flex items-center justify-center rounded-xl border border-[#153E63]/20 bg-[#153E63]/5 p-2 text-[#153E63] transition hover:bg-[#153E63]/10 disabled:opacity-60 cursor-pointer"
                      >
                        {isExporting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Pre-Payroll Verification Section */}
        <PrePayrollVerificationSection
          month={month}
          year={year}
          verification={verification}
          isLoading={isLoading}
          isProcessed={isProcessed}
          onRefresh={loadData}
        />
      </div>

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
