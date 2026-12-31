import React, { useState } from "react";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AdvanceListItem } from "./AdvanceTypes";
import {
  acceptAdvanceTerms,
  declineAdvanceTerms,
  extractAdvanceError,
  formatInr,
} from "./Services/AdvanceService";

interface Props {
  isOpen: boolean;
  item: AdvanceListItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const AcceptAdvanceTermsModal: React.FC<Props> = ({ isOpen, item, onClose, onSuccess }) => {
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  if (!isOpen || !item) return null;

  const handleDecision = async (accept: boolean) => {
    setSaving(true);
    try {
      if (accept) {
        await acceptAdvanceTerms(item.id, remarks.trim(), item.rowVersionBase64);
        toast.success("Approved terms accepted.");
      } else {
        await declineAdvanceTerms(item.id, remarks.trim(), item.rowVersionBase64);
        toast.success("Advance terms declined.");
      }
      setRemarks("");
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to update advance terms."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">Accept Approved Terms</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-4 p-6 text-sm text-slate-700">
          <div className="rounded-xl bg-slate-50 p-3 space-y-1">
            <div>Requested: <strong>{formatInr(item.requestedAmount)}</strong></div>
            <div>Approved: <strong className="text-emerald-700">{formatInr(item.approvedAmount)}</strong></div>
            <div>Installments: <strong>{item.approvedInstallments ?? item.requestedInstallments}</strong></div>
            {item.hrRemarks && <div>HR Remarks: {item.hrRemarks}</div>}
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Remarks (optional)</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision(false)}
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700"
            >
              Decline
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleDecision(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Accept Terms
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AcceptAdvanceTermsModal;
