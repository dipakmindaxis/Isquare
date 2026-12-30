import React, { useEffect, useState } from "react";
import {
  Briefcase,
  Calendar,
  CheckCircle2,
  Loader2,
  User,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  extractOutdoorDutyError,
  getOutdoorDutyById,
  updateOutdoorDutyStatus,
  type OutdoorDutyItem,
} from "./Services/OutdoorDutyService";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";

interface OutdoorDutyActionModalProps {
  isOpen: boolean;
  requestId: number | null;
  isApprovalMode: boolean;
  canEdit: boolean;
  onClose: () => void;
  onActionSuccess: () => void;
}

const formatDisplayDate = (iso: string | null): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getStatusPillClass = (status: string): string => {
  const s = status.toLowerCase();
  if (s === "approved")
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (s === "rejected") return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
};

const OutdoorDutyActionModal: React.FC<OutdoorDutyActionModalProps> = ({
  isOpen,
  requestId,
  isApprovalMode,
  canEdit,
  onClose,
  onActionSuccess,
}) => {
  const [detail, setDetail] = useState<OutdoorDutyItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [managerRemarks, setManagerRemarks] = useState<string>("");
  const [pendingAction, setPendingAction] = useState<
    "Approved" | "Rejected" | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen || !requestId) {
      setDetail(null);
      setManagerRemarks("");
      setPendingAction(null);
      return;
    }

    let active = true;
    const loadDetail = async () => {
      setIsLoading(true);
      try {
        const res = await getOutdoorDutyById(requestId);
        if (!active) return;
        setDetail(res);
        setManagerRemarks(res?.managerRemarks || "");
      } catch (err) {
        if (!active) return;
        toast.error(
          extractOutdoorDutyError(
            err instanceof Error ? err : String(err),
            "Failed to load Outdoor Duty details.",
          ),
        );
      } finally {
        if (active) setIsLoading(false);
      }
    };

    loadDetail();
    return () => {
      active = false;
    };
  }, [isOpen, requestId]);

  if (!isOpen || !requestId) return null;

  const canTakeAction =
    detail !== null &&
    canEdit &&
    isApprovalMode &&
    detail.status.toLowerCase() === "pending";

  const handleConfirmAction = async () => {
    if (!detail || !pendingAction) return;
    setIsSubmitting(true);
    try {
      await updateOutdoorDutyStatus(detail.id, {
        status: pendingAction,
        managerRemarks: managerRemarks.trim() ? managerRemarks.trim() : null,
      });
      toast.success(
        `Outdoor Duty #${detail.id} ${pendingAction.toLowerCase()} successfully.`,
      );
      setPendingAction(null);
      onActionSuccess();
      onClose();
    } catch (err) {
      toast.error(
        extractOutdoorDutyError(
          err instanceof Error ? err : String(err),
          `Failed to ${pendingAction.toLowerCase()} Outdoor Duty request.`,
        ),
      );
      setPendingAction(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
        <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
                <Briefcase className="h-5 w-5" />
              </div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-lg font-bold text-[#153E63]">
                  Outdoor Duty #{requestId}
                </h3>
                {detail && (
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getStatusPillClass(detail.status)}`}
                  >
                    {detail.status}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-6">
            {isLoading ? (
              <div className="py-12 text-center text-slate-500">
                <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                Loading Outdoor Duty details...
              </div>
            ) : !detail ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Request details not found.
              </p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
                  <div className="flex items-start gap-2.5">
                    <User className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <span className="block text-xs font-semibold uppercase text-slate-400">
                        Employee
                      </span>
                      <p className="text-sm font-bold text-[#153E63]">
                        {detail.employeeName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {detail.employeeCode}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Calendar className="mt-0.5 h-4 w-4 text-slate-400" />
                    <div>
                      <span className="block text-xs font-semibold uppercase text-slate-400">
                        Duration / Dates
                      </span>
                      <p className="text-sm font-bold text-[#153E63]">
                        {formatDisplayDate(detail.fromDate)} &ndash;{" "}
                        {formatDisplayDate(detail.toDate)}
                      </p>
                      <p className="text-xs font-semibold text-[#FF7900]">
                        {detail.totalDays} Day
                        {detail.totalDays === 1 ? "" : "s"} &bull; Applied{" "}
                        {formatDisplayDate(detail.appliedDate)}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-500">
                    Description
                  </span>
                  <p className="mt-1 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-700">
                    {detail.description}
                  </p>
                </div>

                {detail.status.toLowerCase() !== "pending" && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <span className="block text-xs font-semibold uppercase text-slate-400">
                          Reviewed By
                        </span>
                        <span className="font-semibold text-slate-800">
                          {detail.approverName || "-"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold uppercase text-slate-400">
                          Reviewed On
                        </span>
                        <span className="font-semibold text-slate-800">
                          {formatDisplayDate(detail.approvalDate)}
                        </span>
                      </div>
                    </div>
                    {detail.managerRemarks && (
                      <div className="mt-3">
                        <span className="block text-xs font-semibold uppercase text-slate-400">
                          Manager Remarks
                        </span>
                        <p className="mt-0.5 text-slate-700">
                          {detail.managerRemarks}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {canTakeAction && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                      Manager Remarks
                    </label>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={managerRemarks}
                      onChange={(e) => setManagerRemarks(e.target.value)}
                      placeholder="Optional approval or rejection remarks..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Close
            </button>
            {canTakeAction && (
              <>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setPendingAction("Rejected")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
                >
                  <XCircle className="h-4 w-4" />
                  <span>Reject</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setPendingAction("Approved")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Approve</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmationModal
        isOpen={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        onConfirm={handleConfirmAction}
        title={
          pendingAction === "Approved"
            ? "Approve Outdoor Duty"
            : "Reject Outdoor Duty"
        }
        message={
          pendingAction === "Approved"
            ? `Approve Outdoor Duty #${detail ? detail.id : 0}?`
            : `Reject Outdoor Duty #${detail ? detail.id : 0}?`
        }
        confirmText={pendingAction === "Approved" ? "Approve" : "Reject"}
        confirmButtonVariant={pendingAction === "Approved" ? "primary" : "danger"}
      />
    </>
  );
};

export default OutdoorDutyActionModal;
