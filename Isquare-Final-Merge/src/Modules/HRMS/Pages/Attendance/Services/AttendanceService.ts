import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export type AttendanceStatusValue = 0 | 1 | 2 | 3 | 4;

export interface InTimeDetails {
  time: string | null;
  lateInfo: string | null;
}

export interface AttendanceRecord {
  attendanceId: number | null;
  employeeDbId: number;
  employeeId: string;
  employeeName: string;
  department: string;
  plant: string;
  inTime: InTimeDetails;
  outTime: string | null;
  totalHours: string | null;
  overtime: string;
  status: string;
  hasExistingRecord: boolean;
  hasApprovedLeave: boolean;
  approvedLeaveType: string | null;
  isHalfDayLeave: boolean;
  isHoliday: boolean;
  holidayDescription: string | null;
  isWeekOff: boolean;
  isCOffEligible: boolean;
  notes: string | null;
}

export interface CreateAttendancePayload {
  employeeId: number;
  date: string;
  inTime: string | null;
  outTime: string | null;
  inDeviceID: string | null;
  outDeviceID: string | null;
  status: AttendanceStatusValue;
  notes: string | null;
  allowOverwrite: boolean;
}

export interface BulkAttendancePayload {
  employeeId: number;
  fromDate: string;
  toDate: string;
  inTime: string | null;
  outTime: string | null;
  notes: string | null;
}

export interface EmployeeAttendanceEntryPayload {
  employeeId: number;
  startDate: string;
  endDate: string;
  inTime: string;
  outTime: string;
  notes: string | null;
}

export interface LocationPunchPayload {
  employeeID: number;
  punchType: "CheckIn" | "CheckOut";
  latitude: number;
  longitude: number;
  address: string | null;
  accuracy: number | null;
  punchDateTime: string;
  source: "Web" | "Mobile" | "GPS";
}

export interface AttendanceLocationLog {
  id: number;
  attendanceID: number;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  punchType: string;
  latitude: number;
  longitude: number;
  address: string | null;
  accuracy: number | null;
  punchDateTime: string;
  source: string | null;
  createdAt: string;
}

export interface BulkResponse {
  message: string;
  count: number;
}

export const toLocalIsoDateTime = (date: string, time: string): string => {
  const cleanTime = time.trim();
  const normalized = cleanTime.length === 5 ? `${cleanTime}:00` : cleanTime;
  return `${date}T${normalized}`;
};

export const getAttendanceByDate = async (
  date: string,
): Promise<AttendanceRecord[]> => {
  const response = await apiClient.get<AttendanceRecord[]>(
    API_ENDPOINTS.Attendance,
    { params: { date } },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getAttendanceByEmployeeAndDate = async (
  employeeId: number,
  date: string,
): Promise<AttendanceRecord | null> => {
  const response = await apiClient.get<AttendanceRecord>(
    API_ENDPOINTS.GetAttendanceByEmployee,
    { params: { employeeId, date } },
  );
  return response.data || null;
};

export const addManualAttendance = async (
  payload: CreateAttendancePayload,
): Promise<AttendanceRecord> => {
  const response = await apiClient.post<AttendanceRecord>(
    API_ENDPOINTS.AddManualAttendance,
    payload,
  );
  return response.data;
};

export const submitBulkAttendance = async (
  payload: BulkAttendancePayload,
): Promise<BulkResponse> => {
  const response = await apiClient.post<BulkResponse>(
    API_ENDPOINTS.BulkAttendance,
    payload,
  );
  return response.data;
};

export const submitEmployeeRangeAttendance = async (
  payload: EmployeeAttendanceEntryPayload,
): Promise<BulkResponse> => {
  const response = await apiClient.post<BulkResponse>(
    API_ENDPOINTS.EmployeeAttendanceEntry,
    payload,
  );
  return response.data;
};

export const submitLocationPunch = async (
  payload: LocationPunchPayload,
): Promise<AttendanceRecord> => {
  const response = await apiClient.post<AttendanceRecord>(
    API_ENDPOINTS.LocationPunch,
    payload,
  );
  return response.data;
};

export const getLocationLogsByEmployee = async (
  employeeId: number,
): Promise<AttendanceLocationLog[]> => {
  const response = await apiClient.get<AttendanceLocationLog[]>(
    `${API_ENDPOINTS.AttendanceLocationLogs}/employee/${employeeId}`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getLocationLogsByAttendance = async (
  attendanceId: number,
): Promise<AttendanceLocationLog[]> => {
  const response = await apiClient.get<AttendanceLocationLog[]>(
    `${API_ENDPOINTS.AttendanceLocationLogs}/attendance/${attendanceId}`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const exportAttendanceCsv = (
  records: AttendanceRecord[],
  date: string,
): void => {
  const headers = [
    "Employee Code",
    "Employee Name",
    "Department",
    "Plant",
    "In Time",
    "Late Info",
    "Out Time",
    "Total Hours",
    "Overtime",
    "Status",
    "Notes",
  ];
  const escape = (val: string): string => `"${val.replace(/"/g, '""')}"`;
  const rows = records.map((r) => [
    escape(r.employeeId),
    escape(r.employeeName),
    escape(r.department),
    escape(r.plant),
    escape(r.inTime.time || "-"),
    escape(r.inTime.lateInfo || ""),
    escape(r.outTime || "-"),
    escape(r.totalHours || "-"),
    escape(r.overtime || "00:00"),
    escape(r.status),
    escape(r.notes || ""),
  ]);
  const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Attendance_${date}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

// ==========================================
// LEAVE <-> ATTENDANCE INTEGRATION HELPERS
// ==========================================

export interface COffLedgerEntry {
  id: number;
  employeeID: number;
  employeeName: string;
  leaveTypeID: number;
  leaveTypeName: string;
  leaveRequestID: number | null;
  attendanceID: number | null;
  transactionType: string;
  days: number;
  description: string;
  transactionDate: string;
  expiryDate: string | null;
  createdBy: number | null;
}

export const isCompOffLeaveType = (leaveTypeName?: string | null): boolean => {
  if (!leaveTypeName) return false;
  const normalized = leaveTypeName.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (
    normalized.includes("compoff") ||
    normalized.includes("compensatory") ||
    normalized.includes("coff")
  );
};

export const getCOffLedgerFromDatabase = async (
  employeeId: number,
  leaveTypeId: number,
): Promise<COffLedgerEntry[]> => {
  const response = await apiClient.get<COffLedgerEntry[]>(
    `${API_ENDPOINTS.LeaveCreditLedger}/employee/${employeeId}/leave-type/${leaveTypeId}`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getAllCOffLedgersFromDatabase = async (): Promise<
  COffLedgerEntry[]
> => {
  const response = await apiClient.get<COffLedgerEntry[]>(
    `${API_ENDPOINTS.LeaveCreditLedger}/all`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

const parseDdMmYyyyOrIso = (dateStr: string): Date | null => {
  if (!dateStr) return null;
  const dmy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateStr.trim());
  if (dmy) {
    return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  }
  const iso = dateStr.split("T")[0];
  const parsed = new Date(`${iso}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const toIsoDate = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const allocateOnLeaveAttendanceForApprovedRequest = async (params: {
  employeeId: number;
  fromDate: string;
  toDate: string;
  leaveTypeName: string;
  isHalfDay?: boolean;
}): Promise<void> => {
  if (params.isHalfDay) return;
  const start = parseDdMmYyyyOrIso(params.fromDate);
  const end = parseDdMmYyyyOrIso(params.toDate);
  if (!start || !end || end < start) return;

  for (
    let d = new Date(start.getTime());
    d <= end;
    d.setDate(d.getDate() + 1)
  ) {
    const iso = toIsoDate(d);
    try {
      await addManualAttendance({
        employeeId: params.employeeId,
        date: iso,
        inTime: null,
        outTime: null,
        inDeviceID: "LEAVE",
        outDeviceID: null,
        status: 3, // OnLeave
        notes: `Auto-allocated On-Leave (${params.leaveTypeName})`,
        allowOverwrite: false,
      });
    } catch {
      // Non-blocking: existing attendance/conflict is handled by backend protection
    }
  }
};
