import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";

export interface SalaryStructureDashboardStats {
  totalStructures: number;
  activeStructures: number;
  inactiveStructures: number;
  totalGrossPayroll: number;
}

export interface SalaryStructureComponentItem {
  salaryComponentID: number;
  componentName: string;
  componentType: string;
  amount: number;
  calculationBase: string;
  percentage: number;
  isManual: boolean;
}

export interface SalaryStructureSummaryItem {
  employeeID: number;
  employeeName: string;
  employeeCode: string;
  departmentName: string;
  effectiveDate: string;
  grossSalary: number;
  totalSalary: number;
  status: string;
  componentCount: number;
}

export interface SalaryStructureRevisionItem {
  effectiveDate: string;
  grossSalary: number;
  totalSalary: number;
  status: string;
}

export interface SalaryStructureDetailItem extends SalaryStructureSummaryItem {
  components: SalaryStructureComponentItem[];
  revisions: SalaryStructureRevisionItem[];
}

export interface SaveSalaryStructureComponentPayload {
  salaryComponentID: number;
  amount: number;
}

export interface SaveSalaryStructurePayload {
  employeeID: number;
  effectiveDate: string;
  grossSalary: number;
  status: string;
  components: SaveSalaryStructureComponentPayload[];
}

export const getSalaryStructureSummaryList = async (): Promise<
  SalaryStructureSummaryItem[]
> => {
  const response = await apiClient.get<SalaryStructureSummaryItem[]>(
    `${API_ENDPOINTS.SalaryStructure}/view`,
  );
  return Array.isArray(response.data) ? response.data : [];
};

export const getSalaryStructureDashboardStats =
  async (): Promise<SalaryStructureDashboardStats> => {
    const response = await apiClient.get<SalaryStructureDashboardStats>(
      `${API_ENDPOINTS.SalaryStructure}/dashboard-stats`,
    );
    return response.data;
  };

export const getSalaryStructureByEmployee = async (
  employeeId: number,
  effectiveDate: string | null = null,
): Promise<SalaryStructureDetailItem | null> => {
  const params: Record<string, string> = {};
  if (effectiveDate) params.effectiveDate = effectiveDate;
  const response = await apiClient.get<SalaryStructureDetailItem>(
    `${API_ENDPOINTS.SalaryStructure}/employee/${employeeId}`,
    { params },
  );
  return response.data || null;
};

export const createSalaryStructure = async (
  payload: SaveSalaryStructurePayload,
): Promise<SalaryStructureDetailItem> => {
  const response = await apiClient.post<SalaryStructureDetailItem>(
    API_ENDPOINTS.SalaryStructure,
    payload,
  );
  return response.data;
};

export const updateSalaryStructure = async (
  employeeId: number,
  payload: SaveSalaryStructurePayload,
): Promise<SalaryStructureDetailItem> => {
  const response = await apiClient.put<SalaryStructureDetailItem>(
    `${API_ENDPOINTS.SalaryStructure}/${employeeId}`,
    payload,
  );
  return response.data;
};

export const reviseSalaryStructure = async (
  employeeId: number,
  payload: SaveSalaryStructurePayload,
): Promise<SalaryStructureDetailItem> => {
  const response = await apiClient.post<SalaryStructureDetailItem>(
    `${API_ENDPOINTS.SalaryStructure}/${employeeId}/revise`,
    payload,
  );
  return response.data;
};

export const deleteSalaryStructure = async (
  employeeId: number,
): Promise<void> => {
  await apiClient.delete(`${API_ENDPOINTS.SalaryStructure}/${employeeId}`);
};
