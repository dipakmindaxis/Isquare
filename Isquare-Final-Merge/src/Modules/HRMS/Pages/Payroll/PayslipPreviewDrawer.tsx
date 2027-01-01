import React from "react";
import { Download, Loader2, Mail, X } from "lucide-react";
import type { PayslipDetail } from "./Services/PayslipService";

interface PayslipPreviewDrawerProps {
  isOpen: boolean;
  isLoading: boolean;
  detail: PayslipDetail | null;
  canSendEmail: boolean;
  onClose: () => void;
  onDownload: (detail: PayslipDetail) => void;
  onSendEmail: (detail: PayslipDetail) => void;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const formatAmount = (val: number | null): string => {
  const num = typeof val === "number" && !Number.isNaN(val) ? val : 0;
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
};

const formatCurrency = (val: number | null): string => {
  const num = typeof val === "number" && !Number.isNaN(val) ? val : 0;
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatDateJoined = (iso: string | null): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const PayslipPreviewDrawer: React.FC<PayslipPreviewDrawerProps> = ({
  isOpen,
  isLoading,
  detail,
  canSendEmail,
  onClose,
  onDownload,
  onSendEmail,
}) => {
  if (!isOpen) return null;

  const periodLabel = detail
    ? `${MONTHS[Math.max(0, detail.month - 1)].toUpperCase()} ${detail.year}`
    : "";

  const totalRows = detail
    ? Math.max(detail.earnings.length, detail.deductions.length, 3)
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-[#153E63]">
              Payslip Preview
            </h3>
            {detail && (
              <p className="text-xs text-slate-500">
                {detail.payslipNumber}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-500">
              <Loader2 className="mb-2 h-6 w-6 animate-spin text-[#153E63]" />
              <span className="text-sm">Loading payslip...</span>
            </div>
          ) : !detail ? (
            <p className="py-12 text-center text-sm text-slate-500">
              Payslip details not available.
            </p>
          ) : (
            <div className="mx-auto max-w-3xl border border-slate-300 bg-white p-6 sm:p-8 text-slate-900 shadow-xs">
              {/* 1. Company Header */}
              <div className="text-center">
                <h2 className="text-base sm:text-lg font-bold tracking-wide text-slate-900 uppercase">
                  SALARY SLIP FOR THE MONTH OF {periodLabel}
                </h2>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  {detail.companyName}
                </p>
                {detail.companyAddress && (
                  <p className="mt-0.5 text-xs text-slate-600">
                    {detail.companyAddress}
                  </p>
                )}
              </div>

              <hr className="my-5 border-slate-300" />

              {/* 2. Employee Information (2-Column Formal Layout) */}
              <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 sm:gap-8">
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[130px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Employee Name:
                    </span>
                    <span className="text-slate-900 uppercase">
                      {detail.employeeName}
                    </span>
                  </div>
                  <div className="grid grid-cols-[130px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Employee Id:
                    </span>
                    <span className="text-slate-900">
                      {detail.employeeCode}
                    </span>
                  </div>
                  <div className="grid grid-cols-[130px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Designation:
                    </span>
                    <span className="text-slate-900">
                      {detail.designationName}
                    </span>
                  </div>
                  <div className="grid grid-cols-[130px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Work Location:
                    </span>
                    <span className="text-slate-900 uppercase">
                      {detail.workLocationName || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[130px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Date Joined:
                    </span>
                    <span className="text-slate-900">
                      {formatDateJoined(detail.dateOfJoining || null)}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      PAN Number:
                    </span>
                    <span className="text-slate-900">
                      {detail.panNumber || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">UAN:</span>
                    <span className="text-slate-900">
                      {detail.uanNumber || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      PF Number:
                    </span>
                    <span className="text-slate-900">
                      {detail.pfNumber || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      ESI Number:
                    </span>
                    <span className="text-slate-900">
                      {detail.esiNumber || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Bank Account Number:
                    </span>
                    <span className="text-slate-900">
                      {detail.bankAccountNumber || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Bank Name:
                    </span>
                    <span className="text-slate-900 uppercase">
                      {detail.bankName || "-"}
                    </span>
                  </div>
                  <div className="grid grid-cols-[150px_1fr] gap-2">
                    <span className="font-bold text-slate-800">
                      Payable Days:
                    </span>
                    <span className="text-slate-900">
                      {detail.payableDays} Days
                    </span>
                  </div>
                </div>
              </div>

              <hr className="my-5 border-slate-300" />

              {/* 3. Attendance Summary Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-700 text-xs">
                  <thead>
                    <tr className="bg-white">
                      <th className="border border-slate-700 px-3 py-2 text-center font-bold text-slate-900">
                        Present Days
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-center font-bold text-slate-900">
                        Absent Days
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-center font-bold text-slate-900">
                        Half Days
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-center font-bold text-slate-900">
                        Leaves
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-center font-bold text-slate-900">
                        OT Hours
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-center font-bold text-slate-900">
                        Total Fine Hours
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {detail.presentDays ?? 0}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {detail.absentDays ?? detail.lopDays ?? 0}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {detail.halfDays ?? 0}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {detail.paidLeaveDays ?? 0}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {detail.otHours || "0 Mins"}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {detail.totalFineHours || "00:00 Hrs"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 4. Earnings and Deductions Unified Side-by-Side Table */}
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse border border-slate-700 text-xs">
                  <thead>
                    <tr className="bg-white">
                      <th className="border border-slate-700 px-3 py-2 text-left font-bold text-slate-900">
                        Earnings
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-right font-bold text-slate-900">
                        Full
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-right font-bold text-slate-900">
                        Earned Wages
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-left font-bold text-slate-900">
                        Deductions
                      </th>
                      <th className="border border-slate-700 px-3 py-2 text-right font-bold text-slate-900">
                        Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: totalRows }).map((_, idx) => {
                      const earn =
                        idx < detail.earnings.length
                          ? detail.earnings[idx]
                          : null;
                      const ded =
                        idx < detail.deductions.length
                          ? detail.deductions[idx]
                          : null;

                      return (
                        <tr key={`row-${idx}`}>
                          <td className="h-7 border border-slate-700 px-3 py-1.5 text-left">
                            {earn ? earn.name : ""}
                          </td>
                          <td className="border border-slate-700 px-3 py-1.5 text-right">
                            {earn
                              ? formatAmount(
                                  typeof earn.fullAmount === "number"
                                    ? earn.fullAmount
                                    : earn.amount,
                                )
                              : ""}
                          </td>
                          <td className="border border-slate-700 px-3 py-1.5 text-right">
                            {earn ? formatAmount(earn.amount) : ""}
                          </td>
                          <td className="border border-slate-700 px-3 py-1.5 text-left">
                            {ded ? ded.name : ""}
                          </td>
                          <td className="border border-slate-700 px-3 py-1.5 text-right">
                            {ded ? formatAmount(ded.amount) : ""}
                          </td>
                        </tr>
                      );
                    })}

                    {/* Fixed Gross Row */}
                    <tr>
                      <td className="border border-slate-700 px-3 py-1.5 font-bold text-slate-900">
                        Fixed Gross
                      </td>
                      <td className="border border-slate-700 px-3 py-1.5 text-right font-bold text-slate-900">
                        ₹{formatAmount(detail.grossSalary)}
                      </td>
                      <td className="border border-slate-700 px-3 py-1.5" />
                      <td className="border border-slate-700 px-3 py-1.5" />
                      <td className="border border-slate-700 px-3 py-1.5" />
                    </tr>

                    {/* Total Earnings / Total Deduction Row */}
                    <tr>
                      <td className="border border-slate-700 px-3 py-2 font-bold text-slate-900">
                        Total Earnings
                      </td>
                      <td className="border border-slate-700 px-3 py-2" />
                      <td className="border border-slate-700 px-3 py-2 text-right font-bold text-slate-900">
                        {formatCurrency(detail.totalEarnings)}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 font-bold text-slate-900">
                        Total Deduction
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-right font-bold text-slate-900">
                        {formatCurrency(detail.totalDeductions)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* 5. Net Payable Section */}
              <div className="mt-5 border border-slate-700">
                <div className="flex flex-wrap items-start justify-between gap-2 p-4">
                  <span className="text-base font-bold text-slate-900">
                    Total Net Payable
                  </span>
                  <div className="text-right">
                    <p className="text-lg font-bold text-slate-900">
                      {formatCurrency(detail.netSalary)}
                    </p>
                    <p className="mt-0.5 text-xs italic text-slate-600">
                      {detail.netPayInWords}
                    </p>
                  </div>
                </div>
                <div className="border-t border-slate-300 px-4 py-2.5 text-xs text-slate-500">
                  Employee Net Pay (Earnings - Deductions)
                </div>
              </div>

              <p className="mt-4 text-center text-[11px] text-slate-500">
                This is a system-generated payslip and does not require a
                physical signature.
              </p>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {detail && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4">
            <button
              type="button"
              onClick={() => onDownload(detail)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#153E63]/20 bg-white px-4 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Download PDF</span>
            </button>
            {canSendEmail && (
              <button
                type="button"
                onClick={() => onSendEmail(detail)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white hover:bg-[#103454] cursor-pointer"
              >
                <Mail className="h-4 w-4" />
                <span>Send Email</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default PayslipPreviewDrawer;
