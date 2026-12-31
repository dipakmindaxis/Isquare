import React, { useEffect, useState } from "react";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import type { AdvanceListItem } from "./AdvanceTypes";
import {
  extractAdvanceError,
  formatInr,
  recordAdvanceRepayment,
  settleAdvance,
} from "./Services/AdvanceService";

interface Props {
  isOpen: boolean;
  item: AdvanceListItem | null;
  earlySettlement?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AdvanceRepaymentModal: React.FC<Props> = ({
  isOpen,
  item,
  earlySettlement = false,
  onClose,
  onSuccess,
}) => {
  const [amount, setAmount] = useState("");
  const [repaymentDate, setRepaymentDate] = useState(new Date().toISOString().split("T")[0]);
  const [paymentMode, setPaymentMode] = useState("BankTransfer");
  const [transactionReference, setTransactionReference] = useState("");
  const [remarks, setRemarks] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !item) return;
    setAmount(String(item.outstandingAmount));
    setRepaymentDate(new Date().toISOString().split("T")[0]);
    setPaymentMode("BankTransfer");
    setTransactionReference("");
    setRemarks(earlySettlement ? "Early settlement" : "");
  }, [isOpen, item, earlySettlement]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        amount: Number(amount),
        repaymentDate,
        paymentMode,
        transactionReference: transactionReference.trim() || null,
        remarks: remarks.trim() || null,
      };
      if (earlySettlement) {
        await settleAdvance(item.id, payload);
        toast.success("Advance settled successfully.");
      } else {
        await recordAdvanceRepayment(item.id, payload);
        toast.success("Repayment recorded successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to record repayment."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {earlySettlement ? `Early Settle ${item.advanceCode}` : `Record Repayment (${item.advanceCode})`}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
            Outstanding Balance: <strong className="text-[#153E63]">{formatInr(item.outstandingAmount)}</strong>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Amount *</label>
            <input
              type="number"
              step="0.01"
              max={item.outstandingAmount}
              disabled={earlySettlement}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-100"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Date *</label>
              <input type="date" value={repaymentDate} onChange={(e) => setRepaymentDate(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Mode</label>
              <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm">
                <option value="BankTransfer">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Transaction Reference</label>
            <input type="text" value={transactionReference} onChange={(e) => setTransactionReference(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">Remarks</label>
            <textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Cancel</button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {earlySettlement ? "Settle Advance" : "Record Repayment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdvanceRepaymentModal;
