
import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createExitChecklist,
  updateExitChecklist,
  type ExitChecklistMaster,
} from "./Services/ExitChecklistMasterService";
export type ChecklistModalMode = "add" | "edit";

interface AddEditChecklistPageProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  mode: "add" | "edit";
  selectedItem: ExitChecklistMaster | null;
}

const AddEditChecklistPage: React.FC<AddEditChecklistPageProps> = ({
  isOpen,
  mode,
  selectedItem,
  onClose,
  onSuccess,
}) => {
  const isEdit = mode === "edit";

  const [checklistName, setChecklistName] = useState<string>("");
  const [description, setDescription] = useState<string>("");
  const [isMandatory, setIsMandatory] = useState<boolean>(false);
  const [isActive, setIsActive] = useState<boolean>(true);

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;

    setErrors({});

    if (isEdit && selectedItem) {
      setChecklistName(selectedItem.checklistName || "");
      setDescription(selectedItem.description || "");
      setIsMandatory(selectedItem.isMandatory);
      setIsActive(selectedItem.isActive);
    } else {
      setChecklistName("");
      setDescription("");
      setIsMandatory(false);
      setIsActive(true);
    }
  }, [isOpen, isEdit, selectedItem]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};

    if (!checklistName.trim()) {
      nextErrors.checklistName = "Checklist name is required.";
    } else if (checklistName.trim().length > 200) {
      nextErrors.checklistName =
        "Checklist name cannot exceed 200 characters.";
    }

    setErrors(nextErrors);

    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setIsSaving(true);

    try {
      const payload = {
        checklistName: checklistName.trim(),
        description: description.trim() || null,
        isMandatory,
        isActive,
      };

      if (isEdit && selectedItem) {
        await updateExitChecklist(selectedItem.id, payload);
        toast.success("Exit checklist updated successfully.");
      } else {
        await createExitChecklist(payload);
        toast.success("Exit checklist created successfully.");
      }

      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{
        message?: string;
        title?: string;
      }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Operation failed."
        : "Operation failed.";

      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const title = isEdit
    ? "Edit Exit Checklist"
    : "Add Exit Checklist";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {title}
          </h3>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">

          {/* Checklist Name */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Checklist Name <span className="text-rose-500">*</span>
            </label>

            <input
              type="text"
              value={checklistName}
              maxLength={200}
              onChange={(e) => setChecklistName(e.target.value)}
              placeholder="Enter checklist name"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
            />

            {errors.checklistName && (
              <p className="mt-1 text-xs text-rose-600">
                {errors.checklistName}
              </p>
            )}
          </div>

          {/* Description */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Description
            </label>

            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter checklist description..."
              className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
            />
          </div>

          {/* Mandatory and Active */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            {/* Is Mandatory */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Mandatory
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Required checklist item
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-[#153E63]"
                />
              </label>
            </div>

            {/* Is Active */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-700">
                    Active
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Enable this checklist
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 cursor-pointer accent-[#153E63]"
                />
              </label>
            </div>

          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">

            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}

              <span>
                {isSaving
                  ? "Saving..."
                  : isEdit
                    ? "Update Checklist"
                    : "Save Checklist"}
              </span>
            </button>

          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEditChecklistPage;
