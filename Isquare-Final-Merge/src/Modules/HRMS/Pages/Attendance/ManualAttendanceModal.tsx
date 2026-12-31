import React, { useEffect, useState } from "react";
import axios from "axios";
import { AlertTriangle, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  addManualAttendance,
  getAttendanceByEmployeeAndDate,
  toLocalIsoDateTime,
  type AttendanceRecord,
  type AttendanceStatusValue,
} from "./Services/AttendanceService";
import type { EmployeeSelectItem } from "../../Services/MasterDataService";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";

interface ManualAttendanceModalProps {
  isOpen: boolean;
  employees: EmployeeSelectItem[];
  defaultDate: string;
  initialEmployeeId: number | null;
  onClose: () => void;
  onSuccess: () => void;
}

const STATUS_OPTIONS: SearchableOption[] = [
  { value: 0, label: "Present" },
  { value: 1, label: "Absent" },
  { value: 2, label: "Half Day" },
  { value: 3, label: "On Leave" },
  { value: 4, label: "Outdoor Duty" },
];

const parseStatusToValue = (label: string): AttendanceStatusValue => {
  const lower = label.toLowerCase();
  if (lower.includes("absent")) return 1;
  if (lower.includes("half day")) return 2;
  if (lower.includes("leave")) return 3;
  if (lower.includes("outdoor")) return 4;
  return 0;
};

const to24HourTime = (time12: string | null): string => {
  if (!time12) return "";
  const match = time12.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return "";
  let hours = Number(match[1]);
  const minutes = match[2];
  const period = match[3].toUpperCase();
  if (period === "PM" && hours !== 12) hours += 12;
  if (period === "AM" && hours === 12) hours = 0;
  return `${String(hours).padStart(2, "0")}:${minutes}`;
};

const ManualAttendanceModal: React.FC<ManualAttendanceModalProps> = ({
  isOpen,
  employees,
  defaultDate,
  initialEmployeeId,
  onClose,
  onSuccess,
}) => {
  const [employeeId, setEmployeeId] = useState<number>(0);
  const [date, setDate] = useState<string>(defaultDate);
  const [status, setStatus] = useState<AttendanceStatusValue>(0);
  const [inTime, setInTime] = useState<string>("");
  const [outTime, setOutTime] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [allowOverwrite, setAllowOverwrite] = useState<boolean>(false);

  const [contextRecord, setContextRecord] = useState<AttendanceRecord | null>(
    null,
  );
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setEmployeeId(initialEmployeeId !== null ? initialEmployeeId : 0);
    setDate(defaultDate);
    setStatus(0);
    setInTime("");
    setOutTime("");
    setNotes("");
    setAllowOverwrite(false);
    setContextRecord(null);
  }, [isOpen, initialEmployeeId, defaultDate]);

  useEffect(() => {
    if (!isOpen || employeeId <= 0 || !date) {
      setContextRecord(null);
      return;
    }

    let active = true;
    const loadContext = async () => {
      setIsChecking(true);
      try {
        const rec = await getAttendanceByEmployeeAndDate(employeeId, date);
        if (!active) return;
        setContextRecord(rec);
        if (rec && rec.hasExistingRecord) {
          setStatus(parseStatusToValue(rec.status));
          setInTime(to24HourTime(rec.inTime.time));
          setOutTime(to24HourTime(rec.outTime));
          setNotes(rec.notes || "");
        }
      } catch {
        if (active) setContextRecord(null);
      } finally {
        if (active) setIsChecking(false);
      }
    };

    loadContext();
    return () => {
      active = false;
    };
  }, [isOpen, employeeId, date]);

  if (!isOpen) return null;

  const needsOverwriteConfirm =
    contextRecord !== null &&
    (contextRecord.hasExistingRecord ||
      (contextRecord.hasApprovedLeave && contextRecord.isHalfDayLeave));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (employeeId <= 0) {
      toast.error("Please select an employee.");
      return;
    }
    if (!date) {
      toast.error("Please select a date.");
      return;
    }
    if (needsOverwriteConfirm && !allowOverwrite) {
      toast.error("Please confirm overwrite to update this record.");
      return;
    }
   if (
  inTime &&
  outTime &&
  outTime <= inTime &&
  !(inTime === "00:00" && outTime === "00:00")
) {
  toast.error("Out Time must be later than In Time.");
  return;
}

    setIsSaving(true);
    try {
      await addManualAttendance({
        employeeId,
        date,
        inTime: inTime ? toLocalIsoDateTime(date, inTime) : null,
        outTime: outTime ? toLocalIsoDateTime(date, outTime) : null,
        inDeviceID: "MANUAL",
        outDeviceID: outTime ? "MANUAL" : null,
        status,
        notes: notes.trim() ? notes.trim() : null,
        allowOverwrite,
      });
      toast.success("Manual attendance saved successfully.");
      onSuccess();
      onClose();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to save attendance."
        : "Failed to save attendance.";
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#00234a]">
            Manual Attendance Entry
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Status <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                value={status}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="38px"
                options={STATUS_OPTIONS}
                onChange={(val: string | number | null) =>
                  setStatus(
                    val !== null ? (Number(val) as AttendanceStatusValue) : 0,
                  )
                }
              />
            </div>
          </div>

          {isChecking && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Checking existing record, holiday &amp; leave status...
            </div>
          )}

          {contextRecord && (contextRecord.isHoliday || contextRecord.isWeekOff) && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {contextRecord.isHoliday
                  ? `Holiday: ${contextRecord.holidayDescription || "Company Holiday"}. `
                  : "Weekly Off day. "}
                Recording valid In &amp; Out time marks this employee as C-Off Eligible.
              </span>
            </div>
          )}

          {contextRecord && contextRecord.hasApprovedLeave && (
            <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs text-blue-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Approved {contextRecord.isHalfDayLeave ? "Half-Day " : ""}Leave (
                {contextRecord.approvedLeaveType || "Leave"}) exists on this date.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                In Time
              </label>
              <input
                type="time"
                value={inTime}
                onChange={(e) => setInTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase text-slate-600">
                Out Time
              </label>
              <input
                type="time"
                value={outTime}
                onChange={(e) => setOutTime(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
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
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#FF7900]"
            />
          </div>

          {needsOverwriteConfirm && (
            <label className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 cursor-pointer">
              <input
                type="checkbox"
                checked={allowOverwrite}
                onChange={(e) => setAllowOverwrite(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-600"
              />
              <span>
                Confirm overwrite of existing attendance / half-day leave entry
              </span>
            </label>
          )}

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
              <span>{isSaving ? "Saving..." : "Save Attendance"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ManualAttendanceModal;
