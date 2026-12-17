import React, { useEffect, useState } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  assignEmployeeAsset,
  returnEmployeeAsset,
  closeLostEmployeeAsset,
  type AvailableAssetOption,
  type EligibleEmployeeOption,
  type EmployeeAssetItem,
} from "./Services/EmployeeAssetService";

export type EmployeeAssetModalMode = "assign" | "view" | "return" | "lost";

interface EmployeeAssetModalProps {
  isOpen: boolean;
  mode: EmployeeAssetModalMode;
  selectedItem: EmployeeAssetItem | null;
  employees: EligibleEmployeeOption[];
  availableAssets: AvailableAssetOption[];
  onClose: () => void;
  onSuccess: () => void;
}

const toInputDate = (val: string | null | undefined): string => {
  if (!val) return "";
  return val.includes("T") ? val.split("T")[0] : val;
};

const getTodayIso = (): string => new Date().toISOString().split("T")[0];

const EmployeeAssetModal: React.FC<EmployeeAssetModalProps> = ({
  isOpen,
  mode,
  selectedItem,
  employees,
  availableAssets,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";
  const isAssign = mode === "assign";
  const isReturn = mode === "return";
  const isLost = mode === "lost";

  const [employeeID, setEmployeeID] = useState<number>(0);
  const [assetID, setAssetID] = useState<number>(0);
  const [allocationDate, setAllocationDate] = useState<string>(getTodayIso());
  const [expectedReturnDate, setExpectedReturnDate] = useState<string>("");
  const [remarks, setRemarks] = useState<string>("");

  const [actualReturnDate, setActualReturnDate] = useState<string>(
    getTodayIso(),
  );
  const [returnCondition, setReturnCondition] = useState<string>("Available");
  const [returnRemarks, setReturnRemarks] = useState<string>("");

  const [closureDate, setClosureDate] = useState<string>(getTodayIso());
  const [lossReason, setLossReason] = useState<string>("");

  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (isAssign) {
      setEmployeeID(0);
      setAssetID(0);
      setAllocationDate(getTodayIso());
      setExpectedReturnDate("");
      setRemarks("");
    } else if (isReturn) {
      setActualReturnDate(getTodayIso());
      setReturnCondition("Available");
      setReturnRemarks("");
    } else if (isLost) {
      setClosureDate(getTodayIso());
      setLossReason("");
    }
  }, [isOpen, isAssign, isReturn, isLost]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (isAssign) {
      if (!employeeID || employeeID <= 0) {
        nextErrors.employeeID = "Employee is required.";
      }
      if (!assetID || assetID <= 0) {
        nextErrors.assetID = "Asset is required.";
      }
      if (!allocationDate) {
        nextErrors.allocationDate = "Allocation date is required.";
      }
    } else if (isReturn) {
      if (!actualReturnDate) {
        nextErrors.actualReturnDate = "Actual return date is required.";
      }
      if (!returnCondition.trim()) {
        nextErrors.returnCondition = "Return condition is required.";
      }
    } else if (isLost) {
      if (!closureDate) {
        nextErrors.closureDate = "Closure date is required.";
      }
      if (!lossReason.trim()) {
        nextErrors.lossReason = "Loss reason is required.";
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    setIsSaving(true);
    try {
      if (isAssign) {
        await assignEmployeeAsset({
          employeeID,
          assetID,
          allocationDate,
          expectedReturnDate: expectedReturnDate || null,
          remarks: remarks.trim() || null,
        });
        toast.success("Asset allocated successfully.");
      } else if (isReturn && selectedItem) {
        await returnEmployeeAsset(selectedItem.employeeAssetID, {
          actualReturnDate,
          returnCondition,
          returnRemarks: returnRemarks.trim() || null,
        });
        toast.success("Asset returned successfully.");
      } else if (isLost && selectedItem) {
        await closeLostEmployeeAsset(selectedItem.employeeAssetID, {
          closureDate,
          lossReason: lossReason.trim(),
        });
        toast.success("Asset allocation closed as Lost.");
      }
      onSuccess();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Operation failed."
        : "Operation failed.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const title = isView
    ? "Asset Allocation Details"
    : isAssign
      ? "Allocate Asset to Employee"
      : isReturn
        ? "Return Allocated Asset"
        : "Mark Asset as Lost";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {isView && selectedItem ? (
            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Employee
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.employeeName} ({selectedItem.employeeCode})
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Asset
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.assetName} ({selectedItem.assetCode})
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Category / Brand
                </span>
                <p className="mt-0.5 text-slate-700">
                  {[selectedItem.category, selectedItem.brand]
                    .filter(Boolean)
                    .join(" - ") || "-"}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Allocation Status
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.allocationStatus}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Allocation Date
                </span>
                <p className="mt-0.5 text-slate-700">
                  {toInputDate(selectedItem.allocationDate)}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Expected Return Date
                </span>
                <p className="mt-0.5 text-slate-700">
                  {toInputDate(selectedItem.expectedReturnDate) || "-"}
                </p>
              </div>
              {selectedItem.actualReturnDate && (
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    Actual Return Date
                  </span>
                  <p className="mt-0.5 text-slate-700">
                    {toInputDate(selectedItem.actualReturnDate)}
                  </p>
                </div>
              )}
              {selectedItem.returnCondition && (
                <div>
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    Return Condition
                  </span>
                  <p className="mt-0.5 text-slate-700">
                    {selectedItem.returnCondition}
                  </p>
                </div>
              )}
              {selectedItem.remarks && (
                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    Remarks
                  </span>
                  <p className="mt-0.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-700">
                    {selectedItem.remarks}
                  </p>
                </div>
              )}
              {selectedItem.lossReason && (
                <div className="sm:col-span-2">
                  <span className="block text-xs font-semibold uppercase text-slate-400">
                    Loss Reason
                  </span>
                  <p className="mt-0.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-700">
                    {selectedItem.lossReason}
                  </p>
                </div>
              )}
            </div>
          ) : isAssign ? (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Employee <span className="text-rose-500">*</span>
                </label>
                <select
                  value={employeeID}
                  onChange={(e) => setEmployeeID(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                >
                  <option value={0}>Select Employee</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.fullName} ({emp.employeeCode})
                    </option>
                  ))}
                </select>
                {errors.employeeID && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.employeeID}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Available Asset <span className="text-rose-500">*</span>
                </label>
                <select
                  value={assetID}
                  onChange={(e) => setAssetID(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                >
                  <option value={0}>Select Available Asset</option>
                  {availableAssets.map((a) => (
                    <option key={a.assetID} value={a.assetID}>
                      {a.assetName} ({a.assetCode}) - {a.category}
                    </option>
                  ))}
                </select>
                {errors.assetID && (
                  <p className="mt-1 text-xs text-rose-600">{errors.assetID}</p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Allocation Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={allocationDate}
                    onChange={(e) => setAllocationDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                  {errors.allocationDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.allocationDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Expected Return Date
                  </label>
                  <input
                    type="date"
                    value={expectedReturnDate}
                    min={allocationDate}
                    onChange={(e) => setExpectedReturnDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Remarks
                </label>
                <textarea
                  rows={2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional remarks..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
              </div>
            </>
          ) : isReturn ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                Returning <strong>{selectedItem?.assetName}</strong> from{" "}
                <strong>{selectedItem?.employeeName}</strong>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Actual Return Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={actualReturnDate}
                    onChange={(e) => setActualReturnDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                  {errors.actualReturnDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.actualReturnDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Return Condition <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={returnCondition}
                    onChange={(e) => setReturnCondition(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  >
                    <option value="Available">Available (Good)</option>
                    <option value="Under Repair">Under Repair (Damaged)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Return Remarks
                </label>
                <textarea
                  rows={2}
                  value={returnRemarks}
                  onChange={(e) => setReturnRemarks(e.target.value)}
                  placeholder="Condition notes..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                Mark <strong>{selectedItem?.assetName}</strong> assigned to{" "}
                <strong>{selectedItem?.employeeName}</strong> as Lost
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Closure Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={closureDate}
                  onChange={(e) => setClosureDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
                {errors.closureDate && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.closureDate}
                  </p>
                )}
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Loss Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                  placeholder="Describe reason for asset loss..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
                {errors.lossReason && (
                  <p className="mt-1 text-xs text-rose-600">
                    {errors.lossReason}
                  </p>
                )}
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>
                  {isSaving
                    ? "Saving..."
                    : isAssign
                      ? "Allocate Asset"
                      : isReturn
                        ? "Confirm Return"
                        : "Confirm Lost"}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeAssetModal;
