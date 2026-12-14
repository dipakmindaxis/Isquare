import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { type StateItem } from "../../../Services/MasterDataService";
import {
  GENDER_OPTIONS,
  createProfessionalTaxSlab,
  updateProfessionalTaxSlab,
  type ProfessionalTaxSlabItem,
  type ProfessionalTaxSlabPayload,
} from "./Services/ProfessionalTaxSlabService";

export type ProfessionalTaxModalMode = "add" | "edit" | "view";

interface ProfessionalTaxSlabModalProps {
  isOpen: boolean;
  mode: ProfessionalTaxModalMode;
  onClose: () => void;
  onSuccess: () => void;
  slab: ProfessionalTaxSlabItem | null;
  states: StateItem[];
}

const ProfessionalTaxSlabModal: React.FC<ProfessionalTaxSlabModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  slab,
  states,
}) => {
  const isView = mode === "view";
  const [stateId, setStateId] = useState<number>(0);
  const [gender, setGender] = useState<string>("All");
  const [minGrossSalary, setMinGrossSalary] = useState<string>("0");
  const [maxGrossSalary, setMaxGrossSalary] = useState<string>("");
  const [monthlyTaxAmount, setMonthlyTaxAmount] = useState<string>("0");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (slab && (mode === "edit" || mode === "view")) {
      setStateId(slab.stateId);
      setGender(slab.gender);
      setMinGrossSalary(String(slab.minGrossSalary));
      setMaxGrossSalary(
        slab.maxGrossSalary !== null ? String(slab.maxGrossSalary) : "",
      );
      setMonthlyTaxAmount(String(slab.monthlyTaxAmount));
    } else {
      setStateId(states.length > 0 ? states[0].id : 0);
      setGender("All");
      setMinGrossSalary("0");
      setMaxGrossSalary("");
      setMonthlyTaxAmount("0");
    }
  }, [isOpen, mode, slab, states]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    if (stateId <= 0) {
      toast.error("Please select a state.");
      return;
    }

    const minVal = Number(minGrossSalary);
    const maxVal = maxGrossSalary.trim() === "" ? null : Number(maxGrossSalary);
    const taxVal = Number(monthlyTaxAmount);

    if (Number.isNaN(minVal) || minVal < 0) {
      toast.error("Minimum gross salary cannot be negative.");
      return;
    }
    if (maxVal !== null && (Number.isNaN(maxVal) || maxVal < minVal)) {
      toast.error(
        "Maximum gross salary must be greater than or equal to minimum gross salary.",
      );
      return;
    }
    if (Number.isNaN(taxVal) || taxVal < 0) {
      toast.error("Monthly tax amount cannot be negative.");
      return;
    }

    const payload: ProfessionalTaxSlabPayload = {
      stateId,
      gender,
      minGrossSalary: minVal,
      maxGrossSalary: maxVal,
      monthlyTaxAmount: taxVal,
    };

    setIsSaving(true);
    try {
      if (mode === "edit" && slab) {
        await updateProfessionalTaxSlab(slab.id, payload);
        toast.success("Professional tax slab updated successfully!");
      } else {
        await createProfessionalTaxSlab(payload);
        toast.success("Professional tax slab created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Failed to update professional tax slab."
          : "Failed to create professional tax slab.";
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
      ? "Add Professional Tax Slab"
      : mode === "edit"
      ? "Edit Professional Tax Slab"
      : "Professional Tax Slab Details";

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
          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                State <span className="text-red-500">*</span>
              </label>
              <select
                value={stateId}
                onChange={(e) => setStateId(Number(e.target.value))}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                required
              >
                <option value={0}>Select State</option>
                {states.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.stateName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                required
              >
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Min Gross Salary <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={minGrossSalary}
                onChange={(e) => setMinGrossSalary(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Max Gross Salary (blank = above)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={maxGrossSalary}
                onChange={(e) => setMaxGrossSalary(e.target.value)}
                disabled={isView}
                placeholder="No upper limit"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Monthly Tax Amount <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={monthlyTaxAmount}
                onChange={(e) => setMonthlyTaxAmount(e.target.value)}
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

export default ProfessionalTaxSlabModal;
