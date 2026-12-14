import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createLoanType,
  updateLoanType,
  type LoanMasterItem,
} from "./Services/LoanMasterService";

export type LoanModalMode = "add" | "edit" | "view";

interface LoanMasterModalProps {
  isOpen: boolean;
  mode: LoanModalMode;
  onClose: () => void;
  onSuccess: () => void;
  loan: LoanMasterItem | null;
}

const LoanMasterModal: React.FC<LoanMasterModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  loan,
}) => {
  const isView = mode === "view";
  const [loanTypeName, setLoanTypeName] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (loan && (mode === "edit" || mode === "view")) {
      setLoanTypeName(loan.loanTypeName);
      setDescription(loan.description);
    } else {
      setLoanTypeName("");
      setDescription("");
    }
  }, [isOpen, mode, loan]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    const trimmedName = loanTypeName.trim();
    const trimmedDesc = description.trim();

    if (trimmedName.length < 2 || trimmedName.length > 150) {
      toast.error("Loan Type Name must be between 2 and 150 characters.");
      return;
    }
    if (trimmedDesc.length < 2 || trimmedDesc.length > 500) {
      toast.error("Description must be between 2 and 500 characters.");
      return;
    }

    setIsSaving(true);
    try {
      if (mode === "edit" && loan) {
        await updateLoanType(loan.id, {
          loanTypeName: trimmedName,
          description: trimmedDesc,
          isDeleted: loan.isDeleted,
        });
        toast.success("Loan type updated successfully!");
      } else {
        await createLoanType({
          loanTypeName: trimmedName,
          description: trimmedDesc,
        });
        toast.success("Loan type created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Failed to update loan type."
          : "Failed to create loan type.";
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
      ? "Add Loan Type"
      : mode === "edit"
      ? "Edit Loan Type"
      : "Loan Type Details";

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
                Loan Type Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={loanTypeName}
                onChange={(e) => setLoanTypeName(e.target.value)}
                disabled={isView}
                maxLength={150}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="e.g., Personal Loan, Emergency Loan"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isView}
                maxLength={500}
                rows={3}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="Enter loan type details and purpose..."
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

export default LoanMasterModal;
