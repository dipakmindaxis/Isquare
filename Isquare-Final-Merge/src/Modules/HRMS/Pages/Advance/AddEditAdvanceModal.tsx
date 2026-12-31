import React, { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AdvanceListItem } from "./AdvanceTypes";
import {
  createAdvanceRequest,
  extractAdvanceError,
  updateAdvanceRequest,
} from "./Services/AdvanceService";

interface Props {
  isOpen: boolean;
  item: AdvanceListItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const AddEditAdvanceModal: React.FC<Props> = ({ isOpen, item, onClose, onSuccess }) => {
  const isEdit = Boolean(item);
  const [requestedAmount, setRequestedAmount] = useState("");
  const [requestedRepaymentType, setRequestedRepaymentType] = useState("MonthlyInstallments");
  const [requestedInstallments, setRequestedInstallments] = useState("3");
  const [preferredRepaymentMethod, setPreferredRepaymentMethod] = useState("SalaryDeduction");
  const [reason, setReason] = useState("");
  const [employeeRemarks, setEmployeeRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (item) {
      setRequestedAmount(String(item.requestedAmount));
      setRequestedRepaymentType(item.requestedRepaymentType);
      setRequestedInstallments(String(item.requestedInstallments));
      setPreferredRepaymentMethod(item.preferredRepaymentMethod);
      setReason(item.reason);
      setEmployeeRemarks(item.employeeRemarks || "");
    } else {
      setRequestedAmount("");
      setRequestedRepaymentType("MonthlyInstallments");
      setRequestedInstallments("3");
      setPreferredRepaymentMethod("SalaryDeduction");
      setReason("");
      setEmployeeRemarks("");
    }
  }, [isOpen, item]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(requestedAmount);
    if (!amount || amount <= 0) {
      toast.error("Enter a valid requested amount.");
      return;
    }
    if (!reason.trim()) {
      toast.error("Reason is required.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        requestedAmount: amount,
        requestedRepaymentType,
        requestedInstallments:
          requestedRepaymentType === "OneTime" ? 1 : Math.max(1, Number(requestedInstallments) || 1),
        preferredRepaymentMethod,
        reason: reason.trim(),
        employeeRemarks: employeeRemarks.trim() || null,
      };
      if (isEdit && item) {
        await updateAdvanceRequest(item.id, {
          ...payload,
          rowVersionBase64: item.rowVersionBase64,
        });
        toast.success("Advance request updated.");
      } else {
        await createAdvanceRequest(payload);
        toast.success("Advance request submitted.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to save advance request."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {isEdit ? "Edit Advance Request" : "Request Salary Advance"}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Amount *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                value={requestedAmount}
                onChange={(e) => setRequestedAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Repayment Type</label>
              <select
                value={requestedRepaymentType}
                onChange={(e) => setRequestedRepaymentType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
              >
                <option value="MonthlyInstallments">Monthly Installments</option>
                <option value="OneTime">One Time</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Installments</label>
              <input
                type="number"
                min="1"
                max="24"
                disabled={requestedRepaymentType === "OneTime"}
                value={requestedRepaymentType === "OneTime" ? "1" : requestedInstallments}
                onChange={(e) => setRequestedInstallments(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63] disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Preferred Method</label>
              <select
                value={preferredRepaymentMethod}
                onChange={(e) => setPreferredRepaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
              >
                <option value="SalaryDeduction">Salary Deduction</option>
                <option value="ManualPayment">Manual Payment</option>
                <option value="Both">Both</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Reason *</label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Remarks</label>
            <textarea
              rows={2}
              value={employeeRemarks}
              onChange={(e) => setEmployeeRemarks(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white hover:bg-[#103454] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? "Update" : "Submit Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEditAdvanceModal;
