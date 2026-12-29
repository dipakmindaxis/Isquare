import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import { CalendarOff, Loader2, Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  createWeekOff,
  updateWeekOff,
  type EmployeeOption,
  type SaveWeekOffPayload,
  type WeekOffAssignmentType,
  type WeekOffItem,
  type WorkLocationOption,
} from "./Services/WeekOffService";

export type WeekOffModalMode = "add" | "edit" | "view";

interface WeekOffModalProps {
  isOpen: boolean;
  mode: WeekOffModalMode;
  selectedItem: WeekOffItem | null;
  workLocations: WorkLocationOption[];
  employees: EmployeeOption[];
  onClose: () => void;
  onSuccess: () => void;
}

const WEEK_DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const ASSIGNMENT_TYPES: WeekOffAssignmentType[] = [
  "All Employees",
  "Specific Plant",
  "Specific Employees",
];

const WeekOffModal: React.FC<WeekOffModalProps> = ({
  isOpen,
  mode,
  selectedItem,
  workLocations,
  employees,
  onClose,
  onSuccess,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [weekOffName, setWeekOffName] = useState<string>("");
  const [assignmentType, setAssignmentType] =
    useState<WeekOffAssignmentType>("All Employees");
  const [workLocationId, setWorkLocationId] = useState<number>(0);
  const [selectedEmployeeIds, setSelectedEmployeeIds] = useState<number[]>([]);
  const [selectedDays, setSelectedDays] = useState<string[]>(["Sunday"]);
  const [isActive, setIsActive] = useState<boolean>(true);
  const [employeeSearch, setEmployeeSearch] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setEmployeeSearch("");
    if (selectedItem && (mode === "edit" || mode === "view")) {
      setWeekOffName(selectedItem.weekOffName || "");
      const parsedType: WeekOffAssignmentType =
        selectedItem.assignmentType === "Specific Plant" ||
        selectedItem.assignmentType === "Specific Employees"
          ? selectedItem.assignmentType
          : "All Employees";
      setAssignmentType(parsedType);
      setWorkLocationId(selectedItem.workLocationId ?? 0);
      setSelectedEmployeeIds(selectedItem.employeeIds || []);
      setSelectedDays(
        selectedItem.weekDays && selectedItem.weekDays.length > 0
          ? selectedItem.weekDays
          : ["Sunday"],
      );
      setIsActive(selectedItem.isActive);
    } else {
      setWeekOffName("");
      setAssignmentType("All Employees");
      setWorkLocationId(0);
      setSelectedEmployeeIds([]);
      setSelectedDays(["Sunday"]);
      setIsActive(true);
    }
  }, [isOpen, mode, selectedItem]);

  const filteredEmployees = useMemo(() => {
    const q = employeeSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q),
    );
  }, [employees, employeeSearch]);

  if (!isOpen) return null;

  const toggleDay = (day: string) => {
    if (isView) return;
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const toggleEmployee = (empId: number) => {
    if (isView) return;
    setSelectedEmployeeIds((prev) =>
      prev.includes(empId)
        ? prev.filter((id) => id !== empId)
        : [...prev, empId],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    const trimmedName = weekOffName.trim();
    if (!trimmedName) {
      toast.error("Week Off Name is required.");
      return;
    }
    if (selectedDays.length === 0) {
      toast.error("Select at least one week day.");
      return;
    }
    if (assignmentType === "Specific Plant" && !workLocationId) {
      toast.error("Please select a Plant (Work Location).");
      return;
    }
    if (
      assignmentType === "Specific Employees" &&
      selectedEmployeeIds.length === 0
    ) {
      toast.error("Please select at least one employee.");
      return;
    }

    const payload: SaveWeekOffPayload = {
      weekOffName: trimmedName,
      assignmentType,
      workLocationId: assignmentType === "Specific Plant" ? workLocationId : null,
      employeeIds:
        assignmentType === "Specific Employees" ? selectedEmployeeIds : [],
      weekDays: selectedDays,
      isActive,
    };

    setIsSaving(true);
    try {
      if (isEdit && selectedItem) {
        await updateWeekOff(selectedItem.id, payload);
        toast.success("Week off configuration updated successfully.");
      } else {
        await createWeekOff(payload);
        toast.success("Week off configuration created successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(
        err,
      )
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save week off configuration."
        : "Failed to save week off configuration.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const title = isView
    ? "Week Off Details"
    : isEdit
      ? "Edit Week Off Configuration"
      : "Add Week Off Configuration";

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between bg-[#FF7900] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <CalendarOff className="h-5 w-5 text-white" />
            <h3 className="text-lg font-bold text-white">{title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/85 transition hover:bg-white/15 hover:text-white cursor-pointer"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {/* Name & Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Week Off Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={isView}
                  maxLength={150}
                  value={weekOffName}
                  onChange={(e) => setWeekOffName(e.target.value)}
                  placeholder="e.g., Standard Sunday Off"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#FF7900] disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Status
                </label>
                <label className="flex h-[38px] items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3 text-sm font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isView}
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 accent-[#FF7900]"
                  />
                  <span>{isActive ? "Active" : "Inactive"}</span>
                </label>
              </div>
            </div>

            {/* Week Days Selection */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Select Week Off Days <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {WEEK_DAYS.map((day) => {
                  const active = selectedDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={isView}
                      onClick={() => toggleDay(day)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        active
                          ? "border-[#FF7900] bg-[#FF7900] text-white shadow-xs"
                          : "border-slate-200 bg-white text-slate-700 hover:border-[#FF7900] hover:text-[#00234a]"
                      } ${isView ? "cursor-default" : "cursor-pointer"}`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Assignment Type */}
            <div>
              <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Assignment Type <span className="text-rose-500">*</span>
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {ASSIGNMENT_TYPES.map((type) => {
                  const selected = assignmentType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      disabled={isView}
                      onClick={() => setAssignmentType(type)}
                      className={`rounded-xl border px-3 py-2.5 text-center text-xs font-bold transition ${
                        selected
                          ? "border-[#00234a] bg-[#00234a] text-white"
                          : "border-slate-200 bg-slate-50/60 text-slate-700 hover:border-[#00234a]"
                      } ${isView ? "cursor-default" : "cursor-pointer"}`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Specific Plant */}
            {assignmentType === "Specific Plant" && (
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Plant (Work Location) <span className="text-rose-500">*</span>
                </label>
                <select
                  disabled={isView}
                  value={workLocationId}
                  onChange={(e) => setWorkLocationId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none focus:border-[#FF7900] disabled:bg-slate-50"
                >
                  <option value={0}>Select Plant</option>
                  {workLocations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.locationName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Specific Employees */}
            {assignmentType === "Specific Employees" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Assigned Employees ({selectedEmployeeIds.length}){" "}
                    {!isView && <span className="text-rose-500">*</span>}
                  </label>
                  {!isView && (
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={employeeSearch}
                        onChange={(e) => setEmployeeSearch(e.target.value)}
                        placeholder="Search employee..."
                        className="w-full rounded-lg border border-slate-200 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-[#FF7900]"
                      />
                    </div>
                  )}
                </div>

                {isView ? (
                  <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-3">
                    {selectedItem && selectedItem.employees.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {selectedItem.employees.map((emp) => (
                          <span
                            key={emp.employeeId}
                            className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#00234a]"
                          >
                            {emp.employeeCode ? `${emp.employeeCode} — ` : ""}
                            {emp.employeeName}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No employees assigned.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="max-h-52 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
                    {filteredEmployees.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        No employees found.
                      </p>
                    ) : (
                      filteredEmployees.map((emp) => {
                        const checked = selectedEmployeeIds.includes(emp.id);
                        return (
                          <label
                            key={emp.id}
                            className={`flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2 text-xs transition hover:bg-orange-50/40 ${
                              checked ? "bg-orange-50/60" : ""
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleEmployee(emp.id)}
                                className="h-4 w-4 rounded border-slate-300 accent-[#FF7900]"
                              />
                              <span className="font-semibold text-slate-800">
                                {emp.fullName}
                              </span>
                            </div>
                            {emp.employeeCode && (
                              <span className="font-mono text-[11px] font-semibold text-slate-500">
                                {emp.employeeCode}
                              </span>
                            )}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50/60 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#001b38] disabled:opacity-60 cursor-pointer"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{isEdit ? "Update Week Off" : "Save Week Off"}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
};

export default WeekOffModal;
