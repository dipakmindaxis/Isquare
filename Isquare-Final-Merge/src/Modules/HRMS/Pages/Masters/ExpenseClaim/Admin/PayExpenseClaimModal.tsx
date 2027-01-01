
import React, { useEffect, useState } from "react";
import {
  Wallet,
  X,
  Loader2,
  CheckCircle2,
  CalendarDays,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";

import {
  payExpenseClaim,
  generateIdempotencyKey,
  formatCurrencyINR,
  extractExpenseClaimError,
  type ExpenseClaim,
} from "../Service/ExpenseClaimService";

interface PayExpenseClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  claim: ExpenseClaim | null;
}

const PayExpenseClaimModal: React.FC<PayExpenseClaimModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  claim,
}) => {
  const [paymentDate, setPaymentDate] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const localDate = new Date();
      const year = localDate.getFullYear();
      const month = String(localDate.getMonth() + 1).padStart(2, "0");
      const day = String(localDate.getDate()).padStart(2, "0");

      setPaymentDate(`${year}-${month}-${day}`);
      setPaymentReference("");
      setPaymentRemarks("");
      setIsConfirmed(false);
      setIsSubmitting(false);
    }
  }, [isOpen, claim?.id]);

  if (!isOpen || !claim) return null;

  const localToday = new Date();
  const today = [
    localToday.getFullYear(),
    String(localToday.getMonth() + 1).padStart(2, "0"),
    String(localToday.getDate()).padStart(2, "0"),
  ].join("-");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isSubmitting) return;

    if (!paymentDate) {
      toast.error("Please select payment date.");
      return;
    }

    if (paymentDate > today) {
      toast.error("Payment date cannot be in the future.");
      return;
    }

    if (!isConfirmed) {
      toast.error("Please confirm that the reimbursement has been paid.");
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
        paymentDate,
        paymentReference: paymentReference.trim() || undefined,
        paymentRemarks: paymentRemarks.trim() || undefined,
        idempotencyKey: generateIdempotencyKey(`EXP-PAY-${claim.id}`),
        rowVersionBase64: claim.rowVersionBase64,
      };

      await payExpenseClaim(claim.id, payload);

      toast.success("Expense claim marked as paid successfully.");

      onSuccess();
      onClose();
    } catch (error: unknown) {
      const apiError = extractExpenseClaimError(error);

      if (apiError.status === 409) {
        toast.error(
          "This claim was already updated. Please refresh the claim."
        );
        onSuccess();
        onClose();
      } else {
        toast.error(
          apiError.message || "Unable to process expense claim payment."
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-3 sm:p-4">

      {/* Modal Container */}
      <div className="flex w-full max-w-lg max-h-[80vh] flex-col overflow-hidden rounded-xl bg-white shadow-2xl">

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between bg-blue-50 px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-700">
              <Wallet size={20} />
            </div>

            <div>
              <h2 className="text-base font-semibold text-gray-800">
                Pay Expense Claim
              </h2>

              <p className="text-xs text-gray-500">
                Enter reimbursement payment details.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-2 text-gray-500 transition hover:bg-white hover:text-gray-700 disabled:opacity-50"
          >
            <X size={19} />
          </button>
        </div>

        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          {/* Scrollable Content */}
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">

            {/* Claim Information */}
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">

              <div className="mb-2 flex items-start justify-between gap-3">
                <span className="text-xs text-gray-500">
                  Employee Name
                </span>

                <span className="text-right text-sm font-semibold text-gray-800">
                  {claim.employeeName || "-"}
                </span>
              </div>

              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-xs text-gray-500">
                  Claim Code
                </span>

                <span className="text-sm font-semibold text-gray-800">
                  {claim.claimCode || `#${claim.id}`}
                </span>
              </div>

              <div className="mb-2 flex items-start justify-between gap-3">
                <span className="text-xs text-gray-500">
                  Claim Title
                </span>

                <span className="max-w-[65%] text-right text-sm font-medium text-gray-800">
                  {claim.claimTitle || "-"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-gray-200 pt-2">
                <span className="text-sm font-medium text-gray-600">
                  Approved Amount
                </span>

                <span className="text-base font-bold text-gray-900">
                  {formatCurrencyINR(claim.totalAmount)}
                </span>
              </div>
            </div>

            {/* Payment Date */}
            <div>
              <label
                htmlFor="expense-payment-date"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Payment Date
                <span className="ml-1 text-red-500">*</span>
              </label>

              <div className="relative">
                <CalendarDays
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  id="expense-payment-date"
                  type="date"
                  value={paymentDate}
                  max={today}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  required
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                />
              </div>
            </div>

            {/* Payment Reference */}
            <div>
              <label
                htmlFor="expense-payment-reference"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Payment Reference
                <span className="ml-1 text-gray-400">(Optional)</span>
              </label>

              <div className="relative">
                <CreditCard
                  size={17}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

                <input
                  id="expense-payment-reference"
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  maxLength={100}
                  placeholder="Enter transaction / UTR reference"
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
                />
              </div>
            </div>

            {/* Payment Remarks */}
            <div>
              <label
                htmlFor="expense-payment-remarks"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Payment Remarks
                <span className="ml-1 text-gray-400">(Optional)</span>
              </label>

              <textarea
                id="expense-payment-remarks"
                value={paymentRemarks}
                onChange={(e) => setPaymentRemarks(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Enter payment remarks..."
                disabled={isSubmitting}
                className="w-full resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              />

              <div className="mt-1 text-right text-xs text-gray-400">
                {paymentRemarks.length}/1000
              </div>
            </div>

            {/* Payment Confirmation */}
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <input
                type="checkbox"
                checked={isConfirmed}
                onChange={(e) => setIsConfirmed(e.target.checked)}
                disabled={isSubmitting}
                className="mt-0.5 h-4 w-4 accent-blue-600"
              />

              <span className="text-sm text-gray-700">
                I confirm that the approved amount has already been
                reimbursed to the employee.
                <span className="ml-1 text-red-500">*</span>
              </span>
            </label>
          </div>

          {/* Fixed Footer */}
          <div className="flex shrink-0 justify-end gap-3 border-t border-gray-200 bg-gray-50 px-5 py-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !isConfirmed || !paymentDate}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  Mark as Paid
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default PayExpenseClaimModal;
