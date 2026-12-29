import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";

export type WeekOffAssignmentType =
  | "All Employees"
  | "Specific Plant"
  | "Specific Employees";

export interface WeekOffAssignedEmployee {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  plantName: string | null;
}

export interface WeekOffItem {
  id: number;
  weekOffName: string;
  assignmentType: WeekOffAssignmentType | string;
  workLocationId: number | null;
  plantName: string | null;
  employeeCount: number;
  weekDays: string[];
  employeeIds: number[];
  employees: WeekOffAssignedEmployee[];
  isActive: boolean;
  createdDate: string;
  updatedDate: string | null;
}

export interface WeekOffSummary {
  totalConfigurations: number;
  activeConfigurations: number;
  inactiveConfigurations: number;
  totalAssignedEmployees: number;
}

export interface SaveWeekOffPayload {
  weekOffName: string;
  assignmentType: WeekOffAssignmentType;
  workLocationId: number | null;
  employeeIds: number[];
  weekDays: string[];
  isActive: boolean;
}

export interface EffectiveEmployeeWeekOff {
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  workLocationId: number | null;
  plantName: string | null;
  weekOffId: number | null;
  weekOffName: string | null;
  assignmentType: string | null;
  precedenceSource: string | null;
  weekDays: string[];
}

export interface WorkLocationOption {
  id: number;
  locationName: string;
}

export interface EmployeeOption {
  id: number;
  employeeCode: string;
  fullName: string;
  workLocationId: number | null;
}

interface RawWorkLocation {
  id?: number;
  ID?: number;
  locationName?: string;
  LocationName?: string;
  isActive?: boolean;
  IsActive?: boolean;
  isDeleted?: boolean;
  IsDeleted?: boolean;
}

interface RawEmployee {
  id?: number;
  ID?: number;
  employeeId?: number;
  employeeCode?: string;
  EmployeeCode?: string;
  firstName?: string;
  FirstName?: string;
  lastName?: string;
  LastName?: string;
  fullName?: string;
  employeeName?: string;
  workLocationID?: number | null;
  workLocationId?: number | null;
  isActive?: boolean;
  isDeleted?: boolean;
}

export interface WeekOffFilters {
  search?: string;
  assignmentType?: string;
  workLocationId?: number;
  isActive?: boolean;
}

export const getWeekOffs = async (
  filters?: WeekOffFilters,
): Promise<WeekOffItem[]> => {
  const params: Record<string, string | number | boolean> = {};
  if (filters?.search && filters.search.trim()) {
    params.search = filters.search.trim();
  }
  if (filters?.assignmentType && filters.assignmentType !== "All") {
    params.assignmentType = filters.assignmentType;
  }
  if (filters?.workLocationId && filters.workLocationId > 0) {
    params.workLocationId = filters.workLocationId;
  }
  if (typeof filters?.isActive === "boolean") {
    params.isActive = filters.isActive;
  }
  const response = await apiClient.get<WeekOffItem[]>(API_ENDPOINTS.WeekOffs, {
    params,
  });
  return Array.isArray(response.data) ? response.data : [];
};

export const getWeekOffSummary = async (): Promise<WeekOffSummary> => {
  const response = await apiClient.get<WeekOffSummary>(
    `${API_ENDPOINTS.WeekOffs}/summary`,
  );
  return response.data;
};

export const getWeekOffById = async (id: number): Promise<WeekOffItem> => {
  const response = await apiClient.get<WeekOffItem>(
    `${API_ENDPOINTS.WeekOffs}/${id}`,
  );
  return response.data;
};

export const createWeekOff = async (
  payload: SaveWeekOffPayload,
): Promise<WeekOffItem> => {
  const response = await apiClient.post<WeekOffItem>(
    API_ENDPOINTS.WeekOffs,
    payload,
  );
  return response.data;
};

export const updateWeekOff = async (
  id: number,
  payload: SaveWeekOffPayload,
): Promise<WeekOffItem> => {
  const response = await apiClient.put<WeekOffItem>(
    `${API_ENDPOINTS.WeekOffs}/${id}`,
    payload,
  );
  return response.data;
};

export const deleteWeekOff = async (id: number): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.WeekOffs}/${id}`);
};

export const getWorkLocationOptions = async (): Promise<
  WorkLocationOption[]
> => {
  const response = await apiClient.get<RawWorkLocation[]>(
    API_ENDPOINTS.WorkLocations,
  );
  const raw = Array.isArray(response.data) ? response.data : [];
  return raw
    .filter((l) => l.isDeleted !== true && l.IsDeleted !== true && l.isActive !== false && l.IsActive !== false)
    .map((l) => ({
      id: Number(l.id ?? l.ID ?? 0),
      locationName: (l.locationName ?? l.LocationName ?? "").trim(),
    }))
    .filter((l) => l.id > 0 && l.locationName !== "")
    .sort((a, b) => a.locationName.localeCompare(b.locationName));
};

export const getEmployeeOptions = async (): Promise<EmployeeOption[]> => {
  const response = await apiClient.get<RawEmployee[]>(
    API_ENDPOINTS.EmployeeSelectionList,
  );
  const raw = Array.isArray(response.data) ? response.data : [];
  return raw
    .filter((e) => e.isDeleted !== true && e.isActive !== false)
    .map((e) => {
      const first = (e.firstName ?? e.FirstName ?? "").trim();
      const last = (e.lastName ?? e.LastName ?? "").trim();
      const combined = `${first} ${last}`.trim();
      return {
        id: Number(e.id ?? e.ID ?? e.employeeId ?? 0),
        employeeCode: (e.employeeCode ?? e.EmployeeCode ?? "").trim(),
        fullName: (e.fullName ?? e.employeeName ?? combined).trim(),
        workLocationId: e.workLocationID ?? e.workLocationId ?? null,
      };
    })
    .filter((e) => e.id > 0 && e.fullName !== "")
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
};
