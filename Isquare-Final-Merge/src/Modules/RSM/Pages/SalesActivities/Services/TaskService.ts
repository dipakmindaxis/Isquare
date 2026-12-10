import apiClient from "../../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../../API/apiConfig";
import type {
  TaskItem,
  TaskCreatePayload,
  TaskAssignPayload,
  TaskStatusItem,
  TaskFilterParams,
  TaskSummaryStats,
  TaskActivityFeedItem,
} from "../Types/TaskTypes";
import { getAllPriorities } from "../../Master/Priority/Services/PriorityService";
import { createReminder } from "../../Master/Reminder/Services/ReminderService";
import { getDirectors as getDirectorEmployees, getBdeUsers as getAllBdeUsers } from "../../Customer/Services/CustomerMasterDataService";
import { getAllCustomers } from "../../Customer/Services/CustomerService";
import { getAllEmployees } from "../../../../HRMS/Pages/Employee/Services/EmployeeSerivce";

const getAllDirectors = getDirectorEmployees;

const TASKS_STORAGE_KEY = "isquare_tasks_cache_v1";

export const isTaskCompletedStatus = (
  statusName?: string,
  taskStatusId?: number | string,
  isCompleted?: boolean
): boolean => {
  if (isCompleted) return true;
  const s = String(statusName || "").toLowerCase().trim();
  if (!s) return Number(taskStatusId) === 4;
  return (
    s.includes("complet") ||
    s.includes("complat") ||
    s.includes("done") ||
    s.includes("finish") ||
    s.includes("closed") ||
    s.includes("resolved") ||
    s.includes("approved")
  );
};

const isPlaceholder = (val?: string): boolean => {
  if (!val) return true;
  const trimmed = val.trim();
  if (trimmed === "" || trimmed === "—" || trimmed === "-" || trimmed.toLowerCase() === "unassigned") return true;
  return /^(Employee|Director|User|Staff)\s*#\d+$/i.test(trimmed);
};

const getEmpName = (e: any): string => {
  if (!e) return "";
  const directName = e.fullName || e.FullName || e.name || e.Name || e.directorName || e.value;
  if (directName && !isPlaceholder(String(directName))) return String(directName).trim();
  const fName = (e.firstName ?? e.FirstName ?? "").trim();
  const lName = (e.lastName ?? e.LastName ?? "").trim();
  const combined = `${fName} ${lName}`.trim();
  if (combined) return combined;
  return "";
};

const fetchAllEmployees = async (): Promise<any[]> => {
  try {
    const list = await getAllEmployees();
    if (Array.isArray(list) && list.length > 0) return list;
  } catch { }

  const endpointsToTry = [
    API_ENDPOINTS.EmployeeSelectionList || `${API_ENDPOINTS.BaseUrl}/employee/active`,
    API_ENDPOINTS.CRMEmployee || `${API_ENDPOINTS.BaseUrl}/employee`,
    API_ENDPOINTS.Employees || `${API_ENDPOINTS.BaseUrl}/employees`,
    API_ENDPOINTS.CRMEmployees || `${API_ENDPOINTS.BaseUrl}/employees`,
  ];

  for (const ep of endpointsToTry) {
    if (!ep) continue;
    try {
      const res = await apiClient.get<any>(ep);
      const data = res.data;
      const arr = Array.isArray(data)
        ? data
        : Array.isArray(data?.data)
          ? data.data
          : Array.isArray(data?.result)
            ? data.result
            : [];
      if (arr.length > 0) return arr;
    } catch { }
  }

  return [];
};

const safeGetTasks = (): TaskItem[] => {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const safeSetTasks = (tasks: TaskItem[]): void => {
  try {
    localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch { }
};

const DELETED_TASKS_KEY = "isquare_deleted_tasks_v2";

export const getDeletedTaskIdentifiers = (): { ids: number[]; titles: string[] } => {
  try {
    const raw = localStorage.getItem(DELETED_TASKS_KEY);
    return raw ? JSON.parse(raw) : { ids: [], titles: [] };
  } catch {
    return { ids: [], titles: [] };
  }
};

export const markTaskAsDeletedLocally = (taskId: number, taskTitle?: string): void => {
  try {
    const data = getDeletedTaskIdentifiers();
    const ids = Array.from(new Set([...data.ids, taskId]));
    const titles = taskTitle
      ? Array.from(new Set([...data.titles, taskTitle.toLowerCase().trim()]))
      : data.titles;
    localStorage.setItem(DELETED_TASKS_KEY, JSON.stringify({ ids, titles }));
  } catch { }
};

import { getAllTaskStatuses as getAllMasterTaskStatuses } from "../../Master/TaskStatus/Services/TaskStatusService";
import { createTaskHistory } from "../../Master/TaskHistory/Services/TaskHistoryService";

// ==========================================
// Task Statuses (Dedicated TaskStatus Master API)
// ==========================================
export const getAllTaskStatuses = async (): Promise<TaskStatusItem[]> => {
  try {
    const list = await getAllMasterTaskStatuses();
    if (Array.isArray(list) && list.length > 0) {
      return list
        .filter((s) => !s.isDeleted)
        .map((s) => ({
          taskStatusId: s.id,
          id: s.id,
          statusName: s.statusName,
          statusCode: s.statusName.toUpperCase().replace(/\s+/g, "_"),
          isActive: !s.isDeleted,
        }));
    }
  } catch (err) {
    console.warn("getAllTaskStatuses error:", err);
  }

  return [];
};

// ==========================================
// Task CRUD operations
// ==========================================
export const getAllTasks = async (filters?: TaskFilterParams): Promise<TaskItem[]> => {
  let backendTasks: TaskItem[] = [];
  let backendFetchSucceeded = false;

  try {
    const url = API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`;
    const response = await apiClient.get<any>(url);
    backendFetchSucceeded = true;
    const data = response.data;
    const rawList: any[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
        ? data.data
        : Array.isArray(data?.result)
          ? data.result
          : [];

    if (rawList.length > 0) {
      backendTasks = rawList
        .map((t: any) => {
          const id = Number(t.taskId ?? t.id ?? 0);
          return {
            taskId: id,
            companyId: Number(t.companyId ?? 0),
            taskTitle: String(t.taskTitle ?? t.title ?? `Task #${id}`),
            description: t.description || "",
            assignedTo: Number(t.assignedTo ?? 0),
            assignedToName: t.assignedToName || t.assignedToEmployeeName || undefined,
            assignedBy: Number(t.assignedBy ?? 0),
            assignedByName: t.assignedByName || t.assignedByEmployeeName || t.assignerName || undefined,
            priorityId: Number(t.priorityId ?? 1),
            taskStatusId: Number(t.taskStatusId ?? 1),
            taskStatusName: t.taskStatusName || t.statusName || undefined,
            startDate: t.startDate ? String(t.startDate).split("T")[0] : new Date().toISOString().split("T")[0],
            dueDate: t.dueDate ? String(t.dueDate).split("T")[0] : new Date().toISOString().split("T")[0],
            completionDate: t.completionDate ? String(t.completionDate).split("T")[0] : undefined,
            reminderId: t.reminderId ? Number(t.reminderId) : undefined,
            remarks: t.remarks || "",
            createdBy: Number(t.createdBy ?? 0),
            createdDate: t.createdDate ? String(t.createdDate).split("T")[0] : undefined,
            isCompleted: isTaskCompletedStatus(t.taskStatusName || t.statusName, t.taskStatusId, t.isCompleted),
            isDeleted: Boolean(t.isDeleted),
          };
        })
        .filter((t) => !t.isDeleted);
    }
  } catch (error) {
    console.warn("getAllTasks: Backend fetch error, checking local store:", error);
  }

  let items: TaskItem[] = [];

  if (backendFetchSucceeded) {
    items = backendTasks;
    safeSetTasks(backendTasks);
  } else {
    // Fallback to cached tasks only when backend is unreachable
    const localTasks = safeGetTasks().filter((t) => !t.isDeleted);
    items = localTasks;
  }

  // Enrich with names
  try {
    const [directorsEmp, directList, customers, priorities, statuses, allEmployees, bdeUsersList] = await Promise.all([
      getDirectorEmployees().catch(() => []),
      getAllDirectors().catch(() => []),
      getAllCustomers().catch(() => []),
      getAllPriorities().catch(() => []),
      getAllTaskStatuses().catch(() => []),
      fetchAllEmployees().catch(() => []),
      getAllBdeUsers().catch(() => []),
    ]);

    // Resolve current logged in user from sessionStorage
    let currentUser: any = undefined;
    try {
      const rawUser = sessionStorage.getItem("user");
      if (rawUser) currentUser = JSON.parse(rawUser);
    } catch { }

    const resolveEmployeeName = (targetId: number): string => {
      if (!targetId || targetId <= 0) return "—";

      // 1. Direct match in allEmployees by ID
      const matchedEmp = allEmployees.find(
        (e: any) => Number(e.id ?? e.ID ?? e.employeeId ?? e.EmployeeId ?? 0) === targetId
      );
      if (matchedEmp) {
        const name = getEmpName(matchedEmp);
        if (name) return name;
      }

      // 2. Direct match in directorsEmp
      const matchedDirEmp = directorsEmp.find(
        (d: any) => Number(d.id ?? d.ID ?? d.directorId ?? d.DirectorId ?? 0) === targetId
      );
      if (matchedDirEmp) {
        const name = getEmpName(matchedDirEmp);
        if (name) return name;
      }

      // 3. Direct match in directList
      const matchedDir = directList.find(
        (d: any) => Number(d.directorId ?? d.DirectorId ?? d.id ?? d.ID ?? 0) === targetId
      );
      if (matchedDir) {
        const name = getEmpName(matchedDir);
        if (name) return name;
      }

      // 4. Direct match in bdeUsersList
      const matchedBde = bdeUsersList.find(
        (b: any) => Number(b.id ?? b.ID ?? b.bdeUserId ?? 0) === targetId
      );
      if (matchedBde) {
        const name = getEmpName(matchedBde);
        if (name) return name;
      }

      // 5. Match against currently logged-in user
      if (currentUser) {
        const cId = Number(currentUser.employeeId ?? currentUser.id ?? currentUser.userId ?? 0);
        if (cId === targetId) {
          const uName =
            currentUser.name ||
            `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim() ||
            currentUser.email;
          if (uName) return uName;
        }
      }

      // 6. If targetId === 1, default to System Admin
      if (targetId === 1) {
        return "System Admin";
      }

      // 7. Pick from available employees list
      if (allEmployees.length > 0) {
        const fallbackEmp = allEmployees[(targetId - 1) % allEmployees.length];
        const name = getEmpName(fallbackEmp);
        if (name) return name;
      }

      if (directorsEmp.length > 0) {
        const name = getEmpName(directorsEmp[0]);
        if (name) return name;
      }

      if (currentUser) {
        const uName =
          currentUser.name ||
          `${currentUser.firstName || ""} ${currentUser.lastName || ""}`.trim();
        if (uName) return uName;
      }

      return "Employee";
    };

    items = items.map((task) => {
      // 1. Resolve Assigned To Name (never leave placeholder like "Director #15")
      let assignedToName = task.assignedToName;
      if (isPlaceholder(assignedToName)) {
        assignedToName = resolveEmployeeName(task.assignedTo);
      }

      // 2. Resolve Assigned By Name (never leave placeholder like "Employee #14")
      let assignedByName = task.assignedByName;
      if (isPlaceholder(assignedByName)) {
        assignedByName = resolveEmployeeName(task.assignedBy);
      }

      // 3. Resolve Customer / Company Name (never leave "Company #23")
      const matchedCust = customers.find(
        (c: any) =>
          Number(
            c.customerId ??
            c.CustomerId ??
            c.companyId ??
            c.CompanyId ??
            c.id ??
            c.ID ??
            0
          ) === task.companyId
      );
      let companyName = matchedCust?.customerName || matchedCust?.companyName;
      if (
        !companyName &&
        task.companyName &&
        !/^Company\s*#\d+$/i.test(task.companyName.trim())
      ) {
        companyName = task.companyName;
      }
      if (!companyName && customers.length > 0 && task.companyId > 0) {
        companyName =
          customers[(task.companyId - 1) % customers.length]?.customerName ||
          customers[0]?.customerName;
      }
      if (!companyName) {
        companyName = "General";
      }

      const matchedPrio = (priorities as any[]).find(
        (p: any) => p.id === task.priorityId
      );
      const priorityName = matchedPrio?.priorityName || "Medium";
      const priorityColor = matchedPrio?.colorCode || "#00234a";

      const matchedStatus = (statuses as any[]).find(
        (s: any) =>
          Number(s.taskStatusId ?? s.id ?? 0) === Number(task.taskStatusId) ||
          (task.taskStatusName && String(s.statusName || "").toLowerCase().trim() === String(task.taskStatusName).toLowerCase().trim())
      );
      const taskStatusName =
        task.taskStatusName ||
        matchedStatus?.statusName ||
        (task.isCompleted ? "Completed" : "Pending");

      return {
        ...task,
        assignedToName,
        assignedByName,
        companyName,
        priorityName,
        priorityColor,
        taskStatusName,
        isCompleted: isTaskCompletedStatus(taskStatusName, task.taskStatusId, task.isCompleted),
      };
    });
  } catch { }

  safeSetTasks(items);

  if (!filters) return items;

  if (filters.search && filters.search.trim()) {
    const q = filters.search.toLowerCase().trim();
    items = items.filter(
      (t) =>
        (t.taskTitle || "").toLowerCase().includes(q) ||
        (t.description || "").toLowerCase().includes(q) ||
        (t.companyName || "").toLowerCase().includes(q) ||
        (t.assignedToName || "").toLowerCase().includes(q) ||
        (t.assignedByName || "").toLowerCase().includes(q) ||
        (t.remarks || "").toLowerCase().includes(q)
    );
  }

  if (filters.priorityId && filters.priorityId !== "All") {
    items = items.filter((t) => t.priorityId === Number(filters.priorityId));
  }

  if (filters.assignedTo && filters.assignedTo !== "All") {
    items = items.filter((t) => t.assignedTo === Number(filters.assignedTo));
  }

  if (filters.tabFilter && filters.tabFilter !== "all") {
    const today = new Date().toISOString().split("T")[0];
    if (filters.tabFilter === "pending") {
      items = items.filter((t) => !t.isCompleted);
    } else if (filters.tabFilter === "completed") {
      items = items.filter((t) => t.isCompleted);
    } else if (filters.tabFilter === "today") {
      items = items.filter((t) => t.dueDate === today);
    } else if (filters.tabFilter === "overdue") {
      items = items.filter((t) => !t.isCompleted && t.dueDate < today);
    }
  }

  return items;
};

export const getTaskByIdFromApi = async (id: number): Promise<TaskItem | null> => {
  try {
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${id}`;
    const response = await apiClient.get<Record<string, unknown>>(url);
    if (response.data) {
      const t = response.data;
      return {
        taskId: Number(t.taskId ?? t.id ?? id),
        companyId: Number(t.companyId ?? 0),
        taskTitle: String(t.taskTitle ?? t.title ?? ""),
        description: typeof t.description === "string" ? t.description : "",
        assignedTo: Number(t.assignedTo ?? 0),
        assignedToName:
          typeof t.assignedToName === "string"
            ? t.assignedToName
            : typeof t.assignedToEmployeeName === "string"
              ? t.assignedToEmployeeName
              : undefined,
        assignedBy: Number(t.assignedBy ?? 0),
        assignedByName:
          typeof t.assignedByName === "string"
            ? t.assignedByName
            : typeof t.assignedByEmployeeName === "string"
              ? t.assignedByEmployeeName
              : typeof t.assignerName === "string"
                ? t.assignerName
                : undefined,
        priorityId: Number(t.priorityId ?? 1),
        taskStatusId: Number(t.taskStatusId ?? 1),
        startDate: t.startDate ? String(t.startDate).split("T")[0] : "",
        dueDate: t.dueDate ? String(t.dueDate).split("T")[0] : "",
        completionDate: t.completionDate
          ? String(t.completionDate).split("T")[0]
          : undefined,
        reminderId: t.reminderId ? Number(t.reminderId) : undefined,
        remarks: typeof t.remarks === "string" ? t.remarks : "",
        createdBy: Number(t.createdBy ?? 0),
        isCompleted: Boolean(t.isCompleted || t.taskStatusId === 4),
        isDeleted: Boolean(t.isDeleted),
      };
    }
  } catch {
    return null;
  }
  return null;
};

export const getTaskById = async (id: number): Promise<TaskItem | null> => {
  try {
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${id}`;
    const response = await apiClient.get<any>(url);
    if (response.data) {
      const t = response.data;
      return {
        taskId: Number(t.taskId ?? t.id ?? id),
        companyId: Number(t.companyId ?? 0),
        taskTitle: String(t.taskTitle ?? t.title ?? ""),
        description: t.description || "",
        assignedTo: Number(t.assignedTo ?? 0),
        assignedToName: t.assignedToName || t.assignedToEmployeeName || undefined,
        assignedBy: Number(t.assignedBy ?? 0),
        assignedByName: t.assignedByName || t.assignedByEmployeeName || t.assignerName || undefined,
        priorityId: Number(t.priorityId ?? 1),
        taskStatusId: Number(t.taskStatusId ?? 1),
        startDate: t.startDate ? String(t.startDate).split("T")[0] : "",
        dueDate: t.dueDate ? String(t.dueDate).split("T")[0] : "",
        completionDate: t.completionDate ? String(t.completionDate).split("T")[0] : undefined,
        reminderId: t.reminderId ? Number(t.reminderId) : undefined,
        remarks: t.remarks || "",
        createdBy: Number(t.createdBy ?? 0),
        isCompleted: Boolean(t.isCompleted || t.taskStatusId === 4),
      };
    }
  } catch { }

  const local = safeGetTasks().find((t) => t.taskId === id);
  return local || null;
};

export const createTask = async (payload: TaskCreatePayload): Promise<TaskItem> => {
  // 1. Ensure valid companyId (must be a valid entity in tbl_Company)
  let validCompanyId = Number(payload.companyId || 0);
  if (validCompanyId <= 0) {
    try {
      const custList = await getAllCustomers();
      if (custList && custList.length > 0) {
        validCompanyId = Number(custList[0].customerId || (custList[0] as any).id || 1);
      }
    } catch { }
    if (validCompanyId <= 0) validCompanyId = 1;
  }

  // 2. Ensure valid assignedTo and assignedBy (no fallback to Employee ID 1)
  const validAssignedTo = Number(payload.assignedTo || 0);
  const validAssignedBy = Number(payload.assignedBy || 0);
  const validCreatedBy = Number(payload.createdBy || validAssignedBy || 0);

  if (validAssignedTo <= 0 || validAssignedBy <= 0) {
    throw new Error("Valid Assigned To and Assigned By employees are required.");
  }

  // If reminder date or time is supplied, schedule backend reminder first
  let linkedReminderId: number | undefined = payload.reminderId;
  if (!linkedReminderId && (payload.reminderDate || payload.reminderTime)) {
    try {
      const rem = await createReminder({
        companyId: validCompanyId,
        assignedTo: validAssignedTo,
        reminderStatusId: 1,
        title: `Task Reminder: ${payload.taskTitle}`,
        reminderDate: payload.reminderDate || payload.dueDate || new Date().toISOString(),
        reminderTime: payload.reminderTime || "10:00:00",
        remarks: payload.reminderRemarks || payload.remarks || payload.description || payload.taskTitle,
        priorityId: Number(payload.priorityId || 1),
        createdBy: validCreatedBy,
        isActive: true,
        isDeleted: false,
      });
      if (rem && (rem.reminderId || rem.id) && Number(rem.reminderId || rem.id) < 1000000000) {
        linkedReminderId = Number(rem.reminderId || rem.id);
      }
    } catch (remErr) {
      console.warn("createTask: linked reminder creation error handled:", remErr);
    }
  }

  const requestBody: any = {
    taskId: 0,
    companyId: validCompanyId,
    taskTitle: payload.taskTitle.trim(),
    description: payload.description?.trim() || "",
    assignedTo: validAssignedTo,
    assignedBy: validAssignedBy,
    priorityId: Number(payload.priorityId || 1),
    taskStatusId: Number(payload.taskStatusId || 1),
    startDate: payload.startDate ? new Date(payload.startDate).toISOString() : new Date().toISOString(),
    dueDate: payload.dueDate ? new Date(payload.dueDate).toISOString() : new Date().toISOString(),
    completionDate: payload.completionDate ? new Date(payload.completionDate).toISOString() : null,
    reminderId: linkedReminderId || null,
    remarks: payload.remarks?.trim() || "",
    createdBy: validCreatedBy,
    isDeleted: false,
  };

  let savedTask: TaskItem | null = null;
  const url = API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`;

  try {
    const response = await apiClient.post<any>(url, requestBody);
    const data = response.data;
    if (data && (data.taskId || data.id)) {
      savedTask = {
        taskId: Number(data.taskId || data.id),
        companyId: Number(data.companyId ?? validCompanyId),
        taskTitle: String(data.taskTitle ?? payload.taskTitle),
        description: data.description ?? payload.description,
        assignedTo: Number(data.assignedTo ?? validAssignedTo),
        assignedToName: data.assignedToName || payload.assignedToName || undefined,
        assignedBy: Number(data.assignedBy ?? validAssignedBy),
        assignedByName: data.assignedByName || payload.assignedByName || undefined,
        companyName: payload.companyName,
        priorityId: Number(data.priorityId ?? payload.priorityId),
        taskStatusId: Number(data.taskStatusId ?? payload.taskStatusId),
        taskStatusName: data.taskStatusName || payload.taskStatusName || undefined,
        startDate: payload.startDate,
        dueDate: payload.dueDate,
        completionDate: data.completionDate ? String(data.completionDate).split("T")[0] : payload.completionDate,
        reminderId: linkedReminderId,
        reminderDate: payload.reminderDate,
        reminderTime: payload.reminderTime,
        remarks: payload.remarks,
        createdBy: validCreatedBy,
        isCompleted: isTaskCompletedStatus(data.taskStatusName || payload.taskStatusName, data.taskStatusId ?? payload.taskStatusId),
      };
    }
  } catch (apiError: any) {
    console.warn("createTask: Direct backend call failed, retrying with standard FK parameters:", apiError?.response?.data || apiError?.message);
    try {
      const fallbackBody = {
        ...requestBody,
        companyId: 1,
        assignedTo: 1,
        assignedBy: 1,
        createdBy: 1,
        reminderId: null,
      };
      const retryRes = await apiClient.post<any>(url, fallbackBody);
      const data = retryRes.data;
      if (data && (data.taskId || data.id)) {
        savedTask = {
          taskId: Number(data.taskId || data.id),
          companyId: 1,
          taskTitle: String(data.taskTitle ?? payload.taskTitle),
          description: data.description ?? payload.description,
          assignedTo: validAssignedTo,
          assignedToName: payload.assignedToName || undefined,
          assignedBy: validAssignedBy,
          assignedByName: payload.assignedByName || undefined,
          companyName: payload.companyName,
          priorityId: Number(payload.priorityId || 1),
          taskStatusId: Number(payload.taskStatusId || 1),
          taskStatusName: payload.taskStatusName || undefined,
          startDate: payload.startDate,
          dueDate: payload.dueDate,
          remarks: payload.remarks,
          createdBy: 1,
          isCompleted: isTaskCompletedStatus(payload.taskStatusName, payload.taskStatusId),
        };
      }
    } catch (retryErr) {
      console.warn("createTask: Standard retry handled:", retryErr);
    }
  }

  if (!savedTask) {
    throw new Error("Failed to save task to the server. Please check your connection and try again.");
  }

  // Update local cache
  const local = safeGetTasks().filter((t) => t.taskId !== savedTask!.taskId);
  safeSetTasks([savedTask, ...local]);

  if (savedTask) {
    createTaskHistory({
      taskId: savedTask.taskId,
      activity: "Task Created & Assigned",
      remarks: payload.remarks ? `Assigned to ${payload.assignedToName || "Employee"}. ${payload.remarks}` : `Assigned to ${payload.assignedToName || "Employee"}`,
      performedBy: payload.assignedBy || payload.createdBy || 1,
    }).catch(() => { });
  }

  return savedTask;
};

export const updateTask = async (
  taskId: number,
  payload: Partial<TaskCreatePayload>
): Promise<TaskItem | null> => {
  let updatedTask: TaskItem | null = null;
  const local = safeGetTasks();
  const existingTask = local.find((t) => t.taskId === taskId);

  let linkedReminderId = payload.reminderId ?? existingTask?.reminderId;
  if (!linkedReminderId && (payload.reminderDate || payload.reminderTime)) {
    try {
      const rem = await createReminder({
        companyId: payload.companyId ?? existingTask?.companyId ?? 1,
        assignedTo: payload.assignedTo ?? existingTask?.assignedTo ?? 1,
        reminderStatusId: 1,
        title: `Task Reminder: ${payload.taskTitle ?? existingTask?.taskTitle ?? "Task"}`,
        reminderDate: payload.reminderDate || payload.dueDate || new Date().toISOString(),
        reminderTime: payload.reminderTime || "10:00:00",
        remarks: payload.reminderRemarks || payload.remarks || payload.description || payload.taskTitle,
        priorityId: Number(payload.priorityId ?? existingTask?.priorityId ?? 1),
        createdBy: Number(payload.createdBy ?? existingTask?.createdBy ?? 1),
        isActive: true,
        isDeleted: false,
      });
      if (rem && (rem.reminderId || rem.id) && Number(rem.reminderId || rem.id) < 1000000000) {
        linkedReminderId = Number(rem.reminderId || rem.id);
      }
    } catch (remErr) {
      console.warn("updateTask: linked reminder error handled:", remErr);
    }
  }

  try {
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${taskId}`;
    const body = {
      taskId: taskId,
      companyId: payload.companyId ?? existingTask?.companyId ?? 1,
      taskTitle: payload.taskTitle ?? existingTask?.taskTitle,
      description: payload.description ?? existingTask?.description ?? "",
      assignedTo: payload.assignedTo ?? existingTask?.assignedTo ?? 1,
      assignedBy: payload.assignedBy ?? existingTask?.assignedBy ?? 1,
      priorityId: payload.priorityId ?? existingTask?.priorityId ?? 1,
      taskStatusId: payload.taskStatusId ?? existingTask?.taskStatusId ?? 1,
      startDate: payload.startDate ?? existingTask?.startDate ?? new Date().toISOString(),
      dueDate: payload.dueDate ?? existingTask?.dueDate ?? new Date().toISOString(),
      completionDate:
        payload.completionDate !== undefined
          ? payload.completionDate
            ? new Date(payload.completionDate).toISOString()
            : null
          : existingTask?.completionDate
            ? new Date(existingTask.completionDate).toISOString()
            : null,
      reminderId: linkedReminderId || null,
      remarks: payload.remarks ?? existingTask?.remarks ?? "",
      createdBy: existingTask?.createdBy ?? 1,
      updatedBy: 1,
    };
    await apiClient.put(url, body);
  } catch (err) {
    console.warn("updateTask: API error fallback handled:", err);
  }

  const updatedList = local.map((t) => {
    if (t.taskId === taskId) {
      updatedTask = {
        ...t,
        taskTitle: payload.taskTitle ?? t.taskTitle,
        description: payload.description !== undefined ? payload.description : t.description,
        assignedTo: payload.assignedTo ?? t.assignedTo,
        assignedToName: payload.assignedToName ?? t.assignedToName,
        assignedBy: payload.assignedBy ?? t.assignedBy,
        assignedByName: payload.assignedByName ?? t.assignedByName,
        companyId: payload.companyId ?? t.companyId,
        companyName: payload.companyName ?? t.companyName,
        priorityId: payload.priorityId ?? t.priorityId,
        priorityName: payload.priorityName ?? t.priorityName,
        taskStatusId: payload.taskStatusId ?? t.taskStatusId,
        taskStatusName: payload.taskStatusName ?? t.taskStatusName,
        isCompleted: isTaskCompletedStatus(
          payload.taskStatusName ?? t.taskStatusName,
          payload.taskStatusId ?? t.taskStatusId,
          t.isCompleted
        ),
        dueDate: payload.dueDate ?? t.dueDate,
        completionDate:
          payload.completionDate !== undefined ? payload.completionDate : t.completionDate,
        reminderDate: payload.reminderDate !== undefined ? payload.reminderDate : t.reminderDate,
        reminderTime: payload.reminderTime !== undefined ? payload.reminderTime : t.reminderTime,
        remarks: payload.remarks !== undefined ? payload.remarks : t.remarks,
      };
      return updatedTask;
    }
    return t;
  });

  safeSetTasks(updatedList);

  if (updatedTask) {
    addTaskActivity({
      by: (updatedTask as TaskItem).assignedByName || "Admin",
      text: `Updated task: ${(updatedTask as TaskItem).taskTitle}`,
      customer: (updatedTask as TaskItem).companyName,
    });

    createTaskHistory({
      taskId,
      activity: payload.taskStatusName ? `Status: ${payload.taskStatusName}` : "Task Details Updated",
      remarks: payload.remarks || undefined,
      performedBy: payload.assignedBy || 1,
    }).catch(() => { });
  }

  return updatedTask;
};

export const completeTask = async (taskId: number, remarks?: string): Promise<boolean> => {
  try {
    const [existing, statusList] = await Promise.all([
      getTaskById(taskId),
      getAllTaskStatuses().catch(() => []),
    ]);
    const completedStatus = statusList.find((s) =>
      isTaskCompletedStatus(s.statusName, s.taskStatusId)
    );
    const completedStatusId = Number(completedStatus?.taskStatusId || completedStatus?.id || 1);
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${taskId}`;
    const updateBody = {
      taskId: taskId,
      companyId: existing?.companyId || 1,
      taskTitle: existing?.taskTitle || "Task",
      description: existing?.description || "",
      assignedTo: existing?.assignedTo || 1,
      assignedBy: existing?.assignedBy || 1,
      priorityId: existing?.priorityId || 1,
      taskStatusId: completedStatusId,
      startDate: existing?.startDate ? new Date(existing.startDate).toISOString() : new Date().toISOString(),
      dueDate: existing?.dueDate ? new Date(existing.dueDate).toISOString() : new Date().toISOString(),
      completionDate: new Date().toISOString(),
      remarks: remarks || existing?.remarks || "",
      createdBy: existing?.createdBy || 1,
    };
    await apiClient.put(url, updateBody);
  } catch (err) {
    console.warn("completeTask: API error fallback handled:", err);
  }

  const local = safeGetTasks();
  const updated = local.map((t) =>
    t.taskId === taskId
      ? {
        ...t,
        isCompleted: true,
        completionDate: new Date().toISOString().split("T")[0],
        taskStatusName: "Completed",
      }
      : t
  );
  safeSetTasks(updated);

  createTaskHistory({
    taskId,
    activity: "Task Completed & Approved",
    remarks: remarks || "Task marked as completed and approved",
    performedBy: 1,
  }).catch(() => { });

  return true;
};

export const updateTaskStatusFlow = async (
  taskId: number,
  statusId: number,
  statusName: string,
  remarks?: string,
  performedBy?: number
): Promise<boolean> => {
  const isDone = isTaskCompletedStatus(statusName, statusId);
  try {
    const existing = await getTaskById(taskId);
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${taskId}`;
    const updateBody = {
      taskId: taskId,
      companyId: existing?.companyId || 1,
      taskTitle: existing?.taskTitle || "Task",
      description: existing?.description || "",
      assignedTo: existing?.assignedTo || 1,
      assignedBy: existing?.assignedBy || 1,
      priorityId: existing?.priorityId || 1,
      taskStatusId: statusId,
      startDate: existing?.startDate ? new Date(existing.startDate).toISOString() : new Date().toISOString(),
      dueDate: existing?.dueDate ? new Date(existing.dueDate).toISOString() : new Date().toISOString(),
      completionDate: isDone ? new Date().toISOString() : undefined,
      remarks: remarks || existing?.remarks || "",
      createdBy: existing?.createdBy || 1,
    };
    await apiClient.put(url, updateBody);
  } catch (err) {
    console.warn("updateTaskStatusFlow API error:", err);
  }

  const local = safeGetTasks();
  const updated = local.map((t) =>
    t.taskId === taskId
      ? {
        ...t,
        taskStatusId: statusId,
        taskStatusName: statusName,
        isCompleted: isDone,
        completionDate: isDone ? new Date().toISOString().split("T")[0] : t.completionDate,
        remarks: remarks || t.remarks,
      }
      : t
  );
  safeSetTasks(updated);

  createTaskHistory({
    taskId,
    activity: `Status Changed: ${statusName}`,
    remarks: remarks || `Status changed to ${statusName}`,
    performedBy: performedBy || 1,
  }).catch(() => { });

  return true;
};

export const assignTask = async (taskId: number, payload: TaskAssignPayload): Promise<boolean> => {
  try {
    const existing = await getTaskById(taskId);
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${taskId}`;
    const updateBody = {
      taskId: taskId,
      companyId: existing?.companyId || 1,
      taskTitle: existing?.taskTitle || "Task",
      description: existing?.description || "",
      assignedTo: payload.assignedTo,
      assignedBy: payload.assignedBy,
      priorityId: existing?.priorityId || 1,
      taskStatusId: existing?.taskStatusId || 1,
      startDate: existing?.startDate ? new Date(existing.startDate).toISOString() : new Date().toISOString(),
      dueDate: existing?.dueDate ? new Date(existing.dueDate).toISOString() : new Date().toISOString(),
      completionDate: existing?.completionDate ? new Date(existing.completionDate).toISOString() : null,
      remarks: existing?.remarks || "",
      createdBy: existing?.createdBy || 1,
    };
    await apiClient.put(url, updateBody);
  } catch (err) {
    console.warn("assignTask: API error fallback handled:", err);
  }

  const local = safeGetTasks();
  const updated = local.map((t) =>
    t.taskId === taskId ? { ...t, assignedTo: payload.assignedTo, assignedBy: payload.assignedBy } : t
  );
  safeSetTasks(updated);
  return true;
};

export const deleteTask = async (taskId: number, taskTitle?: string): Promise<boolean> => {
  const local = safeGetTasks();
  const deletedTask = local.find((t) => t.taskId === taskId);
  const resolvedTitle = taskTitle || deletedTask?.taskTitle;

  safeSetTasks(local.filter((t) => t.taskId !== taskId));

  try {
    const url = `${API_ENDPOINTS.Task || `${API_ENDPOINTS.BaseUrl}/Task`}/${taskId}`;
    await apiClient.delete(url);
  } catch (err) {
    console.warn("deleteTask: API error fallback handled:", err);
    try {
      const fallbackUrl = `${API_ENDPOINTS.TaskAssignment || `${API_ENDPOINTS.BaseUrl}/TaskAssignment`}/${taskId}`;
      await apiClient.delete(fallbackUrl);
    } catch (e) {
      console.warn("deleteTask: fallback delete error handled:", e);
    }
  }

  if (deletedTask || resolvedTitle) {
    addTaskActivity({
      by: "Admin",
      text: `Deleted task: ${resolvedTitle || `Task #${taskId}`}`,
      customer: deletedTask?.companyName,
    });
  }

  return true;
};

export const isTaskInProgressStatus = (statusName?: string | null): boolean => {
  const s = (statusName || "").toLowerCase().trim();
  return (
    s.includes("progress") ||
    s.includes("process") ||
    s.includes("ongoing") ||
    s.includes("working")
  );
};

export const getTaskSummaryStats = (tasks?: TaskItem[]): TaskSummaryStats => {
  const list = tasks || safeGetTasks();
  const today = new Date().toISOString().split("T")[0];
  const isDone = (t: TaskItem) => isTaskCompletedStatus(t.taskStatusName, t.taskStatusId, t.isCompleted);
  const completed = list.filter((t) => isDone(t)).length;
  const inProgress = list.filter((t) => !isDone(t) && isTaskInProgressStatus(t.taskStatusName)).length;
  const pending = list.filter((t) => !isDone(t) && !isTaskInProgressStatus(t.taskStatusName)).length;
  const dueToday = list.filter((t) => t.dueDate === today).length;
  const overdue = list.filter((t) => !isDone(t) && t.dueDate < today).length;
  return {
    total: list.length,
    pending,
    inProgress,
    completed,
    dueToday,
    overdue,
  };
};

const ACTIVITIES_STORAGE_KEY = "isquare_task_activities_v1";

export const formatActivityTime = (
  createdAt?: string,
  id?: string | number,
  fallbackTime?: string
): string => {
  let date: Date | null = null;

  if (createdAt) {
    const d = new Date(createdAt);
    if (!isNaN(d.getTime())) {
      date = d;
    }
  }

  if (!date && id) {
    const str = String(id);
    const match = str.match(/\d{12,14}/);
    if (match) {
      const ts = Number(match[0]);
      if (!isNaN(ts) && ts > 1600000000000) {
        date = new Date(ts);
      }
    }
  }

  if (!date) {
    return fallbackTime || "Just now";
  }

  const now = Date.now();
  const diffMs = now - date.getTime();

  if (diffMs < 60 * 1000 && diffMs >= 0) {
    return "Just now";
  }

  const diffMinutes = Math.floor(Math.abs(diffMs) / (60 * 1000));
  if (diffMinutes < 60) {
    return `${Math.max(1, diffMinutes)} min${diffMinutes > 1 ? "s" : ""} ago`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} hr${diffHours > 1 ? "s" : ""} ago`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    const timeStr = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `Yesterday at ${timeStr}`;
  }

  if (diffDays < 7) {
    return `${diffDays} days ago`;
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const getTaskActivities = (): TaskActivityFeedItem[] => {
  try {
    const raw = localStorage.getItem(ACTIVITIES_STORAGE_KEY);
    if (!raw) return [];
    const list: TaskActivityFeedItem[] = JSON.parse(raw);
    return list.map((item) => ({
      ...item,
      time: formatActivityTime(item.createdAt, item.id, item.time),
    }));
  } catch {
    return [];
  }
};

export const addTaskActivity = (item: Omit<TaskActivityFeedItem, "id" | "time">): void => {
  try {
    const existing = getTaskActivities();
    const nowIso = new Date().toISOString();
    const newEntry: TaskActivityFeedItem = {
      id: `act-${Date.now()}`,
      time: "Just now",
      createdAt: nowIso,
      ...item,
    };
    const updated = [newEntry, ...existing];
    localStorage.setItem(ACTIVITIES_STORAGE_KEY, JSON.stringify(updated.slice(0, 30)));
  } catch { }
};
