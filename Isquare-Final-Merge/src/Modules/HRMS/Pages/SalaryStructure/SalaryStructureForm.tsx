import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { ArrowLeft, History, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import {
  createSalaryStructure,
  getSalaryStructureByEmployee,
  reviseSalaryStructure,
  updateSalaryStructure,
  type SalaryStructureRevisionItem,
} from "./Services/SalaryStructureService";
import {
  getAllSalaryComponents,
  type SalaryComponentItem,
} from "../Masters/SalaryComponent/Services/SalaryComponentService";
import {
  getAllSalarySettings,
  type SalarySettingItem,
} from "../Masters/SalarySetting/Services/SalarySettingService";
import type { EmployeeSelectItem } from "../../Services/MasterDataService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";

export type SalaryStructureFormMode = "create" | "edit" | "view" | "revise";

interface BreakdownRow {
  salaryComponentID: number;
  componentName: string;
  componentType: string;
  calculationBase: string;
  percentage: number;
  isManual: boolean;
  amount: number;
}

interface SalaryStructureFormProps {
  mode: SalaryStructureFormMode;
  employeeId: number | null;
  employees: EmployeeSelectItem[];
  onBack: () => void;
  onSuccess: () => void;
}

const getTodayIso = (): string => {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const SalaryStructureForm: React.FC<SalaryStructureFormProps> = ({
  mode,
  employeeId: initialEmployeeId,
  employees,
  onBack,
  onSuccess,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";
  const isRevise = mode === "revise";

  const [employeeId, setEmployeeId] = useState<number>(initialEmployeeId || 0);
  const [effectiveDate, setEffectiveDate] = useState<string>(getTodayIso());
  const [isActive, setIsActive] = useState<boolean>(true);
  const [grossSalary, setGrossSalary] = useState<string>("0");

  const [components, setComponents] = useState<SalaryComponentItem[]>([]);
  const [settings, setSettings] = useState<SalarySettingItem[]>([]);
  const [manualAmounts, setManualAmounts] = useState<Record<number, string>>(
    {},
  );
  const [revisions, setRevisions] = useState<SalaryStructureRevisionItem[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const loadFormData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [compList, settingList] = await Promise.all([
        getAllSalaryComponents(),
        getAllSalarySettings(),
      ]);
      setComponents(compList);
      setSettings(settingList.filter((s) => s.isActive));

      if (initialEmployeeId && initialEmployeeId > 0) {
        const detail = await getSalaryStructureByEmployee(initialEmployeeId);
        if (detail) {
          setEmployeeId(detail.employeeID);
          setEffectiveDate(
            isRevise ? getTodayIso() : detail.effectiveDate.split("T")[0],
          );
          setIsActive(detail.status.toLowerCase() === "active");
          setGrossSalary(String(detail.grossSalary));
          setRevisions(detail.revisions || []);

          const map: Record<number, string> = {};
          detail.components.forEach((c) => {
            if (c.isManual) {
              map[c.salaryComponentID] = String(c.amount);
            }
          });
          setManualAmounts(map);
        }
      }
    } catch {
      toast.error("Failed to load salary configuration.");
    } finally {
      setIsLoading(false);
    }
  }, [initialEmployeeId, isRevise]);

  useEffect(() => {
    loadFormData();
  }, [loadFormData]);

  const grossNum = useMemo(() => {
    const n = Number(grossSalary);
    return Number.isNaN(n) || n < 0 ? 0 : n;
  }, [grossSalary]);

  const breakdownRows = useMemo((): BreakdownRow[] => {
    const activeEarnings = components.filter(
      (c) => c.componentType.toLowerCase() !== "deduction",
    );

    // First pass: calculate Gross Salary-based percentages (e.g., Basic)
    const computedMap = new Map<number, number>();
    activeEarnings.forEach((comp) => {
      const rule = settings.find((s) => s.componentId === comp.id);
      if (rule && rule.calculationBase.toLowerCase().includes("gross")) {
        computedMap.set(
          comp.id,
          Number(((grossNum * rule.percentage) / 100).toFixed(2)),
        );
      }
    });

    const basicComp = activeEarnings.find((c) =>
      c.componentName.toLowerCase().includes("basic"),
    );
    const basicAmt = basicComp ? computedMap.get(basicComp.id) || 0 : 0;

    return activeEarnings.map((comp) => {
      const rule = settings.find((s) => s.componentId === comp.id);
      if (rule) {
        let amt = 0;
        if (rule.calculationBase.toLowerCase().includes("gross")) {
          amt = Number(((grossNum * rule.percentage) / 100).toFixed(2));
        } else if (rule.calculationBase.toLowerCase().includes("basic")) {
          amt = Number(((basicAmt * rule.percentage) / 100).toFixed(2));
        } else {
          amt = Number(((grossNum * rule.percentage) / 100).toFixed(2));
        }
        return {
          salaryComponentID: comp.id,
          componentName: comp.componentName,
          componentType: comp.componentType,
          calculationBase: rule.calculationBase,
          percentage: rule.percentage,
          isManual: false,
          amount: amt,
        };
      }

      const rawManual = Number(manualAmounts[comp.id] || "0");
      return {
        salaryComponentID: comp.id,
        componentName: comp.componentName,
        componentType: comp.componentType,
        calculationBase: "Manual",
        percentage: 0,
        isManual: true,
        amount: Number.isNaN(rawManual) || rawManual < 0 ? 0 : rawManual,
      };
    });
  }, [components, settings, grossNum, manualAmounts]);

  const manualExtraTotal = useMemo(
    () =>
      breakdownRows
        .filter((r) => r.isManual)
        .reduce((acc, r) => acc + r.amount, 0),
    [breakdownRows],
  );

  const totalSalary = useMemo(
    () => Number((grossNum + manualExtraTotal).toFixed(2)),
    [grossNum, manualExtraTotal],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) return;

    if (employeeId <= 0) {
      toast.error("Please select an employee.");
      return;
    }
    if (!effectiveDate) {
      toast.error("Effective Date is required.");
      return;
    }
    if (grossNum <= 0) {
      toast.error("Monthly Gross Salary must be greater than 0.");
      return;
    }
    if (breakdownRows.length === 0) {
      toast.error("Please configure Salary Components first.");
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        employeeID: employeeId,
        effectiveDate,
        grossSalary: grossNum,
        status: isActive ? "Active" : "Inactive",
        components: breakdownRows.map((r) => ({
          salaryComponentID: r.salaryComponentID,
          amount: r.amount,
        })),
      };

      if (isRevise) {
        await reviseSalaryStructure(employeeId, payload);
        toast.success("Salary revision saved successfully.");
      } else if (isEdit) {
        await updateSalaryStructure(employeeId, payload);
        toast.success("Salary structure updated successfully.");
      } else {
        await createSalaryStructure(payload);
        toast.success("Salary structure created successfully.");
      }
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to save salary structure."
        : "Failed to save salary structure.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center rounded-[24px] border border-white/70 bg-white/80 p-8 shadow-sm backdrop-blur-xl">
        <Loader2 className="mr-2 h-6 w-6 animate-spin text-blue-600" />
        <span className="text-sm text-slate-600">Loading salary form...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/80 px-3.5 py-2 text-sm font-semibold text-[#00234a] shadow-xs hover:bg-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to List</span>
          </button>
          <h2 className="text-2xl font-bold text-[#00234a]">
            {mode === "create"
              ? "Create New Salary Structure"
              : mode === "edit"
                ? "Edit Salary Structure"
                : mode === "revise"
                  ? "Revise Salary Structure"
                  : "Salary Structure Details"}
          </h2>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-[24px] border border-white/70 bg-white/85 p-6 shadow-sm backdrop-blur-xl"
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
          <div className="md:col-span-1">
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
              Employee <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={employeeId > 0 ? employeeId : null}
              isSearchable={true}
              isClearable={false}
              isDisabled={isView || isEdit || isRevise}
              portal={true}
              minHeight="40px"
              placeholder="Select employee..."
              options={employees.map(
                (emp): SearchableOption => ({
                  value: emp.id,
                  label: `${emp.fullName} (${emp.employeeCode})`,
                }),
              )}
              onChange={(val: string | number | null) =>
                setEmployeeId(val !== null ? Number(val) : 0)
              }
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
              Effective Date <span className="text-rose-500">*</span>
            </label>
            <input
              type="date"
              disabled={isView}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
              Monthly Gross Salary (₹) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              disabled={isView}
              value={grossSalary}
              onChange={(e) => setGrossSalary(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-[#00234a] outline-none focus:border-blue-500 disabled:bg-slate-50"
            />
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={isView}
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded accent-blue-600"
              />
              <span>Active</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  isActive
                    ? "bg-emerald-100 text-emerald-700"
                    : "bg-rose-100 text-rose-700"
                }`}
              >
                {isActive ? "Active" : "Inactive"}
              </span>
            </label>
          </div>
        </div>

        {/* Earnings Breakdown */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#00234a]">
              Earnings Breakdown (Monthly)
            </h3>
            <div className="flex items-center gap-4 text-sm font-bold">
              <span className="text-slate-600">
                Gross:{" "}
                <span className="text-[#00234a]">₹{grossNum.toFixed(2)}</span>
              </span>
              <span className="text-blue-700">
                Total Salary: ₹{totalSalary.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase">
                    Component
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase">
                    Calculation Base
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase">
                    Percentage
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-bold uppercase">
                    Expected Amount (₹)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {breakdownRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      No earning components configured.
                    </td>
                  </tr>
                ) : (
                  breakdownRows.map((row) => (
                    <tr key={row.salaryComponentID}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#00234a]">
                          {row.componentName}
                        </div>
                        <span className="text-[11px] font-semibold uppercase text-emerald-700">
                          {row.componentType} &bull;{" "}
                          {row.isManual ? "MANUAL" : "AUTO"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {row.calculationBase}
                      </td>
                      <td className="px-4 py-3">
                        {row.isManual ? (
                          <span className="text-xs text-slate-400">Manual</span>
                        ) : (
                          <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                            {row.percentage}%
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {row.isManual && !isView ? (
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={manualAmounts[row.salaryComponentID] ?? "0"}
                            onChange={(e) =>
                              setManualAmounts((prev) => ({
                                ...prev,
                                [row.salaryComponentID]: e.target.value,
                              }))
                            }
                            className="w-36 rounded-lg border border-slate-200 px-2.5 py-1 text-right text-sm font-semibold outline-none focus:border-blue-500"
                          />
                        ) : (
                          <span className="font-bold text-[#00234a]">
                            ₹{row.amount.toFixed(2)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-50/90 font-bold text-[#00234a]">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-right text-xs uppercase">
                    Monthly Gross Salary
                  </td>
                  <td className="px-4 py-3 text-right">
                    ₹{grossNum.toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td
                    colSpan={3}
                    className="px-4 py-3 text-right text-xs uppercase text-blue-700"
                  >
                    Total Salary (Gross + Manual)
                  </td>
                  <td className="px-4 py-3 text-right text-blue-700">
                    ₹{totalSalary.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Revision History (View / Revise) */}
        {revisions.length > 0 && (
          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#00234a]">
              <History className="h-4 w-4 text-blue-600" />
              <span>Revision History ({revisions.length})</span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {revisions.map((rev, idx) => (
                <div
                  key={`${rev.effectiveDate}-${idx}`}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
                >
                  <div className="font-bold text-[#00234a]">
                    {rev.effectiveDate.split("T")[0]}
                  </div>
                  <div className="mt-1 text-slate-600">
                    Gross: ₹{rev.grossSalary.toFixed(2)} &bull; Total: ₹
                    {rev.totalSalary.toFixed(2)}
                  </div>
                  <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {rev.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            {isView ? "Close" : "Cancel"}
          </button>
          {!isView && (
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-sm hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>
                {isSaving
                  ? "Saving..."
                  : isRevise
                    ? "Save Revision"
                    : isEdit
                      ? "Update Salary Structure"
                      : "Create Salary Structure"}
              </span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
};

export default SalaryStructureForm;
