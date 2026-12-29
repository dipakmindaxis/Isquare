import React, { useEffect, useState } from "react";
import axios from "axios";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  submitEmployeeRangeAttendance,
  toLocalIsoDateTime,
} from "./Services/AttendanceService";
import type { EmployeeSelectItem } from "../../Services/MasterDataService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";

interface EmployeeRangeAttendanceModalProps {
  isOpen: boolean;
  employees: EmployeeSelectItem[];
  defaultDate: string;
  onClose: () => void;
  onSuccess: () => void;
}

const EmployeeRangeAttendanceModal: React.FC<
  EmployeeRangeAttendanceModalProps
> = ({ isOpen, employees, defaultDate, onClose, onSuccess }) => {
  const [employeeId, setEmployeeId] = useState<number>(0);
  const [startDate, setStartDate] = useState<string>(defaultDate);
  const [endDate, setEndDate] = useState<string>(defaultDate);
  const [inTime, setInTime] = useState<string>("09:30");
  const [outTime, setOutTime] = useState<string>("18:00");
  const [notes, setNotes] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setEmployeeId(0);
    setStartDate(defaultDate);
    setEndDate(defaultDate);
    setInTime("09:30");
    setOutTime("18:00");
    setNotes("");
  }, [isOpen, defaultDate]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (employeeId <= 0) {
      toast.error("Please select an employee.");
      return;
    }
    if (!startDate || !endDate || endDate < startDate) {
      toast.error("Please select a valid date range.");
      return;
    }
    if (!inTime || !outTime) {
      toast.error("Both In Time and Out Time are required.");
      return;
    }
    if (outTime <= inTime) {
      toast.error("Out Time must be later than In Time.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await submitEmployeeRangeAttendance({
        employeeId,
        startDate,
        endDate,
        inTime: toLocalIsoDateTime(startDate, inTime),
        outTime: toLocalIsoDateTime(startDate, outTime),
        notes: notes.trim() ? notes.trim() : null,
      });
      toast.success(res.message || "Employee range attendance saved.");
      onSuccess();
      onClose();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to save attendance entry."
        : "Failed to save attendance entry.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#00234a]">
            Employee Range Entry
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
              Employee <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={employeeId > 0 ? employeeId : null}
              isSearchable={true}
              isClearable={false}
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Start Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                End Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                In Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                value={inTime}
                onChange={(e) => setInTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Out Time <span className="text-rose-500">*</span>
              </label>
              <input
                type="time"
                value={outTime}
                onChange={(e) => setOutTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional remarks..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] px-5 py-2 text-sm font-bold text-white hover:bg-[#FF7900] disabled:opacity-60 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSaving ? "Saving..." : "Save Range Entry"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EmployeeRangeAttendanceModal;
