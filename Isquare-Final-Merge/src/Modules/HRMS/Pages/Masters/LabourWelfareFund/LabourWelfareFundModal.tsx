import React, { useEffect, useState } from "react";
import axios from "axios";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  createLabourWelfareFund,
  updateLabourWelfareFund,
  type LabourWelfareFundItem,
} from "./Services/LabourWelfareFundService";
import {
  getStates,
  type StateItem,
} from "../../../Services/MasterDataService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../../Components/Common/SearchableSelect";

export type LwfModalMode = "add" | "edit" | "view";

interface LabourWelfareFundModalProps {
  isOpen: boolean;
  mode: LwfModalMode;
  item: LabourWelfareFundItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

const FREQUENCY_OPTIONS: SearchableOption[] = [
  { value: "Monthly", label: "Monthly" },
  { value: "Half-Yearly", label: "Half-Yearly" },
  { value: "Yearly", label: "Yearly" },
];

const LabourWelfareFundModal: React.FC<LabourWelfareFundModalProps> = ({
  isOpen,
  mode,
  item,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";
  const [states, setStates] = useState<StateItem[]>([]);
  const [stateId, setStateId] = useState<number | null>(null);
  const [employeeContribution, setEmployeeContribution] = useState<string>("0");
  const [employerContribution, setEmployerContribution] = useState<string>("0");
  const [deductionFrequency, setDeductionFrequency] =
    useState<string>("Half-Yearly");
  const [deductionMonth, setDeductionMonth] = useState<string>("June, December");
  const [isActive, setIsActive] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    getStates()
      .then(setStates)
      .catch(() => setStates([]));

    if (item && (mode === "edit" || mode === "view")) {
      setStateId(item.stateId);
      setEmployeeContribution(String(item.employeeContribution));
      setEmployerContribution(String(item.employerContribution));
      setDeductionFrequency(item.deductionFrequency || "Half-Yearly");
      setDeductionMonth(item.deductionMonth || "");
      setIsActive(item.isActive);
    } else {
      setStateId(null);
      setEmployeeContribution("25");
      setEmployerContribution("75");
      setDeductionFrequency("Half-Yearly");
      setDeductionMonth("June, December");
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

    const empAmt = Number(employeeContribution);
    const emprAmt = Number(employerContribution);
    if (Number.isNaN(empAmt) || empAmt < 0 || Number.isNaN(emprAmt) || emprAmt < 0) {
      toast.error("Contributions must be valid non-negative numbers.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        stateId,
        employeeContribution: empAmt,
        employerContribution: emprAmt,
        deductionFrequency,
        deductionMonth: deductionMonth.trim() ? deductionMonth.trim() : null,
        isActive,
      };
      if (mode === "edit" && item) {
        await updateLabourWelfareFund(item.id, payload);
        toast.success("LWF rule updated successfully.");
      } else {
        await createLabourWelfareFund(payload);
        toast.success("LWF rule created successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to save LWF rule."
        : "Failed to save LWF rule.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {mode === "add"
              ? "Add Labour Welfare Fund (LWF)"
              : mode === "edit"
                ? "Edit Labour Welfare Fund (LWF)"
                : "LWF Rule Details"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
              State (Optional - All States if blank)
            </label>
            <SearchableSelect
              value={stateId}
              isSearchable={true}
              isClearable={true}
              isDisabled={isView}
              portal={true}
              minHeight="38px"
              placeholder="All States"
              options={states.map(
                (s): SearchableOption => ({
                  value: s.id,
                  label: s.stateName,
                }),
              )}
              onChange={(val: string | number | null) =>
                setStateId(val !== null ? Number(val) : null)
              }
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Employee Contribution (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={isView}
                value={employeeContribution}
                onChange={(e) => setEmployeeContribution(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Employer Contribution (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                disabled={isView}
                value={employerContribution}
                onChange={(e) => setEmployerContribution(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Deduction Frequency
              </label>
              <SearchableSelect
                value={deductionFrequency}
                isSearchable={true}
                isClearable={false}
                isDisabled={isView}
                portal={true}
                minHeight="38px"
                options={FREQUENCY_OPTIONS}
                onChange={(val: string | number | null) =>
                  setDeductionFrequency(
                    val !== null ? String(val) : "Half-Yearly",
                  )
                }
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Deduction Month(s)
              </label>
              <input
                type="text"
                disabled={isView}
                value={deductionMonth}
                onChange={(e) => setDeductionMonth(e.target.value)}
                placeholder="e.g., June, December"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white disabled:bg-slate-50"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              disabled={isView}
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#153E63]"
            />
            <span>Active</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isSaving ? "Saving..." : "Save LWF"}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default LabourWelfareFundModal;
