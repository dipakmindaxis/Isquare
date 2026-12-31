import React, { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  extractAdvanceError,
  reverseAdvanceDisbursement,
  reverseAdvanceRepayment,
} from "./Services/AdvanceService";

interface Props {
  isOpen: boolean;
  advanceId: number;
  transactionId: number;
  transactionType: "repayment" | "disbursement";
  onClose: () => void;
  onSuccess: () => void;
}

const AdvanceReversalModal: React.FC<Props> = ({
  isOpen,
  advanceId,
  transactionId,
  transactionType,
  onClose,
  onSuccess,
}) => {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      toast.error("Reversal reason is required.");
      return;
    }
    setSaving(true);
    try {
      if (transactionType === "repayment") {
        await reverseAdvanceRepayment(advanceId, transactionId, reason.trim());
      } else {
        await reverseAdvanceDisbursement(advanceId, transactionId, reason.trim());
      }
      toast.success("Transaction reversed successfully.");
      setReason("");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to reverse transaction."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-rose-700">
            Reverse {transactionType === "repayment" ? "Repayment" : "Disbursement"}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Reason *</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain why this transaction is being reversed..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-rose-500"
              required
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirm Reversal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdvanceReversalModal;
