import axios from "axios";
import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";
import type { MasterItem } from "../Types/EnquiryTypes";
import { getAllActivityTypes } from "../../Master/ActivityType/Services/ActivityTypeService";

type RawMasterRecord = Record<string, string | number | boolean | null | undefined>;

interface WrappedMasterResponse {
  data?: RawMasterRecord[];
  result?: RawMasterRecord[];
}

const extractArrayPayload = (payload: RawMasterRecord[] | WrappedMasterResponse | null | undefined): RawMasterRecord[] => {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.data)) return payload.data;
  if (payload && Array.isArray(payload.result)) return payload.result;
  return [];
};

const fetchFirstNonEmptyList = async (urls: string[]): Promise<RawMasterRecord[]> => {
  const validUrls = urls.filter(Boolean);
  for (const client of [apiClient, axios]) {
    for (const url of validUrls) {
      try {
        const res = await client.get<RawMasterRecord[] | WrappedMasterResponse>(url);
        const data = extractArrayPayload(res.data);
        if (data.length > 0) return data;
      } catch {
        // continue to next candidate endpoint
      }
    }
  }
  return [];
};

const isActiveMasterRecord = (item: RawMasterRecord): boolean =>
  !item.isDeleted && !item.IsDeleted && item.isActive !== false && item.IsActive !== false;

const fetchMaster = async (url: string, idField: string, nameField: string): Promise<MasterItem[]> => {
  if (!url) return [];
  try {
    const list = await fetchFirstNonEmptyList([`${url}/active`, url]);
    const idFieldPascal = idField ? idField.charAt(0).toUpperCase() + idField.slice(1) : "";
    const nameFieldPascal = nameField ? nameField.charAt(0).toUpperCase() + nameField.slice(1) : "";

    return list
      .filter(isActiveMasterRecord)
      .map((item) => {
        const idVal = item[idField] ?? item[idFieldPascal] ?? item.id ?? item.Id ?? item.ID ?? 0;
        const nameVal = item[nameField] ?? item[nameFieldPascal] ?? item.name ?? item.Name ?? item.userName ?? item.UserName ?? "";
        return {
          id: Number(idVal),
          name: String(nameVal || "").trim(),
          code: String(
            item.code ??
            item.Code ??
            item.placeOfSupplyCode ??
            item.PlaceOfSupplyCode ??
            item.territoryCode ??
            item.TerritoryCode ??
            item.lostReasonCode ??
            item.LostReasonCode ??
            ""
          ).trim(),
        };
      })
      .filter((item) => item.id > 0 && item.name.length > 0);
  } catch (error) {
    console.error(`Error fetching ${url}:`, error);
    return [];
  }
};

export const getEnquiryTypes = () => fetchMaster(API_ENDPOINTS.EnquiryTypes, "enquiryTypeId", "enquiryTypeName");
export const getEnquirySources = () => fetchMaster(API_ENDPOINTS.EnquirySources, "enquirySourceId", "enquirySourceName");
export const getProductCategories = () =>
  fetchMaster(API_ENDPOINTS.ProductCategory || `${API_ENDPOINTS.BaseUrl}/ProductCategory`, "productCategoryId", "productCategoryName");
export const getUOMs = () => fetchMaster(API_ENDPOINTS.UnitOfMeasures, "unitOfMeasureId", "unitOfMeasureName");
export const getPlacesOfSupply = () => fetchMaster(API_ENDPOINTS.PlaceOfSupplies, "placeOfSupplyId", "placeOfSupplyName");
export const getCurrencies = () => fetchMaster(API_ENDPOINTS.Currencies, "currencyId", "currencyName");
export const getEnquiryStatuses = () => fetchMaster(API_ENDPOINTS.EnquiryStatuses, "enquiryStatusId", "enquiryStatusName");
export const getEnquiryStages = () => fetchMaster(API_ENDPOINTS.EnquiryStages, "enquiryStageId", "enquiryStageName");
export const getTerritories = () => fetchMaster(API_ENDPOINTS.SalesTerritories, "salesTerritoryId", "salesTerritoryName");
export const getLostReasons = () => fetchMaster(API_ENDPOINTS.LostReasons, "lostReasonId", "lostReasonName");

export const getEnquiryPriorities = async (): Promise<MasterItem[]> => {
  try {
    const priorityUrls = [
      API_ENDPOINTS.Priority || `${API_ENDPOINTS.BaseUrl}/priority`,
      API_ENDPOINTS.Priorities || `${API_ENDPOINTS.BaseUrl}/priority`,
      API_ENDPOINTS.EnquiryPriorities ? `${API_ENDPOINTS.EnquiryPriorities}/active` : "",
      API_ENDPOINTS.EnquiryPriorities || `${API_ENDPOINTS.BaseUrl}/EnquiryPriority`,
    ];

    const list = await fetchFirstNonEmptyList(priorityUrls);
    return list
      .filter(isActiveMasterRecord)
      .map((item) => ({
        id: Number(item.id ?? item.Id ?? item.priorityId ?? item.PriorityId ?? item.enquiryPriorityId ?? item.EnquiryPriorityId ?? 0),
        name: String(
          item.priorityName ??
          item.PriorityName ??
          item.name ??
          item.Name ??
          item.enquiryPriorityName ??
          item.EnquiryPriorityName ??
          ""
        ).trim(),
      }))
      .filter((item) => item.id > 0 && item.name.length > 0);
  } catch (error) {
    console.error("Error fetching priorities:", error);
    return [];
  }
};

export const getDepartments = async (): Promise<MasterItem[]> => {
  try {
    const list = await fetchFirstNonEmptyList([
      API_ENDPOINTS.Departments,
      `${API_ENDPOINTS.BaseUrl}/departments`,
      `${API_ENDPOINTS.BaseUrl}/department`,
    ]);

    return list
      .filter(isActiveMasterRecord)
      .map((item) => ({
        id: Number(item.id ?? item.Id ?? item.ID ?? item.departmentId ?? item.DepartmentId ?? 0),
        name: String(item.departmentName ?? item.DepartmentName ?? item.name ?? item.Name ?? "").trim(),
      }))
      .filter((item) => item.id > 0 && item.name.length > 0);
  } catch (error) {
    console.error("Error fetching departments:", error);
    return [];
  }
};

export const getSalesManagers = async (): Promise<MasterItem[]> => {
  try {
    const list = await fetchFirstNonEmptyList([
      API_ENDPOINTS.SalesUserManagers,
      API_ENDPOINTS.SalesUserManager,
      `${API_ENDPOINTS.BaseUrl}/salesusermanager`,
    ]);

    return list
      .filter(isActiveMasterRecord)
      .map((item) => ({
        id: Number(item.id ?? item.Id ?? item.ID ?? item.salesManagerId ?? item.SalesManagerId ?? 0),
        name: String(item.userName ?? item.UserName ?? item.name ?? item.Name ?? "").trim(),
        code: String(item.code ?? item.Code ?? "").trim(),
      }))
      .filter((item) => item.id > 0 && item.name.length > 0);
  } catch (error) {
    console.error("Error fetching sales managers:", error);
    return [];
  }
};

export const getBdeUsers = async (): Promise<MasterItem[]> => {
  try {
    const list = await fetchFirstNonEmptyList([
      API_ENDPOINTS.BdeUser,
      API_ENDPOINTS.BdeUsers,
      `${API_ENDPOINTS.BaseUrl}/bdeuser`,
    ]);

    return list
      .filter(isActiveMasterRecord)
      .map((item) => ({
        id: Number(item.id ?? item.Id ?? item.ID ?? item.bdeUserId ?? item.BdeUserId ?? 0),
        name: String(item.value ?? item.Value ?? item.userName ?? item.UserName ?? item.name ?? item.Name ?? "").trim(),
        code: String(item.code ?? item.Code ?? "").trim(),
      }))
      .filter((item) => item.id > 0 && item.name.length > 0);
  } catch (error) {
    console.error("Error fetching BDE users:", error);
    return [];
  }
};

export const getActivityTypes = async (): Promise<MasterItem[]> => {
  try {
    const masterItems = await getAllActivityTypes();
    if (Array.isArray(masterItems) && masterItems.length > 0) {
      const activeItems = masterItems
        .filter((item) => item.isActive !== false && !item.isDeleted)
        .map((item) => ({
          id: Number(item.id),
          name: String(item.activityName || item.value || item.label || "").trim(),
          code: String(item.code || "").trim(),
        }))
        .filter((item) => item.id > 0 && item.name.length > 0);

      if (activeItems.length > 0) {
        return activeItems;
      }
    }
  } catch (err) {
    console.warn("getAllActivityTypes fallback to direct API:", err);
  }

  try {
    const rawList = await fetchFirstNonEmptyList([
      API_ENDPOINTS.ActivityType,
      API_ENDPOINTS.ActivityTypes,
      `${API_ENDPOINTS.BaseUrl}/ActivityType`,
      `${API_ENDPOINTS.BaseUrl}/activitytype`,
    ]);

    return rawList
      .filter(isActiveMasterRecord)
      .map((item) => ({
        id: Number(item.id ?? item.Id ?? item.ID ?? item.activityTypeId ?? item.ActivityTypeId ?? 0),
        name: String(
          item.activityName ??
          item.ActivityName ??
          item.activityTypeName ??
          item.ActivityTypeName ??
          item.name ??
          item.Name ??
          item.value ??
          item.Value ??
          ""
        ).trim(),
        code: String(item.code ?? item.Code ?? "").trim(),
      }))
      .filter((item) => item.id > 0 && item.name.length > 0);
  } catch (error) {
    console.error("Error fetching activity types:", error);
    return [];
  }
};
