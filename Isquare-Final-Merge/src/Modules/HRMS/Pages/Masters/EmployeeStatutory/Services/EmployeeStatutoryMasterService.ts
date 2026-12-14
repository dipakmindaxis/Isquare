import apiClient from "../../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../../API/apiConfig";
import {
  getStatutoryDetailsByEmployeeId,
  updateStatutoryDetails,
  type StatutoryDetails,
  type UpdateStatutoryPayload,
} from "../../../Employee/Services/EmployeeStatutoryService";

export type { StatutoryDetails, UpdateStatutoryPayload };

export interface CreateEmployeeStatutoryPayload {
  employeeID: number;
  aadhaarNumber: string;
  panNumber: string;
  uanNo: string | null;
  pfNo: string | null;
  esiNo: string | null;
  isDeleted: boolean;
}

export const fetchEmployeeStatutoryByEmployeeId = getStatutoryDetailsByEmployeeId;
export const updateEmployeeStatutoryByEmployeeId = updateStatutoryDetails;

export const createEmployeeStatutory = async (
  payload: CreateEmployeeStatutoryPayload,
): Promise<StatutoryDetails> => {
  const response = await apiClient.post<StatutoryDetails>(
    API_ENDPOINTS.EmployeeStatutoryDetails,
    payload,
  );
  return response.data;
};

export const deleteEmployeeStatutoryByEmployeeId = async (
  employeeId: number,
): Promise<void> => {
  await apiClient.delete(
    `${API_ENDPOINTS.EmployeeStatutoryDetails}/by-employee/${employeeId}`,
  );
};
