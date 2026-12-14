import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2, Sliders } from "lucide-react";
import { toast } from "sonner";
import {
  createSalarySetting,
  updateSalarySetting,
  type SalarySettingItem,
} from "./Services/SalarySettingService";
import { type SalaryComponentOption } from "../../../Services/MasterDataService";

export type SalarySettingModalMode = "add" | "edit" | "view";

interface SalarySettingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  item: SalarySettingItem | null;
  mode: SalarySettingModalMode;
  components: SalaryComponentOption[];
}

const CALCULATION_BASES = ["Basic", "Gross", "CTC"];

const toDateInputValue = (value: string | null): string => {
  if (!value) return "";
  return value.split("T")[0];
};

const SalarySettingModal: React.FC<SalarySettingModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  item,
  mode,
  components,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [componentId, setComponentId] = useState<string>("");
  const [percentage, setPercentage] = useState<string>("");
  const [calculationBase, setCalculationBase] = useState<string>("Basic");
  const [effectiveFrom, setEffectiveFrom] = useState<string>("");
  const [effectiveTo, setEffectiveTo] = useState<string>("");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (item) {
      setComponentId(String(item.componentId));
      setPercentage(String(item.percentage));
      setCalculationBase(item.calculationBase || "Basic");
      setEffectiveFrom(toDateInputValue(item.effectiveFrom));
      setEffectiveTo(toDateInputValue(item.effectiveTo));
      setIsActive(item.isActive);
    } else {
      setComponentId("");
      setPercentage("");
      setCalculationBase("Basic");
      setEffectiveFrom(new Date().toISOString().split("T")[0]);
      setEffectiveTo("");
      setIsActive(true);
    }
  }, [isOpen, item]);

  if (!isOpen) return null;

  const baseOptions = CALCULATION_BASES.includes(calculationBase)
    ? CALCULATION_BASES
    : [...CALCULATION_BASES, calculationBase];

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!componentId) {
      nextErrors.componentId = "Salary component is required.";
    }
    const pct = Number(percentage);
    if (!percentage.trim() || Number.isNaN(pct)) {
      nextErrors.percentage = "Percentage is required.";
    } else if (pct < 0.01 || pct > 100) {
      nextErrors.percentage = "Percentage must be between 0.01 and 100.";
    }
    if (!calculationBase.trim()) {
      nextErrors.calculationBase = "Calculation base is required.";
    } else if (calculationBase.trim().length > 50) {
      nextErrors.calculationBase =
        "Calculation base must not exceed 50 characters.";
    }
    if (!effectiveFrom) {
      nextErrors.effectiveFrom = "Effective from date is required.";
    }
    if (effectiveTo && effectiveFrom && effectiveTo < effectiveFrom) {
      nextErrors.effectiveTo =
        "Effective to date cannot be earlier than effective from date.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        componentId: Number(componentId),
        percentage: Number(percentage),
        calculationBase: calculationBase.trim(),
        effectiveFrom: `${effectiveFrom}T00:00:00`,
        effectiveTo: effectiveTo ? `${effectiveTo}T00:00:00` : null,
        isActive,
      };

      if (isEdit && item) {
        await updateSalarySetting(item.id, payload);
        toast.success("Salary setting updated successfully.");
      } else {
        await createSalarySetting(payload);
        toast.success("Salary setting created successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save salary setting."
        : "Failed to save salary setting.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalTitle = isView
    ? "View Salary Setting"
    : isEdit
      ? "Edit Salary Setting"
      : "Add Salary Setting";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Sliders className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">{modalTitle}</h3>
              <p className="text-xs text-slate-500">
                Configure salary component percentage and effective period
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Salary Component <span className="text-red-500">*</span>
            </label>
            <select
              value={componentId}
              onChange={(e) => setComponentId(e.target.value)}
              disabled={isView}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
            >
              <option value="">Select Salary Component</option>
              {components.map((comp) => (
                <option key={comp.id} value={String(comp.id)}>
                  {comp.componentName} ({comp.componentType})
                </option>
              ))}
            </select>
            {errors.componentId && (
              <p className="mt-1 text-xs font-medium text-red-500">
                {errors.componentId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Percentage (%) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max="100"
                value={percentage}
                onChange={(e) => setPercentage(e.target.value)}
                disabled={isView}
                placeholder="e.g., 40"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.percentage && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.percentage}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Calculation Base <span className="text-red-500">*</span>
              </label>
              <select
                value={calculationBase}
                onChange={(e) => setCalculationBase(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              >
                {baseOptions.map((base) => (
                  <option key={base} value={base}>
                    {base}
                  </option>
                ))}
              </select>
              {errors.calculationBase && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.calculationBase}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Effective From <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.effectiveFrom && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.effectiveFrom}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Effective To
              </label>
              <input
                type="date"
                value={effectiveTo}
                onChange={(e) => setEffectiveTo(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.effectiveTo && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.effectiveTo}
                </p>
              )}
            </div>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              disabled={isView}
              className="h-4 w-4 rounded border-slate-300 text-[#153E63] focus:ring-[#153E63]"
            />
            <span className="text-sm font-medium text-slate-700">Active</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#10304d] disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isEdit ? "Update Setting" : "Save Setting"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default SalarySettingModal;
