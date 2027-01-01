import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import {
  approveVerificationLeave,
  completePayrollVerification,
  rejectVerificationLeave,
  type PayrollVerificationSummary,
} from "./Services/PayrollService";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";

interface PrePayrollVerificationSectionProps {
  month: number;
  year: number;
  verification: PayrollVerificationSummary | null;
  isLoading: boolean;
  isProcessed: boolean;
  onRefresh: () => void;
}

const MONTHS_SHORT: Record<string, string> = {
  jan: "01",
  feb: "02",
  mar: "03",
  apr: "04",
  may: "05",
  jun: "06",
  jul: "07",
  aug: "08",
  sep: "09",
  oct: "10",
  nov: "11",
  dec: "12",
};

const extractIsoDateFromIssue = (issueText: string): string => {
  const m = issueText.match(/(\d{2})\s+([A-Za-z]{3})\s+(\d{4})/);
  if (!m) return "";
  const monthNum = MONTHS_SHORT[m[2].toLowerCase()];
  return monthNum ? `${m[3]}-${monthNum}-${m[1]}` : "";
};

const PrePayrollVerificationSection: React.FC<
  PrePayrollVerificationSectionProps
> = ({ month, year, verification, isLoading, isProcessed, onRefresh }) => {
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [remarks, setRemarks] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const isVerified = verification ? verification.isVerified : false;
  const attendanceReady = verification ? verification.attendanceReady : false;
  const leaveReady = verification ? verification.leaveReady : true;
  const pendingOdCount = verification
    ? verification.pendingOutdoorDutyCount
    : 0;
  const hasBlockers =
    !attendanceReady ||
    !leaveReady ||
    pendingOdCount > 0;

  const handleCompleteVerification = async () => {
    setIsSubmitting(true);
    try {
      await completePayrollVerification(
        month,
        year,
        remarks.trim() !== "" ? remarks.trim() : null,
      );
      toast.success("Pre-payroll verification completed.");
      setConfirmOpen(false);
      setRemarks("");
      onRefresh();
    } catch {
      toast.error("Failed to complete verification.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLeaveAction = async (
    leaveId: number,
    action: "approve" | "reject",
  ) => {
    try {
      if (action === "approve") {
        await approveVerificationLeave(leaveId);
        toast.success("Leave request approved.");
      } else {
        await rejectVerificationLeave(leaveId);
        toast.success("Leave request rejected.");
      }
      onRefresh();
    } catch {
      toast.error(`Failed to ${action} leave request.`);
    }
  };

  return (
    <>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {/* Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-bold text-[#153E63]">
              Attendance &amp; Leave Review
            </h2>
            {isVerified ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Verified</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-semibold text-amber-700">
                <Clock className="h-3.5 w-3.5" />
                <span>Verification Required</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#153E63] transition hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              disabled={isProcessed || isVerified || isSubmitting || hasBlockers}
              onClick={() => setConfirmOpen(true)}
              title={
                hasBlockers
                  ? "Resolve all pending attendance, leave, and OD items before completing verification."
                  : undefined
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {isVerified ? "Verified" : "Complete Verification"}
              </span>
            </button>
          </div>
        </div>

        {/* Review Cards Grid */}
        <div
          className={`mt-4 grid grid-cols-1 gap-4 ${
            pendingOdCount > 0 ? "lg:grid-cols-3" : "lg:grid-cols-2"
          }`}
        >
          {/* Review Attendance Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
                <CalendarCheck className="h-5 w-5" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#153E63]">
                  Review Attendance
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    attendanceReady
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {attendanceReady
                    ? "Verified"
                    : `${verification ? verification.attendanceIssuesCount : 0} Issues`}
                </span>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() =>
                  navigate(
                    `/hrms/attendance?fromPayroll=1&month=${month}&year=${year}`,
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] cursor-pointer"
              >
                <span>Review Attendance</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Review Leave Card */}
          <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
                <FileText className="h-5 w-5" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[#153E63]">
                  Review Leave
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    leaveReady
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-amber-100 text-amber-700"
                  }`}
                >
                  {leaveReady
                    ? "Ready"
                    : `${verification ? verification.pendingLeaveCount : 0} Pending`}
                </span>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => navigate("/hrms/leave-requests")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] cursor-pointer"
              >
                <span>Review Leave</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Pending Outdoor Duty Card (only if overlapping pending OD exist) */}
          {pendingOdCount > 0 && (
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF7900]/10 text-[#FF7900]">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-[#153E63]">
                    Outdoor Duty (OD)
                  </h3>
                  <span className="rounded-full bg-[#FF7900]/15 px-2.5 py-0.5 text-xs font-semibold text-[#b85600]">
                    {pendingOdCount} Pending
                  </span>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      `/hrms/outdoor?tab=team-approvals&month=${month}&year=${year}&fromPayroll=1`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7900] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#e56d00] cursor-pointer"
                >
                  <span>Review OD</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Inline Attendance Issues list */}
        {verification && verification.attendanceIssues.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-amber-800">
              Attendance Issues ({verification.attendanceIssues.length})
            </p>
            <div className="space-y-2">
              {verification.attendanceIssues.slice(0, 5).map((iss, idx) => {
                const issueDate = extractIsoDateFromIssue(iss.issue);
                return (
                  <div
                    key={`att-iss-${iss.employeeID}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/70 bg-white px-4 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-[#153E63]">
                        {iss.employeeName} ({iss.employeeCode})
                      </span>{" "}
                      &bull; <span className="text-slate-600">{iss.issue}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate(
                          `/hrms/attendance?fromPayroll=1&month=${month}&year=${year}${
                            issueDate ? `&date=${issueDate}` : ""
                          }`,
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#153E63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#103454] cursor-pointer"
                    >
                      <span>Fix Punch</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Pending Leaves quick actions */}
        {verification && verification.pendingLeaves.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-amber-800">
              Quick Leave Approvals
            </p>
            <div className="space-y-2">
              {verification.pendingLeaves.slice(0, 5).map((lv) => (
                <div
                  key={lv.leaveRequestId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200/70 bg-white px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-semibold text-[#153E63]">
                      {lv.employeeName} ({lv.employeeCode})
                    </span>{" "}
                    &bull; {lv.leaveTypeName} ({lv.days} day
                    {lv.days === 1 ? "" : "s"})
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleLeaveAction(lv.leaveRequestId, "approve")
                      }
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleLeaveAction(lv.leaveRequestId, "reject")
                      }
                      className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* LWF Warnings only (no duplicate blockers) */}
        {verification && verification.lwfWarnings.length > 0 && (
          <div className="mt-4 space-y-2">
            {verification.lwfWarnings.map((w, i) => (
              <div
                key={`w-${i}`}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-600"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 text-slate-500" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleCompleteVerification}
        title="Complete Pre-Payroll Verification"
        message={`Mark attendance, leave, and outdoor duty as verified for this payroll period?`}
        confirmText={isSubmitting ? "Verifying..." : "Complete Verification"}
        confirmButtonVariant="primary"
      />
    </>
  );
};

export default PrePayrollVerificationSection;
