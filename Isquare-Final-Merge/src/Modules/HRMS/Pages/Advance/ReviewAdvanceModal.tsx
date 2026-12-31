import React, { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AdvanceListItem } from "./AdvanceTypes";
import {
  approveAdvanceRequest,
  extractAdvanceError,
  formatInr,
  rejectAdvanceRequest,
} from "./Services/AdvanceService";

interface Props {
  isOpen: boolean;
  item: AdvanceListItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const ReviewAdvanceModal: React.FC<Props> = ({ isOpen, item, onClose, onSuccess }) => {
  const [decision, setDecision] = useState<"approve" | "reject">("approve");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [approvedRepaymentType, setApprovedRepaymentType] = useState("MonthlyInstallments");
  const [approvedInstallments, setApprovedInstallments] = useState("1");
  const [approvedRepaymentMethod, setApprovedRepaymentMethod] = useState("SalaryDeduction");
  const [firstDueDate, setFirstDueDate] = useState("");
  const [hrRemarks, setHrRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !item) return;
    setDecision("approve");
    setApprovedAmount(String(item.requestedAmount));
    setApprovedRepaymentType(item.requestedRepaymentType);
    setApprovedInstallments(String(item.requestedInstallments));
    setApprovedRepaymentMethod(item.preferredRepaymentMethod);
    setFirstDueDate("");
    setHrRemarks("");
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (decision === "approve") {
        const res = await approveAdvanceRequest(item.id, {
          approvedAmount: Number(approvedAmount),
          approvedRepaymentType,
          approvedInstallments:
            approvedRepaymentType === "OneTime" ? 1 : Math.max(1, Number(approvedInstallments) || 1),
          approvedRepaymentMethod,
          firstDueDate: firstDueDate || null,
          hrRemarks: hrRemarks.trim() || null,
          rowVersionBase64: item.rowVersionBase64,
        });
        toast.success(`Advance ${res.status}.`);
      } else {
        await rejectAdvanceRequest(item.id, hrRemarks.trim(), item.rowVersionBase64);
        toast.success("Advance request rejected.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to review advance request."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">Review {item.advanceCode}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            <span className="font-semibold">{item.employeeName}</span> requested{" "}
            <span className="font-bold text-[#153E63]">{formatInr(item.requestedAmount)}</span>{" "}
            ({item.requestedInstallments} installment(s)).
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDecision("approve")}
              className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold ${
                decision === "approve"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => setDecision("reject")}
              className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold ${
                decision === "reject"
                  ? "border-rose-600 bg-rose-50 text-rose-700"
                  : "border-slate-200 text-slate-600"
              }`}
            >
              Reject
            </button>
          </div>
          {decision === "approve" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Approved Amount *</label>
                <input
                  type="number"
                  step="0.01"
                  max={item.requestedAmount}
                  value={approvedAmount}
                  onChange={(e) => setApprovedAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Installments</label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  disabled={approvedRepaymentType === "OneTime"}
                  value={approvedRepaymentType === "OneTime" ? "1" : approvedInstallments}
                  onChange={(e) => setApprovedInstallments(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63] disabled:bg-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Repayment Type</label>
                <select
                  value={approvedRepaymentType}
                  onChange={(e) => setApprovedRepaymentType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
                >
                  <option value="MonthlyInstallments">Monthly Installments</option>
                  <option value="OneTime">One Time</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Method</label>
                <select
                  value={approvedRepaymentMethod}
                  onChange={(e) => setApprovedRepaymentMethod(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
                >
                  <option value="SalaryDeduction">Salary Deduction</option>
                  <option value="ManualPayment">Manual Payment</option>
                  <option value="Both">Both</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">First Due Date (optional)</label>
                <input
                  type="date"
                  value={firstDueDate}
                  onChange={(e) => setFirstDueDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
                />
              </div>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
              HR Remarks {decision === "reject" ? "*" : ""}
            </label>
            <textarea
              rows={2}
              value={hrRemarks}
              onChange={(e) => setHrRemarks(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#153E63]"
              required={decision === "reject"}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className={`inline-flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                decision === "approve" ? "bg-[#153E63]" : "bg-rose-600"
              }`}
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {decision === "approve" ? "Submit Approval" : "Reject Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReviewAdvanceModal;
