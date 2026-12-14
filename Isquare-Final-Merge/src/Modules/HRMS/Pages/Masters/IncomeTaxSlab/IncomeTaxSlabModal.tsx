import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createIncomeTaxSlab,
  updateIncomeTaxSlab,
  type IncomeTaxSlabItem,
} from "./Services/IncomeTaxSlabService";

export type IncomeTaxModalMode = "add" | "edit" | "view";

interface IncomeTaxSlabModalProps {
  isOpen: boolean;
  mode: IncomeTaxModalMode;
  onClose: () => void;
  onSuccess: () => void;
  slab: IncomeTaxSlabItem | null;
}

const IncomeTaxSlabModal: React.FC<IncomeTaxSlabModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  slab,
}) => {
  const isView = mode === "view";
  const [fromAmount, setFromAmount] = useState("0");
  const [toAmount, setToAmount] = useState("");
  const [rate, setRate] = useState("0");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (slab && (mode === "edit" || mode === "view")) {
      setFromAmount(String(slab.fromAmount));
      setToAmount(slab.toAmount !== null ? String(slab.toAmount) : "");
      setRate(String(slab.rate));
    } else {
      setFromAmount("0");
      setToAmount("");
      setRate("0");
    }
  }, [isOpen, mode, slab]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    const fromVal = Number(fromAmount);
    const toVal = toAmount.trim() === "" ? null : Number(toAmount);
    const rateVal = Number(rate);

    if (Number.isNaN(fromVal) || fromVal < 0) {
      toast.error("From Amount cannot be negative.");
      return;
    }
    if (toVal !== null && (Number.isNaN(toVal) || toVal <= fromVal)) {
      toast.error("To Amount must be greater than From Amount.");
      return;
    }
    if (Number.isNaN(rateVal) || rateVal < 0 || rateVal > 100) {
      toast.error("Tax rate must be between 0 and 100.");
      return;
    }

    setIsSaving(true);
    try {
      if (mode === "edit" && slab) {
        await updateIncomeTaxSlab(slab.id, {
          fromAmount: fromVal,
          toAmount: toVal,
          rate: rateVal,
          rowVersion: slab.rowVersion || null,
        });
        toast.success("Income tax slab updated successfully!");
      } else {
        await createIncomeTaxSlab({
          fromAmount: fromVal,
          toAmount: toVal,
          rate: rateVal,
        });
        toast.success("Income tax slab created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Failed to update income tax slab."
          : "Failed to create income tax slab.";
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message || err.response?.data?.title || fallback
        : fallback;
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const title =
    mode === "add"
      ? "Add Income Tax Slab"
      : mode === "edit"
      ? "Edit Income Tax Slab"
      : "Income Tax Slab Details";

  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-[#172B4D]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                From Amount <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={fromAmount}
                onChange={(e) => setFromAmount(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                To Amount (blank = and above)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={toAmount}
                onChange={(e) => setToAmount(e.target.value)}
                disabled={isView}
                placeholder="No upper limit"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Tax Rate (%) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-500 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-600 transition cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white hover:bg-[#103454] transition cursor-pointer disabled:opacity-50"
              >
                {isSaving && <Loader2 className="animate-spin" size={16} />}
                {isSaving
                  ? "Saving..."
                  : mode === "edit"
                  ? "Save Changes"
                  : "Create"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default IncomeTaxSlabModal;
