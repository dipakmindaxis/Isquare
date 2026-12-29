import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createOnboardingChecklist,
  updateOnboardingChecklist,
  type OnboardingChecklistItem,
  type OnboardingChecklistPayload,
} from "./Services/OnboardingChecklistService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../../Components/Common/SearchableSelect";

const DEFAULT_CATEGORIES: string[] = [
  "Personal & Govt ID",
  "Employment & Education",
  "Banking & Payroll",
  "IT & Assets",
  "Policy & Compliance",
];

export type OnboardingModalMode = "add" | "edit" | "view";

interface OnboardingChecklistModalProps {
  isOpen: boolean;
  mode: OnboardingModalMode;
  onClose: () => void;
  onSuccess: () => void;
  item: OnboardingChecklistItem | null;
}

const OnboardingChecklistModal: React.FC<OnboardingChecklistModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  item,
}) => {
  const isView = mode === "view";
  const [checklistName, setChecklistName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [isMandatory, setIsMandatory] = useState(true);
  const [requiresDocument, setRequiresDocument] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (item && (mode === "edit" || mode === "view")) {
      setChecklistName(item.checklistName);
      setCategory(item.category);
      setDescription(item.description ?? "");
      setIsMandatory(item.isMandatory);
      setRequiresDocument(item.requiresDocument);
      setIsActive(item.isActive);
    } else {
      setChecklistName("");
      setCategory("");
      setDescription("");
      setIsMandatory(true);
      setRequiresDocument(false);
      setIsActive(true);
    }
  }, [isOpen, mode, item]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    const trimmedName = checklistName.trim();
    const trimmedCategory = category.trim();
    const trimmedDescription = description.trim();

    if (trimmedName.length < 2 || trimmedName.length > 150) {
      toast.error("Checklist Name must be between 2 and 150 characters.");
      return;
    }

    if (trimmedCategory.length < 2 || trimmedCategory.length > 150) {
      toast.error("Category / Section must be between 2 and 150 characters.");
      return;
    }

    if (trimmedDescription.length > 500) {
      toast.error("Description cannot exceed 500 characters.");
      return;
    }

    const payload: OnboardingChecklistPayload = {
      checklistName: trimmedName,
      category: trimmedCategory,
      description: trimmedDescription ? trimmedDescription : null,
      isMandatory,
      requiresDocument,
      isActive,
    };

    setIsSaving(true);
    try {
      if (mode === "edit" && item) {
        await updateOnboardingChecklist(item.id, payload);
        toast.success("Checklist item updated successfully!");
      } else {
        await createOnboardingChecklist(payload);
        toast.success("Checklist item created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Failed to update checklist item."
          : "Failed to create checklist item.";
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
      ? "Add Onboarding Checklist Item"
      : mode === "edit"
      ? "Edit Onboarding Checklist Item"
      : "Onboarding Checklist Item Details";

  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden border border-slate-200">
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
                Checklist Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={checklistName}
                onChange={(e) => setChecklistName(e.target.value)}
                disabled={isView}
                maxLength={150}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="e.g., PAN Card Verification"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Category / Section <span className="text-red-500">*</span>
              </label>
              <SearchableSelect
                value={category}
                isSearchable={true}
                isCreatable={true}
                isClearable={false}
                isDisabled={isView}
                portal={true}
                minHeight="42px"
                placeholder="Select or type category..."
                formatCreateLabel={(inputValue: string) =>
                  `Add "${inputValue}"`
                }
                options={
                  DEFAULT_CATEGORIES.includes(category) || !category
                    ? DEFAULT_CATEGORIES.map(
                        (cat): SearchableOption => ({ value: cat, label: cat }),
                      )
                    : [
                        ...DEFAULT_CATEGORIES.map(
                          (cat): SearchableOption => ({
                            value: cat,
                            label: cat,
                          }),
                        ),
                        { value: category, label: category },
                      ]
                }
                onChange={(val: string | number | null) =>
                  setCategory(val !== null ? String(val).trim() : "")
                }
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={isView}
                maxLength={500}
                rows={3}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="Optional instructions or notes..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                  disabled={isView}
                  className="h-4 w-4 rounded accent-[#153E63]"
                />
                <span>Mandatory</span>
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requiresDocument}
                  onChange={(e) => setRequiresDocument(e.target.checked)}
                  disabled={isView}
                  className="h-4 w-4 rounded accent-[#153E63]"
                />
                <span>Requires Doc</span>
              </label>

              <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  disabled={isView}
                  className="h-4 w-4 rounded accent-[#153E63]"
                />
                <span>Active</span>
              </label>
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

export default OnboardingChecklistModal;
