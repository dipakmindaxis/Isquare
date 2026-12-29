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
