import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface CalendarEventItem {
  id: number;
  eventTitle: string;
  eventType: string;
  startDateTime: string;
  endDateTime: string;
  isAllDay: boolean;
  locationOrLink: string | null;
  description: string | null;
  eventColor: string;
  audienceType: string;
  departmentIds: number[];
  employeeIds: number[];
  createdByEmployeeId: number;
  createdAt: string;
  isBirthday: boolean;
  employeeId: number | null;
}

export interface CalendarEventRequest {
  eventTitle: string;
  eventType: string;
  startDateTime: string;
  endDateTime: string;
  isAllDay: boolean;
  locationOrLink: string | null;
  description: string | null;
  eventColor: string;
  audienceType: "All" | "Departments" | "Employees";
  departmentIds: number[];
  employeeIds: number[];
}

export interface CalendarOption {
  id: number;
  name: string;
}

const buildDateParams = (
  startDate?: string,
  endDate?: string,
): Record<string, string> | undefined => {
  const params: Record<string, string> = {};
  if (startDate) params.startDate = startDate;
  if (endDate) params.endDate = endDate;
  return Object.keys(params).length > 0 ? params : undefined;
};

export const getCalendarEvents = async (
  startDate?: string,
  endDate?: string,
): Promise<CalendarEventItem[]> => {
  const response = await apiClient.get<CalendarEventItem[]>(
    API_ENDPOINTS.Calendar,
    { params: buildDateParams(startDate, endDate) },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getCalendarBirthdays = async (
  startDate?: string,
  endDate?: string,
): Promise<CalendarEventItem[]> => {
  const response = await apiClient.get<CalendarEventItem[]>(
    `${API_ENDPOINTS.Calendar}/birthdays`,
    { params: buildDateParams(startDate, endDate) },
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const createCalendarEvent = async (
  payload: CalendarEventRequest,
): Promise<CalendarEventItem> => {
  const response = await apiClient.post<CalendarEventItem>(
    API_ENDPOINTS.Calendar,
    payload,
  );
  return response.data;
};

export const updateCalendarEvent = async (
  id: number,
  payload: CalendarEventRequest,
): Promise<CalendarEventItem> => {
  const response = await apiClient.put<CalendarEventItem>(
    `${API_ENDPOINTS.Calendar}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteCalendarEvent = async (
  id: number,
): Promise<{ message: string }> => {
  const response = await apiClient.delete<{ message: string }>(
    `${API_ENDPOINTS.Calendar}/${id}`,
  );
  return response.data;
};

export const getCalendarDepartments = async (): Promise<CalendarOption[]> => {
  const response = await apiClient.get<CalendarOption[]>(
    `${API_ENDPOINTS.Calendar}/departments`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getCalendarEmployees = async (): Promise<CalendarOption[]> => {
  const response = await apiClient.get<CalendarOption[]>(
    `${API_ENDPOINTS.Calendar}/employees`,
  );
  return Array.isArray(response.data) ? response.data : [];
};
