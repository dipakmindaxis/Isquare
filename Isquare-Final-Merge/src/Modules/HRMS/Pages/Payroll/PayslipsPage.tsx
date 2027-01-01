import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  AlertCircle,
  Download,
  Eye,
  FileCheck,
  FileText,
  Loader2,
  Mail,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  generateAllPayslips,
  getAllPayrollRunsForPayslip,
  getPayslipDetails,
  getPayslipsForRun,
  getPayslipSummary,
  markPayslipDownloaded,
  sendPayslipEmail,
  type PayslipDetail,
  type PayslipListItem,
  type PayslipSummary,
} from "./Services/PayslipService";
import PayslipPreviewDrawer from "./PayslipPreviewDrawer";
import LogoLoader from "../../../../Components/Common/LogoLoader";
import Pagination from "../../../../Components/Common/Pagination";
import { useAuth } from "../../../../hooks/useAuth";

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

const printPayslipHtml = (detail: PayslipDetail, monthLabel: string) => {
  const win = window.open("", "_blank", "width=900,height=950");
  if (!win) {
    toast.error("Please allow popups to download/print the payslip PDF.");
    return;
  }

  const fmtAmt = (n: number | null) => {
    const val = typeof n === "number" && !Number.isNaN(n) ? n : 0;
    return val.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  };
  const fmtCur = (n: number | null) => {
    const val = typeof n === "number" && !Number.isNaN(n) ? n : 0;
    return `₹${val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  const doj = detail.dateOfJoining
    ? new Date(detail.dateOfJoining).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    })
    : "-";

  const totalRows = Math.max(detail.earnings.length, detail.deductions.length, 3);
  const bodyRows = Array.from({ length: totalRows })
    .map((_, idx) => {
      const e = idx < detail.earnings.length ? detail.earnings[idx] : null;
      const d = idx < detail.deductions.length ? detail.deductions[idx] : null;
      return `<tr>
        <td style="padding:5px 8px;border:1px solid #334155">${e ? e.name : ""}</td>
        <td style="padding:5px 8px;border:1px solid #334155;text-align:right">${e ? fmtAmt(typeof e.fullAmount === "number" ? e.fullAmount : e.amount) : ""}</td>
        <td style="padding:5px 8px;border:1px solid #334155;text-align:right">${e ? fmtAmt(e.amount) : ""}</td>
        <td style="padding:5px 8px;border:1px solid #334155">${d ? d.name : ""}</td>
        <td style="padding:5px 8px;border:1px solid #334155;text-align:right">${d ? fmtAmt(d.amount) : ""}</td>
      </tr>`;
    })
    .join("");

  win.document.write(`
    <html><head><title>${detail.payslipNumber}</title></head>
    <body style="font-family:Arial,sans-serif;padding:28px;color:#0f172a;background:#fff">
      <div style="text-align:center">
        <h2 style="margin:0;font-size:17px;letter-spacing:0.4px">SALARY SLIP FOR THE MONTH OF ${monthLabel.toUpperCase()}</h2>
        <p style="margin:4px 0 0;font-size:13px;font-weight:bold">${detail.companyName}</p>
        ${detail.companyAddress ? `<p style="margin:2px 0 0;font-size:11px;color:#475569">${detail.companyAddress}</p>` : ""}
      </div>
      <hr style="margin:16px 0;border:0;border-top:1px solid #cbd5e1" />
      <table style="width:100%;font-size:12px;border-collapse:collapse">
        <tr>
          <td style="vertical-align:top;width:50%;padding-right:16px">
            <p style="margin:3px 0"><b>Employee Name:</b> ${detail.employeeName}</p>
            <p style="margin:3px 0"><b>Employee Id:</b> ${detail.employeeCode}</p>
            <p style="margin:3px 0"><b>Designation:</b> ${detail.designationName}</p>
            <p style="margin:3px 0"><b>Work Location:</b> ${detail.workLocationName || "-"}</p>
            <p style="margin:3px 0"><b>Date Joined:</b> ${doj}</p>
          </td>
          <td style="vertical-align:top;width:50%;padding-left:16px">
            <p style="margin:3px 0"><b>PAN Number:</b> ${detail.panNumber || "-"}</p>
            <p style="margin:3px 0"><b>UAN:</b> ${detail.uanNumber || "-"}</p>
            <p style="margin:3px 0"><b>PF Number:</b> ${detail.pfNumber || "-"}</p>
            <p style="margin:3px 0"><b>ESI Number:</b> ${detail.esiNumber || "-"}</p>
            <p style="margin:3px 0"><b>Bank Account Number:</b> ${detail.bankAccountNumber || "-"}</p>
            <p style="margin:3px 0"><b>Bank Name:</b> ${detail.bankName || "-"}</p>
            <p style="margin:3px 0"><b>Payable Days:</b> ${detail.payableDays} Days</p>
          </td>
        </tr>
      </table>
      <hr style="margin:16px 0;border:0;border-top:1px solid #cbd5e1" />
      <table style="width:100%;border-collapse:collapse;font-size:12px;text-align:center">
        <thead>
          <tr>
            <th style="border:1px solid #334155;padding:6px">Present Days</th>
            <th style="border:1px solid #334155;padding:6px">Absent Days</th>
            <th style="border:1px solid #334155;padding:6px">Half Days</th>
            <th style="border:1px solid #334155;padding:6px">Leaves</th>
            <th style="border:1px solid #334155;padding:6px">OT Hours</th>
            <th style="border:1px solid #334155;padding:6px">Total Fine Hours</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #334155;padding:6px">${detail.presentDays ?? 0}</td>
            <td style="border:1px solid #334155;padding:6px">${detail.absentDays ?? detail.lopDays ?? 0}</td>
            <td style="border:1px solid #334155;padding:6px">${detail.halfDays ?? 0}</td>
            <td style="border:1px solid #334155;padding:6px">${detail.paidLeaveDays ?? 0}</td>
            <td style="border:1px solid #334155;padding:6px">${detail.otHours || "0 Mins"}</td>
            <td style="border:1px solid #334155;padding:6px">${detail.totalFineHours || "00:00 Hrs"}</td>
          </tr>
        </tbody>
      </table>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:14px">
        <thead>
          <tr>
            <th style="border:1px solid #334155;padding:6px 8px;text-align:left">Earnings</th>
            <th style="border:1px solid #334155;padding:6px 8px;text-align:right">Full</th>
            <th style="border:1px solid #334155;padding:6px 8px;text-align:right">Earned Wages</th>
            <th style="border:1px solid #334155;padding:6px 8px;text-align:left">Deductions</th>
            <th style="border:1px solid #334155;padding:6px 8px;text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${bodyRows}
          <tr>
            <td style="border:1px solid #334155;padding:6px 8px;font-weight:bold">Fixed Gross</td>
            <td style="border:1px solid #334155;padding:6px 8px;text-align:right;font-weight:bold">₹${fmtAmt(detail.grossSalary)}</td>
            <td style="border:1px solid #334155;padding:6px 8px"></td>
            <td style="border:1px solid #334155;padding:6px 8px"></td>
            <td style="border:1px solid #334155;padding:6px 8px"></td>
          </tr>
          <tr>
            <td style="border:1px solid #334155;padding:6px 8px;font-weight:bold">Total Earnings</td>
            <td style="border:1px solid #334155;padding:6px 8px"></td>
            <td style="border:1px solid #334155;padding:6px 8px;text-align:right;font-weight:bold">${fmtCur(detail.totalEarnings)}</td>
            <td style="border:1px solid #334155;padding:6px 8px;font-weight:bold">Total Deduction</td>
            <td style="border:1px solid #334155;padding:6px 8px;text-align:right;font-weight:bold">${fmtCur(detail.totalDeductions)}</td>
          </tr>
        </tbody>
      </table>
      <div style="margin-top:16px;border:1px solid #334155">
        <div style="display:flex;justify-content:space-between;padding:12px 14px">
          <span style="font-size:15px;font-weight:bold">Total Net Payable</span>
          <div style="text-align:right">
            <div style="font-size:17px;font-weight:bold">${fmtCur(detail.netSalary)}</div>
            <div style="font-size:11px;font-style:italic;color:#475569;margin-top:2px">${detail.netPayInWords}</div>
          </div>
        </div>
        <div style="border-top:1px solid #cbd5e1;padding:8px 14px;font-size:11px;color:#64748b">
          Employee Net Pay (Earnings - Deductions)
        </div>
      </div>
      <p style="margin-top:18px;text-align:center;font-size:10px;color:#64748b">This is a system-generated payslip and does not require a physical signature.</p>
    </body></html>
  `);
  win.document.close();
  win.focus();
  win.print();
};

const PayslipsPage: React.FC = () => {
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const now = useMemo(() => new Date(), []);
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [year, setYear] = useState<number>(now.getFullYear());
  const [didAutoSelect, setDidAutoSelect] = useState<boolean>(false);

  const [summary, setSummary] = useState<PayslipSummary | null>(null);
  const [payslips, setPayslips] = useState<PayslipListItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [sendingPayslipId, setSendingPayslipId] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [drawerLoading, setDrawerLoading] = useState<boolean>(false);
  const [drawerDetail, setDrawerDetail] = useState<PayslipDetail | null>(null);

  const years = useMemo(() => {
    const base = now.getFullYear();
    return [base - 2, base - 1, base, base + 1];
  }, [now]);

  const monthLabel =
    MONTHS.find((m) => m.value === month)?.label || String(month);

  useEffect(() => {
    if (didAutoSelect) return;
    getAllPayrollRunsForPayslip()
      .then((runs) => {
        if (runs.length > 0) {
          setMonth(runs[0].month);
          setYear(runs[0].year);
        }
      })
      .catch(() => {
        // fallback to current month/year
      })
      .finally(() => setDidAutoSelect(true));
  }, [didAutoSelect]);

  const loadData = useCallback(async () => {
    if (!didAutoSelect) return;
    setIsLoading(true);
    try {
      const [sum, list] = await Promise.all([
        getPayslipSummary(month, year),
        getPayslipsForRun(month, year),
      ]);
      setSummary(sum);
      setPayslips(list);
    } catch {
      toast.error("Failed to load payslips.");
      setSummary(null);
      setPayslips([]);
    } finally {
      setIsLoading(false);
    }
  }, [month, year, didAutoSelect]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredPayslips = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return payslips;
    return payslips.filter(
      (p) =>
        p.employeeName.toLowerCase().includes(q) ||
        p.employeeCode.toLowerCase().includes(q) ||
        p.payslipNumber.toLowerCase().includes(q) ||
        p.departmentName.toLowerCase().includes(q),
    );
  }, [payslips, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPayslips.length / rowsPerPage),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedPayslips = useMemo(
    () => filteredPayslips.slice(startIdx, startIdx + rowsPerPage),
    [filteredPayslips, startIdx, rowsPerPage],
  );

  const handleGenerateAll = async () => {
    setIsGenerating(true);
    try {
      const res = await generateAllPayslips(month, year);
      toast.success(res.message);
      loadData();
    } catch {
      toast.error("Failed to generate payslips.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleOpenPreview = async (payslipId: number) => {
    setDrawerOpen(true);
    setDrawerLoading(true);
    try {
      const detail = await getPayslipDetails(payslipId);
      setDrawerDetail(detail);
    } catch {
      toast.error("Failed to load payslip details.");
      setDrawerDetail(null);
    } finally {
      setDrawerLoading(false);
    }
  };

  const handleDownloadPdf = async (detail: PayslipDetail) => {
    printPayslipHtml(detail, `${monthLabel} ${year}`);
    try {
      await markPayslipDownloaded(detail.payslipId);
      loadData();
    } catch {
      // ignore tracking failure
    }
  };

  const handleSendEmail = async (detail: PayslipDetail) => {
    setSendingPayslipId(detail.payslipId);
    try {
      const res = await sendPayslipEmail({
        payslipId: detail.payslipId,
        recipientEmail: detail.email || null,
        subject: null,
        pdfBase64: null,
      });
      toast.success(res.message);
      loadData();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; Message?: string }>(err)
        ? err.response?.data?.message ||
        err.response?.data?.Message ||
        "Failed to send payslip email."
        : "Failed to send payslip email.";
      toast.error(msg);
    } finally {
      setSendingPayslipId(null);
    }
  };

  const isProcessed = summary ? summary.isPayrollProcessed : false;
  const totalProcessed = summary ? summary.totalProcessedEmployees : 0;
  const generatedCount = summary ? summary.payslipsGenerated : 0;
  const emailsSent = summary ? summary.emailsSent : 0;
  const downloads = summary ? summary.downloads : 0;

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="border-b-2 border-[#FF7900] pb-1 text-3xl font-bold tracking-[-0.03em] text-[#153E63]">
                Payslips
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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

            {isAdminOrHr && isProcessed && (
              <button
                type="button"
                disabled={isGenerating}
                onClick={handleGenerateAll}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                <span>
                  {isGenerating ? "Generating..." : "Generate All Payslips"}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 4 KPI Summary Cards (Clean iSquare style) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Processed Employees
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {totalProcessed}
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
                Payslips Generated
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {generatedCount}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">
                {isProcessed ? "Finalized" : "Pending"}
              </p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF7900]/10 text-[#FF7900]">
              <FileCheck className="h-6 w-6" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Emails Sent
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {emailsSent}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">Notifications</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Mail className="h-6 w-6" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div>
              <p className="text-sm font-semibold text-slate-500">
                Downloads
              </p>
              <p className="mt-1 text-3xl font-bold text-[#153E63]">
                {downloads}
              </p>
              <p className="mt-0.5 text-sm text-slate-400">PDF downloads</p>
            </div>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#FF7900]/10 text-[#FF7900]">
              <Download className="h-6 w-6" />
            </div>
          </div>
        </div>

        {/* Empty / Pre-Run State vs Processed Table */}
        {isLoading ? (
          <div className="rounded-2xl border border-slate-200 bg-white py-16 shadow-sm">
            <LogoLoader />
          </div>
        ) : !isProcessed ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-[#FF7900]" />
            <h2 className="text-lg font-bold text-[#153E63]">
              Payroll has not been completed for this period.
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Complete payroll for {monthLabel} {year} before generating
              payslips.
            </p>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employee, code, payslip no..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#153E63] focus:bg-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Payslip No.
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Employee
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Payable / LOP
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Net Salary
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Emails / Downloads
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {pagedPayslips.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-slate-500"
                      >
                        No payslips generated yet. Click &quot;Generate All
                        Payslips&quot; to create them.
                      </td>
                    </tr>
                  ) : (
                    pagedPayslips.map((p) => (
                      <tr
                        key={p.payslipId}
                        className="transition hover:bg-slate-50/80"
                      >
                        <td className="px-4 py-3 font-semibold text-[#153E63] whitespace-nowrap">
                          {p.payslipNumber}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-800">
                            {p.employeeName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.employeeCode} &bull; {p.departmentName}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span className="font-semibold text-[#153E63]">
                            {p.payableDays}
                          </span>{" "}
                          /{" "}
                          <span className="font-semibold text-rose-600">
                            {p.lopDays}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-[#153E63] whitespace-nowrap">
                          {formatInr(p.netSalary)}
                        </td>
                        <td className="px-4 py-3 text-center text-xs text-slate-600 whitespace-nowrap">
                          <span className="font-semibold text-[#153E63]">
                            {p.emailSentCount} sent
                          </span>{" "}
                          &bull;{" "}
                          <span className="font-semibold text-[#FF7900]">
                            {p.downloadCount} dl
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenPreview(p.payslipId)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#153E63]/20 bg-[#153E63]/5 px-2.5 py-1.5 text-xs font-semibold text-[#153E63] hover:bg-[#153E63]/10 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>Preview</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const d = await getPayslipDetails(
                                    p.payslipId,
                                  );
                                  handleDownloadPdf(d);
                                } catch {
                                  toast.error("Failed to download PDF.");
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FF7900]/30 bg-[#FF7900]/10 px-2.5 py-1.5 text-xs font-semibold text-[#b85600] hover:bg-[#FF7900]/20 cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" />
                              <span>PDF</span>
                            </button>
                            {isAdminOrHr && (
                              <button
                                type="button"
                                disabled={sendingPayslipId === p.payslipId}
                                onClick={async () => {
                                  try {
                                    const d = await getPayslipDetails(
                                      p.payslipId,
                                    );
                                    await handleSendEmail(d);
                                  } catch {
                                    toast.error("Failed to load payslip for email.");
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#153E63] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
                              >
                                {sendingPayslipId === p.payslipId ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Mail className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {sendingPayslipId === p.payslipId
                                    ? "Sending..."
                                    : "Email"}
                                </span>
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

            <Pagination
              totalItems={filteredPayslips.length}
              rowsPerPage={rowsPerPage}
              setRowsPerPage={setRowsPerPage}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
            />
          </div>
        )}
      </div>

      <PayslipPreviewDrawer
        isOpen={drawerOpen}
        isLoading={drawerLoading}
        detail={drawerDetail}
        canSendEmail={isAdminOrHr}
        onClose={() => setDrawerOpen(false)}
        onDownload={handleDownloadPdf}
        onSendEmail={handleSendEmail}
      />
    </div>
  );
};

export default PayslipsPage;
