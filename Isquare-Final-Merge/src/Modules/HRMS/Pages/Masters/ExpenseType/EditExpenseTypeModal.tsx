import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  updateExpenseType,
  type ExpenseTypeItem,
} from "./Services/ExpenseTypeService";

interface EditExpenseTypeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  expenseType: ExpenseTypeItem;
}

const EditExpenseTypeModal: React.FC<EditExpenseTypeModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  expenseType,
}) => {
  const [name, setName] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setName(expenseType.expenseTypeName);
    }
  }, [isOpen, expenseType]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 150) {
      toast.error("Expense Type Name must be between 2 and 150 characters.");
      return;
    }

    setIsSaving(true);
    try {
      await updateExpenseType(expenseType.id, { expenseTypeName: trimmed });
      toast.success("Expense type updated successfully!");
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to update expense type."
        : "Failed to update expense type.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-[#172B4D]">Edit Expense Type</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="p-6">
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              Expense Type Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
              placeholder="e.g., Travel Expense"
              maxLength={150}
              required
            />
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-500 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-600 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white hover:bg-[#103454] transition cursor-pointer disabled:opacity-50"
            >
              {isSaving && <Loader2 className="animate-spin" size={16} />}
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditExpenseTypeModal;
