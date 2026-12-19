import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import apiClient from "../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../API/apiConfig";
import {
  applyLeaveRequest,
  getMyLeaveBalances,
  type LeaveBalanceItem,
  type LeaveRequestItem,
} from "./Services/LeaveRequestService";
import type {
  EmployeeSelectItem,
  LeaveTypeItem,
} from "../../Services/MasterDataService";

export type LeaveRequestModalMode = "apply" | "view";

interface AssignedLeaveAllocationResponse {
  assignLeaveTypeID: number;
  employeeID: number;
  employeeName: string;
  leaveTypeName: string;
  allocatedDays: number;
  financialYear: number;
  isDeleted: boolean;
}

interface LeaveRequestModalProps {
  isOpen: boolean;
  mode: LeaveRequestModalMode;
  selectedItem: LeaveRequestItem | null;
  currentEmployeeId: number;
  canSelectEmployee: boolean;
  employees: EmployeeSelectItem[];
  leaveTypes: LeaveTypeItem[];
  balances: LeaveBalanceItem[];
  onClose: () => void;
  onSuccess: (appliedEmployeeId?: number) => void;
}

const getTodayIso = (): string => new Date().toISOString().split("T")[0];

const getFinancialYearFromIso = (isoDate: string): number => {
  const parts = isoDate.split("-");
  if (parts.length === 3) {
    const yr = Number(parts[0]);
    const mo = Number(parts[1]);
    if (!Number.isNaN(yr) && !Number.isNaN(mo)) {
      return mo >= 4 ? yr : yr - 1;
    }
  }
  const now = new Date();
  return now.getMonth() + 1 >= 4 ? now.getFullYear() : now.getFullYear() - 1;
};

const computeDaySpan = (from: string, to: string, isHalf: boolean): number => {
  if (isHalf) return 0.5;
  if (!from || !to) return 0;
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return 0;
  }
  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  return diffDays;
};

const LeaveRequestModal: React.FC<LeaveRequestModalProps> = ({
  isOpen,
  mode,
  selectedItem,
  currentEmployeeId,
  canSelectEmployee,
  employees,
  leaveTypes,
  balances,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";

  const [employeeID, setEmployeeID] = useState<number>(currentEmployeeId);
  const [leaveTypeID, setLeaveTypeID] = useState<number>(0);
  const [fromDate, setFromDate] = useState<string>(getTodayIso());
  const [toDate, setToDate] = useState<string>(getTodayIso());
  const [appliedDate, setAppliedDate] = useState<string>(getTodayIso());
  const [isHalfDay, setIsHalfDay] = useState<boolean>(false);
  const [halfDayPeriod, setHalfDayPeriod] = useState<string>("First Half");
  const [reason, setReason] = useState<string>("");
  const [empBalances, setEmpBalances] = useState<LeaveBalanceItem[]>(balances);
  const [isLoadingBalances, setIsLoadingBalances] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!isOpen) return;
    if (isView && selectedItem) {
      setEmployeeID(selectedItem.employeeId);
      setFromDate(selectedItem.fromDate ? selectedItem.fromDate.split("T")[0] : "");
      setToDate(selectedItem.toDate ? selectedItem.toDate.split("T")[0] : "");
      setAppliedDate(selectedItem.appliedDate ? selectedItem.appliedDate.split("T")[0] : "");
      setIsHalfDay(selectedItem.isHalfDay);
      setHalfDayPeriod(selectedItem.halfDayPeriod || "First Half");
      setReason(selectedItem.reason || "");
      setErrors({});
    } else {
      setEmployeeID(currentEmployeeId || (employees[0]?.id ?? 0));
      setLeaveTypeID(leaveTypes[0]?.id ?? 0);
      const today = getTodayIso();
      setFromDate(today);
      setToDate(today);
      setAppliedDate(today);
      setIsHalfDay(false);
      setHalfDayPeriod("First Half");
      setReason("");
      setErrors({});
    }
  }, [isOpen, isView, selectedItem, currentEmployeeId, employees, leaveTypes]);

  const selectedFy = useMemo(() => getFinancialYearFromIso(fromDate), [fromDate]);

  useEffect(() => {
    if (!isOpen || isView) return;
    if (employeeID <= 0) {
      setEmpBalances([]);
      return;
    }

    let cancelled = false;
    setIsLoadingBalances(true);

    if (!canSelectEmployee || employeeID === currentEmployeeId) {
      getMyLeaveBalances(selectedFy)
        .then((rows) => {
          if (!cancelled) setEmpBalances(rows);
        })
        .catch(() => {
          if (!cancelled) setEmpBalances(balances);
        })
        .finally(() => {
          if (!cancelled) setIsLoadingBalances(false);
        });
      return () => {
        cancelled = true;
      };
    }

    apiClient
      .get<AssignedLeaveAllocationResponse[]>(API_ENDPOINTS.LeaveAllocations, {
        params: { financialYear: selectedFy },
      })
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res.data) ? res.data : [];
        const mapped: LeaveBalanceItem[] = rows
          .filter((r) => r.employeeID === employeeID && !r.isDeleted)
          .map((r) => ({
            leaveTypeName: r.leaveTypeName,
            allocatedDays: r.allocatedDays,
            availedDays: 0,
            balanceDays: r.allocatedDays,
          }));
        setEmpBalances(mapped);
      })
      .catch(() => {
        if (!cancelled) setEmpBalances([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingBalances(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isView, canSelectEmployee, employeeID, currentEmployeeId, selectedFy, balances]);

  const allocatedLeaveTypes = useMemo(() => {
    const allocatedNames = new Set(
      empBalances.map((b) => b.leaveTypeName.trim().toLowerCase()),
    );
    return leaveTypes.filter((lt) =>
      allocatedNames.has(lt.leaveTypeName.trim().toLowerCase()),
    );
  }, [leaveTypes, empBalances]);

  useEffect(() => {
    if (!isOpen || isView || isLoadingBalances || leaveTypes.length === 0) return;
    if (!leaveTypes.some((lt) => lt.id === leaveTypeID)) {
      if (allocatedLeaveTypes.length > 0) {
        setLeaveTypeID(allocatedLeaveTypes[0].id);
      } else {
        setLeaveTypeID(leaveTypes[0].id);
      }
    }
  }, [isOpen, isView, isLoadingBalances, leaveTypes, allocatedLeaveTypes, leaveTypeID]);

  const calculatedDays = useMemo(
    () => computeDaySpan(fromDate, isHalfDay ? fromDate : toDate, isHalfDay),
    [fromDate, toDate, isHalfDay],
  );

  const selectedLeaveType = useMemo(
    () => leaveTypes.find((lt) => lt.id === leaveTypeID) || null,
    [leaveTypes, leaveTypeID],
  );

  const matchedBalance = useMemo(() => {
    if (!selectedLeaveType) return null;
    const target = selectedLeaveType.leaveTypeName.trim().toLowerCase();
    return (
      empBalances.find((b) => b.leaveTypeName.trim().toLowerCase() === target) ||
      null
    );
  }, [empBalances, selectedLeaveType]);

  if (!isOpen) return null;

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!employeeID || employeeID <= 0) {
      nextErrors.employeeID = "Employee is required.";
    }
    if (!leaveTypeID || leaveTypeID <= 0) {
      nextErrors.leaveTypeID = "Leave type is required.";
    }
    if (!fromDate) {
      nextErrors.fromDate = "From date is required.";
    }
    if (!isHalfDay && !toDate) {
      nextErrors.toDate = "To date is required.";
    }
    if (!appliedDate) {
      nextErrors.appliedDate = "Applied date is required.";
    }
    if (fromDate && toDate && !isHalfDay && toDate < fromDate) {
      nextErrors.toDate = "To date cannot be earlier than From date.";
    }
    if (calculatedDays <= 0) {
      nextErrors.days = "Leave duration must be greater than 0.";
    }
    if (!reason.trim()) {
      nextErrors.reason = "Reason is required.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    setIsSaving(true);
    try {
      const effectiveTo = isHalfDay ? fromDate : toDate;
      const res = await applyLeaveRequest({
        employeeID,
        leaveTypeID,
        fromDate,
        toDate: effectiveTo,
        appliedDate: appliedDate || getTodayIso(),
        reason: reason.trim(),
        days: calculatedDays,
        isHalfDay,
        halfDayPeriod: isHalfDay ? halfDayPeriod : null,
        isDeleted: false,
      });
      toast.success(res.message || "Leave request submitted successfully.");
      onSuccess(employeeID);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to submit leave request."
        : "Failed to submit leave request.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">
            {isView ? "Leave Request Details" : "Apply Leave Request"}
          </h3>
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Employee
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.employeeName}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Leave Type
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.leaveTypeName}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  From Date
                </span>
                <p className="mt-0.5 text-slate-700">{selectedItem.fromDate}</p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  To Date
                </span>
                <p className="mt-0.5 text-slate-700">{selectedItem.toDate}</p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Days
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.days}{" "}
                  {selectedItem.isHalfDay && selectedItem.halfDayPeriod
                    ? `(${selectedItem.halfDayPeriod})`
                    : ""}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Half Day
                </span>
                <p className="mt-0.5 text-slate-700">
                  {selectedItem.isHalfDay
                    ? `Yes${selectedItem.halfDayPeriod ? ` (${selectedItem.halfDayPeriod})` : ""}`
                    : "No"}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Applied Date
                </span>
                <p className="mt-0.5 text-slate-700">
                  {selectedItem.appliedDate
                    ? selectedItem.appliedDate.split("T")[0]
                    : "-"}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Status
                </span>
                <p className="mt-0.5 font-semibold text-slate-800">
                  {selectedItem.status}
                </p>
              </div>
              <div>
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Approved / Reviewed By
                </span>
                <p className="mt-0.5 text-slate-700">
                  {selectedItem.approvedBy || "-"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="block text-xs font-semibold uppercase text-slate-400">
                  Reason
                </span>
                <p className="mt-0.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-700">
                  {selectedItem.reason || "-"}
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Employee
                  </label>
                  <select
                    value={employeeID}
                    disabled={!canSelectEmployee}
                    onChange={(e) => setEmployeeID(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] disabled:cursor-not-allowed disabled:bg-slate-50"
                  >
                    <option value={0}>Select Employee</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName}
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
                    Leave Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={leaveTypeID}
                    disabled={isLoadingBalances}
                    onChange={(e) => setLeaveTypeID(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] disabled:cursor-not-allowed disabled:bg-slate-50"
                  >
                    <option value={0}>Select Leave Type</option>
                    {leaveTypes.map((lt) => (
                      <option key={lt.id} value={lt.id}>
                        {lt.leaveTypeName}
                      </option>
                    ))}
                  </select>
                  {isLoadingBalances ? (
                    <p className="mt-1 text-xs text-slate-500">
                      Checking leave allocation for FY {selectedFy}-{selectedFy + 1}...
                    </p>
                  ) : matchedBalance ? (
                    <p className="mt-1 text-xs font-medium text-[#153E63]">
                      Available Balance: {matchedBalance.balanceDays} /{" "}
                      {matchedBalance.allocatedDays} days
                    </p>
                  ) : (
                    selectedLeaveType && (
                      <p className="mt-1 text-xs text-slate-500">
                        No fixed allocation for {selectedLeaveType.leaveTypeName} in FY {selectedFy}-{selectedFy + 1}; request will be submitted for approval.
                      </p>
                    )
                  )}
                  {errors.leaveTypeID && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.leaveTypeID}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    From Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFromDate(val);
                      if (isHalfDay || !toDate || toDate < val) {
                        setToDate(val);
                      }
                    }}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                  {errors.fromDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.fromDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    To Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={isHalfDay ? fromDate : toDate}
                    min={fromDate}
                    disabled={isHalfDay}
                    onChange={(e) => setToDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] disabled:bg-slate-100"
                  />
                  {errors.toDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.toDate}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Applied Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={appliedDate}
                    onChange={(e) => setAppliedDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  />
                  {errors.appliedDate && (
                    <p className="mt-1 text-xs text-rose-600">
                      {errors.appliedDate}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isHalfDay}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsHalfDay(checked);
                      if (checked && fromDate) {
                        setToDate(fromDate);
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-[#153E63] focus:ring-[#153E63]"
                  />
                  <span>Half Day Leave</span>
                </label>

                {isHalfDay && (
                  <select
                    value={halfDayPeriod}
                    onChange={(e) => setHalfDayPeriod(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 outline-none focus:border-[#153E63]"
                  >
                    <option value="First Half">First Half</option>
                    <option value="Second Half">Second Half</option>
                  </select>
                )}

                <span className="text-sm font-semibold text-[#153E63]">
                  Total Days: {calculatedDays}
                </span>
              </div>
              {errors.days && (
                <p className="text-xs text-rose-600">{errors.days}</p>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Reason <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter reason for leave..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                />
                {errors.reason && (
                  <p className="mt-1 text-xs text-rose-600">{errors.reason}</p>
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
                disabled={isSaving || isLoadingBalances}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isSaving ? "Submitting..." : "Submit Request"}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default LeaveRequestModal;
