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

const formatInr = (val: number): string =>
  `₹ ${val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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
    ? `${MONTHS[Math.max(0, detail.month - 1)]} ${detail.year}`
    : "";

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-bold text-[#153E63]">
              Payslip Preview
            </h3>
            {detail && (
              <p className="text-xs text-slate-500">
                {detail.payslipNumber} &bull; {periodLabel}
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
        <div className="flex-1 overflow-y-auto p-6">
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
            <div className="space-y-5 rounded-2xl border border-slate-200 p-5">
              {/* Company Header */}
              <div className="border-b-2 border-[#FF7900] pb-3 text-center">
                <h2 className="text-xl font-bold text-[#153E63]">
                  {detail.companyName}
                </h2>
                {detail.companyAddress && (
                  <p className="mt-0.5 text-xs text-slate-500">
                    {detail.companyAddress}
                  </p>
                )}
                <p className="mt-2 text-xs font-bold uppercase tracking-wider text-[#FF7900]">
                  Payslip for {periodLabel}
                </p>
              </div>

              {/* Employee Info Grid */}
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-400">Employee Name</span>
                  <p className="font-semibold text-[#153E63]">
                    {detail.employeeName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Employee Code</span>
                  <p className="font-semibold text-slate-700">
                    {detail.employeeCode}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Department</span>
                  <p className="font-semibold text-slate-700">
                    {detail.departmentName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Designation</span>
                  <p className="font-semibold text-slate-700">
                    {detail.designationName}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">PAN</span>
                  <p className="font-semibold text-slate-700">
                    {detail.panNumber || "-"}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">UAN</span>
                  <p className="font-semibold text-slate-700">
                    {detail.uanNumber || "-"}
                  </p>
                </div>
              </div>

              {/* Attendance Summary */}
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs sm:grid-cols-6">
                <div>
                  <span className="text-slate-400">Total</span>
                  <p className="font-bold text-[#153E63]">
                    {detail.totalDaysInMonth}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Payable</span>
                  <p className="font-bold text-emerald-700">
                    {detail.payableDays}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Present</span>
                  <p className="font-bold text-slate-700">
                    {detail.presentDays}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Leave</span>
                  <p className="font-bold text-slate-700">
                    {detail.paidLeaveDays}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">OD</span>
                  <p className="font-bold text-[#FF7900]">
                    {detail.outdoorDutyDays}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">LOP</span>
                  <p className="font-bold text-rose-600">{detail.lopDays}</p>
                </div>
              </div>

              {/* Earnings vs Deductions */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="bg-[#153E63] px-3 py-2 text-xs font-bold uppercase text-white">
                    Earnings
                  </div>
                  <div className="space-y-2 p-3 text-sm">
                    {detail.earnings.map((e, i) => (
                      <div key={`earn-${i}`} className="flex justify-between">
                        <span className="text-slate-600">{e.name}</span>
                        <span className="font-semibold text-slate-800">
                          {formatInr(e.amount)}
                        </span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-[#153E63]">
                      <span>Total Earnings</span>
                      <span>{formatInr(detail.totalEarnings)}</span>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="bg-[#FF7900] px-3 py-2 text-xs font-bold uppercase text-white">
                    Deductions
                  </div>
                  <div className="space-y-2 p-3 text-sm">
                    {detail.deductions.length === 0 ? (
                      <p className="text-xs text-slate-400">No deductions.</p>
                    ) : (
                      detail.deductions.map((d, i) => (
                        <div key={`ded-${i}`} className="flex justify-between">
                          <span className="text-slate-600">
                            {d.name}
                            {(d.source === "Advance" ||
                              d.source === "Canteen") && (
                              <span className="ml-1 rounded bg-[#FF7900]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#FF7900]">
                                {d.source}
                              </span>
                            )}
                          </span>
                          <span className="font-semibold text-slate-800">
                            {formatInr(d.amount)}
                          </span>
                        </div>
                      ))
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-[#FF7900]">
                      <span>Total Deductions</span>
                      <span>{formatInr(detail.totalDeductions)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Pay */}
              <div className="rounded-xl bg-[#153E63]/5 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-[#153E63]">
                    Net Salary Payable
                  </span>
                  <span className="text-2xl font-extrabold text-[#153E63]">
                    {formatInr(detail.netSalary)}
                  </span>
                </div>
                <p className="mt-1 text-xs italic text-slate-600">
                  {detail.netPayInWords}
                </p>
              </div>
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
