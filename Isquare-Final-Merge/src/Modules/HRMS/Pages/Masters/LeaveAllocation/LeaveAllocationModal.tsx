import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2, CalendarCheck } from "lucide-react";
import { toast } from "sonner";
import {
  allocateLeaveToSingleEmployee,
  allocateLeaveToAllEmployees,
  updateLeaveAllocation,
  type LeaveAllocationItem,
} from "./Services/LeaveAllocationService";
import {
  type EmployeeSelectItem,
  type LeaveTypeItem,
} from "../../../Services/MasterDataService";

export type LeaveAllocationModalMode = "add" | "edit" | "view";

interface LeaveAllocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  item: LeaveAllocationItem | null;
  mode: LeaveAllocationModalMode;
  employees: EmployeeSelectItem[];
  leaveTypes: LeaveTypeItem[];
  defaultFinancialYear: number;
}

const LeaveAllocationModal: React.FC<LeaveAllocationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  item,
  mode,
  employees,
  leaveTypes,
  defaultFinancialYear,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [allocateToAll, setAllocateToAll] = useState(false);
  const [employeeId, setEmployeeId] = useState<string>("");
  const [leaveTypeId, setLeaveTypeId] = useState<string>("");
  const [allocatedDays, setAllocatedDays] = useState<string>("");
  const [financialYear, setFinancialYear] = useState<number>(defaultFinancialYear);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (item) {
      setAllocateToAll(false);
      setEmployeeId(String(item.employeeID));
      const matchedType = leaveTypes.find(
        (lt) =>
          lt.leaveTypeName.toLowerCase() === item.leaveTypeName.toLowerCase(),
      );
      setLeaveTypeId(matchedType ? String(matchedType.id) : "");
      setAllocatedDays(String(item.allocatedDays));
      setFinancialYear(item.financialYear);
    } else {
      setAllocateToAll(false);
      setEmployeeId("");
      setLeaveTypeId("");
      setAllocatedDays("");
      setFinancialYear(defaultFinancialYear);
    }
  }, [isOpen, item, leaveTypes, defaultFinancialYear]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!allocateToAll && !employeeId) {
      nextErrors.employeeId = "Employee is required.";
    }
    if (!leaveTypeId) {
      nextErrors.leaveTypeId = "Leave type is required.";
    }
    const days = Number(allocatedDays);
    if (!allocatedDays.trim() || Number.isNaN(days)) {
      nextErrors.allocatedDays = "Allocated days are required.";
    } else if (days < 0.5 || days > 365) {
      nextErrors.allocatedDays = "Allocated days must be between 0.5 and 365.";
    }
    if (!financialYear || financialYear < 2000 || financialYear > 2100) {
      nextErrors.financialYear = "Valid financial year is required.";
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
        leaveTypeID: Number(leaveTypeId),
        allocatedDays: Number(allocatedDays),
        financialYear,
        employeeID: allocateToAll ? null : Number(employeeId),
      };

      if (isEdit && item) {
        const res = await updateLeaveAllocation(item.assignLeaveTypeID, payload);
        toast.success(res.message || "Leave allocation updated successfully.");
      } else if (allocateToAll) {
        const res = await allocateLeaveToAllEmployees(payload);
        toast.success(
          res.message || "Leave allocated to all employees successfully.",
        );
      } else {
        const res = await allocateLeaveToSingleEmployee(payload);
        toast.success(res.message || "Leave allocated successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save leave allocation."
        : "Failed to save leave allocation.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalTitle = isView
    ? "View Leave Allocation"
    : isEdit
      ? "Edit Leave Allocation"
      : "Allocate Leave";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">{modalTitle}</h3>
              <p className="text-xs text-slate-500">
                Assign annual leave balances to employees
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
          {!isEdit && !isView && (
            <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 w-full">
              <input
                type="checkbox"
                checked={allocateToAll}
                onChange={(e) => {
                  setAllocateToAll(e.target.checked);
                  if (e.target.checked) {
                    setEmployeeId("");
                  }
                }}
                className="h-4 w-4 rounded border-slate-300 text-[#153E63] focus:ring-[#153E63]"
              />
              <span className="text-sm font-semibold text-slate-700">
                Allocate to All Active Employees
              </span>
            </label>
          )}

          {!allocateToAll && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Employee <span className="text-red-500">*</span>
              </label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={isView || isEdit}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              >
                <option value="">Select Employee</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={String(emp.id)}>
                    {emp.fullName}
                    {emp.employeeCode ? ` (${emp.employeeCode})` : ""}
                  </option>
                ))}
              </select>
              {errors.employeeId && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.employeeId}
                </p>
              )}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Leave Type <span className="text-red-500">*</span>
            </label>
            <select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              disabled={isView}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
            >
              <option value="">Select Leave Type</option>
              {leaveTypes.map((lt) => (
                <option key={lt.id} value={String(lt.id)}>
                  {lt.leaveTypeName}
                </option>
              ))}
            </select>
            {errors.leaveTypeId && (
              <p className="mt-1 text-xs font-medium text-red-500">
                {errors.leaveTypeId}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Allocated Days <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="365"
                value={allocatedDays}
                onChange={(e) => setAllocatedDays(e.target.value)}
                disabled={isView}
                placeholder="e.g., 12"
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.allocatedDays && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.allocatedDays}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Financial Year <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min={2000}
                max={2100}
                value={financialYear}
                onChange={(e) => setFinancialYear(Number(e.target.value))}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
              />
              {errors.financialYear && (
                <p className="mt-1 text-xs font-medium text-red-500">
                  {errors.financialYear}
                </p>
              )}
            </div>
          </div>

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
                {isEdit ? "Update Allocation" : "Save Allocation"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default LeaveAllocationModal;
