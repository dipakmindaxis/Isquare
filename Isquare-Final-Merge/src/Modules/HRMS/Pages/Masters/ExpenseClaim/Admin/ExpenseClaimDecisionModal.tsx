
import React, { useEffect, useState } from "react";
import { CheckCircle2, X, XCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";

import {
  approveExpenseClaim,
  rejectExpenseClaim,
  extractExpenseClaimError,
  formatCurrencyINR,
  type ExpenseClaim,
} from "../Service/ExpenseClaimService";

interface ExpenseClaimDecisionModalProps {
  isOpen: boolean;
  mode: "approve" | "reject";
  claim: ExpenseClaim | null;
  onClose: () => void;
  onSuccess: () => void;
}

const ExpenseClaimDecisionModal: React.FC<
  ExpenseClaimDecisionModalProps
> = ({ isOpen, mode, claim, onClose, onSuccess }) => {
  const [remarks, setRemarks] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isApprove = mode === "approve";

  useEffect(() => {
    if (isOpen) {
      setRemarks("");
      setIsSubmitting(false);
    }
  }, [isOpen, mode, claim?.id]);

  if (!isOpen || !claim) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isSubmitting) return;

    const trimmedRemarks = remarks.trim();

    if (!isApprove && !trimmedRemarks) {
      toast.error("Please enter rejection reason.");
      return;
    }

    if (!claim.rowVersionBase64) {
      toast.error(
        "Claim version information is missing. Please refresh the claim."
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        remarks: trimmedRemarks || undefined,
        rowVersionBase64: claim.rowVersionBase64,
      };

      if (isApprove) {
        await approveExpenseClaim(claim.id, payload);
        toast.success("Expense claim approved successfully.");
      } else {
        await rejectExpenseClaim(claim.id, payload);
        toast.success("Expense claim rejected successfully.");
      }

      onSuccess();
      onClose();
    } catch (error: unknown) {
      const apiError = extractExpenseClaimError(error);

      if (apiError.status === 409) {
        toast.error(
          "This claim was already updated. Please refresh and try again."
        );
        onSuccess();
        onClose();
      } else {
        toast.error(
          apiError.message || "Unable to process expense claim."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl">

        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 ${
            isApprove ? "bg-green-50" : "bg-red-50"
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-full ${
                isApprove
                  ? "bg-green-100 text-green-700"
                  : "bg-red-100 text-red-700"
              }`}
            >
              {isApprove ? (
                <CheckCircle2 size={22} />
              ) : (
                <XCircle size={22} />
              )}
            </div>

            <div>
              <h2 className="text-lg font-semibold text-gray-800">
                {isApprove
                  ? "Approve Expense Claim"
                  : "Reject Expense Claim"}
              </h2>

              <p className="text-sm text-gray-500">
                {isApprove
                  ? "Confirm approval of this expense claim."
                  : "Provide a reason for rejecting this claim."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-2 text-gray-500 transition hover:bg-white hover:text-gray-700 disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit}>
          <div className="space-y-5 p-6">

            {/* Claim Information */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">

              {/* Employee Name */}
              <div className="mb-3 flex items-start justify-between gap-3">
                <span className="text-sm text-gray-500">
                  Employee Name
                </span>

                <span className="text-right text-sm font-semibold text-gray-800">
                  {claim.employeeName || "-"}
                </span>
              </div>

              {/* Claim Code */}
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500">
                  Claim Code
                </span>

                <span className="text-sm font-semibold text-gray-800">
                  {claim.claimCode || `#${claim.id}`}
                </span>
              </div>

              {/* Claim Title */}
              <div className="mb-3 flex items-start justify-between gap-3">
                <span className="text-sm text-gray-500">
                  Claim Title
                </span>

                <span className="max-w-[65%] text-right text-sm font-medium text-gray-800">
                  {claim.claimTitle || "-"}
                </span>
              </div>

              {/* Total Amount */}
              <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-3">
                <span className="text-sm font-medium text-gray-600">
                  Total Amount
                </span>

                <span className="text-lg font-bold text-gray-900">
                  {formatCurrencyINR(claim.totalAmount)}
                </span>
              </div>
            </div>

            {/* Remarks */}
            <div>
              <label
                htmlFor="expense-claim-decision-remarks"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                {isApprove ? "Approval Remarks" : "Rejection Reason"}

                {!isApprove && (
                  <span className="ml-1 text-red-500">*</span>
                )}

                {isApprove && (
                  <span className="ml-1 text-gray-400">
                    (Optional)
                  </span>
                )}
              </label>

              <textarea
                id="expense-claim-decision-remarks"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={4}
                maxLength={1000}
                required={!isApprove}
                placeholder={
                  isApprove
                    ? "Enter approval remarks (optional)..."
                    : "Enter reason for rejecting this expense claim..."
                }
                disabled={isSubmitting}
                className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              />

              <div className="mt-1 text-right text-xs text-gray-400">
                {remarks.length}/1000
              </div>
            </div>

            {/* Confirmation Message */}
            <div
              className={`rounded-lg p-3 text-sm ${
                isApprove
                  ? "bg-green-50 text-green-800"
                  : "bg-red-50 text-red-800"
              }`}
            >
              {isApprove
                ? "Are you sure you want to approve this expense claim?"
                : "This action will reject the expense claim. Please verify the rejection reason before proceeding."}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 border-t border-gray-200 bg-gray-50 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                isSubmitting || (!isApprove && !remarks.trim())
              }
              className={`flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60 ${
                isApprove
                  ? "bg-green-600 hover:bg-green-700"
                  : "bg-red-600 hover:bg-red-700"
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Processing...
                </>
              ) : isApprove ? (
                <>
                  <CheckCircle2 size={16} />
                  Confirm Approval
                </>
              ) : (
                <>
                  <XCircle size={16} />
                  Confirm Rejection
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ExpenseClaimDecisionModal;
