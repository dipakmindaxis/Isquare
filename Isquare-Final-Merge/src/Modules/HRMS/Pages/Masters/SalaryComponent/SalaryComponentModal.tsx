import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  COMPONENT_TYPE_OPTIONS,
  createSalaryComponent,
  updateSalaryComponent,
  type SalaryComponentItem,
  type SalaryComponentPayload,
} from "./Services/SalaryComponentService";

export type SalaryComponentModalMode = "add" | "edit" | "view";

interface SalaryComponentModalProps {
  isOpen: boolean;
  mode: SalaryComponentModalMode;
  onClose: () => void;
  onSuccess: () => void;
  component: SalaryComponentItem | null;
}

const SalaryComponentModal: React.FC<SalaryComponentModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  component,
}) => {
  const isView = mode === "view";
  const [componentName, setComponentName] = useState("");
  const [componentType, setComponentType] = useState<string>("Earning");
  const [isTaxable, setIsTaxable] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (component && (mode === "edit" || mode === "view")) {
      setComponentName(component.componentName);
      setComponentType(component.componentType);
      setIsTaxable(component.isTaxable);
    } else {
      setComponentName("");
      setComponentType("Earning");
      setIsTaxable(true);
    }
  }, [isOpen, mode, component]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    const trimmedName = componentName.trim();
    if (!trimmedName) {
      toast.error("Component name is required.");
      return;
    }

    const payload: SalaryComponentPayload = {
      componentName: trimmedName,
      componentType,
      isTaxable,
    };

    setIsSaving(true);
    try {
      if (mode === "edit" && component) {
        await updateSalaryComponent(component.id, payload);
        toast.success("Salary component updated successfully!");
      } else {
        await createSalaryComponent(payload);
        toast.success("Salary component created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Failed to update salary component."
          : "Failed to create salary component.";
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
      ? "Add Salary Component"
      : mode === "edit"
      ? "Edit Salary Component"
      : "Salary Component Details";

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
                Component Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={componentName}
                onChange={(e) => setComponentName(e.target.value)}
                disabled={isView}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="e.g., Basic Pay, HRA, Provident Fund"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Component Type <span className="text-red-500">*</span>
              </label>
              <select
                value={componentType}
                onChange={(e) => setComponentType(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
              >
                {COMPONENT_TYPE_OPTIONS.map((typeOption) => (
                  <option key={typeOption} value={typeOption}>
                    {typeOption}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isTaxable}
                onChange={(e) => setIsTaxable(e.target.checked)}
                disabled={isView}
                className="h-4 w-4 rounded accent-[#153E63]"
              />
              <span>Taxable Component</span>
            </label>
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

export default SalaryComponentModal;
