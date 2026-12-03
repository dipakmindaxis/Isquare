import React, { useState, useMemo, useEffect } from "react";
import {
  Users,
  Layers,
  GitBranch,
  AlertCircle,
  RotateCcw,
  Save,
  Plus,
  Search,
  Edit2,
  Trash2,
  X,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import Select from "react-select";
import {
  getEmployees,
  getDirectors,
  getBdeUsers,
  getSalesCoordinators,
} from "./Services/CustomerMasterDataService";
import {
  getBdeUsersByDirectorId,
  getSalesCoordinatorsByBdeId,
} from "./Services/SalesAssignmentService";
import type {
  BdeUserOption,
  SalesCoordinatorOption,
} from "./Services/SalesAssignmentService";
import type {
  SalesCoordinatorItem,
  DirectorItem,
  EmployeeSelectItem,
  BdeUserItem,
} from "./Types/CustomerTypes";
import {
  getLevels,
  createLevel,
  updateLevel,
  deleteLevel,
} from "./Services/HierarchyLevelService";
import { setEmployeeReporting } from "../../../HRMS/Services/MasterDataService";
import apiClient from "../../../../API/apiClient";
import { API_ENDPOINTS } from "../../../../API/apiConfig";
import {
  type RoleType,
  type HierarchyLevel,
  type AssignmentRecord,
} from "./Services/RoleAssignmentStaticData";

export interface DynamicEmployee {
  id: number;
  name: string;
  code: string;
  role?: string;
  reportingTo?: number;
  reportingToName?: string;
  isActive?: boolean;
}

export interface DynamicDirector {
  id: number;
  name: string;
  code: string;
}

export interface DynamicBdeUser {
  id: number;
  name: string;
  code: string;
  directorId?: number;
  directorName?: string;
  isActive?: boolean;
}

export const ASSIGNMENT_ROLES: RoleType[] = [
];
const customSelectStyles = (hasError: boolean, isDisabled?: boolean) => ({
  control: (base: any, state: any) => ({
    ...base,
    minHeight: "44px",
    borderRadius: "0.5rem",
    borderColor: hasError ? "#ef4444" : state.isFocused ? "#FF7900" : "#d1d5db",
    boxShadow: state.isFocused ? (hasError ? "0 0 0 1px #ef4444" : "0 0 0 1px #FF7900") : "none",
    backgroundColor: isDisabled ? "#f9fafb" : "#ffffff",
    cursor: isDisabled ? "not-allowed" : "pointer",
    opacity: isDisabled ? 0.6 : 1,
    fontSize: "0.875rem",
    "&:hover": {
      borderColor: hasError ? "#ef4444" : "#FF7900",
    },
  }),
  menu: (base: any) => ({
    ...base,
    borderRadius: "0.5rem",
    zIndex: 9999,
  }),
  option: (base: any, state: any) => ({
    ...base,
    fontSize: "0.875rem",
    backgroundColor: state.isSelected ? "#154068" : state.isFocused ? "#eff6ff" : "#ffffff",
    color: state.isSelected ? "#ffffff" : "#1f2937",
    cursor: "pointer",
  }),
  placeholder: (base: any) => ({
    ...base,
    color: "#6b7280",
    fontSize: "0.875rem",
  }),
  singleValue: (base: any) => ({
    ...base,
    color: "#1f2937",
    fontSize: "0.875rem",
  }),
});



export interface SalesAssignmentFormValues {
  directorId?: number | "";
  directorName?: string;
  directorCode?: string;
  bdeUserId?: number | "";
  bdeUserName?: string;
  salesCoordinatorId?: number | "";
  salesCoordinatorName?: string;
  customerOwnerId?: number | "";
  customerOwnerName?: string;
  customerOwnerType?: "Director" | "BDE" | string;
  customerOwnerValue?: string;
  employeeId?: number | "";
  employeeName?: string;
  employeeCode?: string;
  role?: RoleType | string;
  reportingToId?: number | "";
  reportingToName?: string;
}

const DEFAULT_VALUES: SalesAssignmentFormValues = {
  directorId: "",
  directorName: "",
  directorCode: "",
  bdeUserId: "",
  bdeUserName: "",
  salesCoordinatorId: "",
  salesCoordinatorName: "",
  customerOwnerId: "",
  customerOwnerName: "",
  customerOwnerType: "",
  customerOwnerValue: "",
  employeeId: "",
  employeeName: "",
  employeeCode: "",
  role: "",
  reportingToId: "",
  reportingToName: "",
};

export interface SalesAssignmentSectionProps {
  values?: SalesAssignmentFormValues;
  onChange?: (updates: Partial<SalesAssignmentFormValues>) => void;
  disabled?: boolean;
  errors?: Partial<Record<keyof SalesAssignmentFormValues, string>>;
  hideHeader?: boolean;
  standalone?: boolean;
  initialSubTab?: "reporting" | "levels";
}

/**
 * Format employee display name cleanly without duplicating codes
 * e.g. "System Admin (SYS)" with code "SYS" remains "System Admin (SYS)"
 */
const formatEmployeeDisplay = (name: string, code?: string): string => {
  if (!name) return "";
  if (!code || !code.trim()) return name;
  const trimmed = code.trim();
  if (
    name.toLowerCase().includes(`(${trimmed.toLowerCase()})`) ||
    name.toLowerCase().endsWith(trimmed.toLowerCase())
  ) {
    return name;
  }
  return `${name} (${trimmed})`;
};


const SalesAssignmentSection: React.FC<SalesAssignmentSectionProps> = ({
  values: propValues,
  onChange,
  disabled = false,
  errors: propErrors = {},
  hideHeader = false,
  standalone = false,
  initialSubTab = "reporting",
}) => {
  // Support both controlled and standalone usage
  const [internalValues, setInternalValues] = useState<SalesAssignmentFormValues>(DEFAULT_VALUES);
  const values = propValues ?? internalValues;

  const handleValuesUpdate = (updates: Partial<SalesAssignmentFormValues>) => {
    if (onChange) {
      onChange(updates);
    } else {
      setInternalValues((prev) => ({ ...prev, ...updates }));
    }
  };

  // Active sub-tab: "reporting" (Reporting To) or "levels" (Levels)
  const [activeSubTab, setActiveSubTab] = useState<"reporting" | "levels">(initialSubTab);

  // Dynamic API Master Data State
  const [employees, setEmployees] = useState<DynamicEmployee[]>([]);
  const [directors, setDirectors] = useState<DynamicDirector[]>([]);
  const [bdeUsers, setBdeUsers] = useState<DynamicBdeUser[]>([]);
  const [allSalesCoordinators, setAllSalesCoordinators] = useState<SalesCoordinatorItem[]>([]);
  const [isLoadingDynamicData, setIsLoadingDynamicData] = useState<boolean>(true);
  const [isSavingLevel, setIsSavingLevel] = useState<boolean>(false);

  // Levels & Standalone Assignments State
  const [levels, setLevels] = useState<HierarchyLevel[]>([]);
  const [isLoadingLevels, setIsLoadingLevels] = useState<boolean>(true);
  const [assignments, setAssignments] = useState<AssignmentRecord[]>([]);

  // Cascading Selection State
  const [selectedDirectorId, setSelectedDirectorId] = useState<number | "">(() => {
    if (values.directorId) return Number(values.directorId);
    if (values.employeeId && values.role === "Director") return Number(values.employeeId);
    return "";
  });

  const [selectedBdeId, setSelectedBdeId] = useState<number | "">(() => {
    if (values.bdeUserId) return Number(values.bdeUserId);
    if (values.employeeId && values.role === "Sales User") return Number(values.employeeId);
    return "";
  });

  const [selectedSalesPersonId, setSelectedSalesPersonId] = useState<number | "">(() => {
    if (values.salesCoordinatorId) return Number(values.salesCoordinatorId);
    if (values.employeeId && values.role === "Sales Person") return Number(values.employeeId);
    return "";
  });

  const [selectedOwnerValue, setSelectedOwnerValue] = useState<string>(() => {
    if (values.customerOwnerValue) return values.customerOwnerValue;
    if (values.customerOwnerType && values.customerOwnerId) {
      return `${values.customerOwnerType}:${values.customerOwnerId}`;

    }
    if (values.customerOwnerId && values.bdeUserId && Number(values.customerOwnerId) === Number(values.bdeUserId)) {
      return `BDE:${values.bdeUserId}`;
    }
    if (values.customerOwnerId && values.directorId && Number(values.customerOwnerId) === Number(values.directorId)) {
      return `Director:${values.directorId}`;
    }
    if (values.customerOwnerName && values.bdeUserName && values.customerOwnerName.trim().toLowerCase() === values.bdeUserName.trim().toLowerCase()) {
      return `BDE:${values.bdeUserId || values.customerOwnerId}`;
    }
    if (values.customerOwnerName && values.directorName && values.customerOwnerName.trim().toLowerCase() === values.directorName.trim().toLowerCase()) {
      return `Director:${values.directorId || values.customerOwnerId}`;
    } if (false) {
      if (false) {
      }


    }
    return "";
  });

  const [filteredBdes, setFilteredBdes] = useState<BdeUserOption[]>([]);
  const [filteredSalesPersons, setFilteredSalesPersons] = useState<SalesCoordinatorOption[]>([]);
  const [isLoadingBdes, setIsLoadingBdes] = useState<boolean>(false);

  // Validation errors
  const [validationErrors, setValidationErrors] = useState<{
    directorId?: string;
    bdeUserId?: string;
    salesCoordinatorId?: string;
    customerOwnerId?: string;
  }>({});

  // Filter & Search states (for standalone view)
  const [levelSearchText, setLevelSearchText] = useState<string>("");
  const [assignmentSearchText, setAssignmentSearchText] = useState<string>("");
  const [assignmentRoleFilter, setAssignmentRoleFilter] = useState<string>("All");

  // Level Modal States (Add / Edit)
  const [isLevelModalOpen, setIsLevelModalOpen] = useState<boolean>(false);
  const [editingLevelId, setEditingLevelId] = useState<number | null>(null);
  const [levelFormData, setLevelFormData] = useState<{
    levelName: string;
    levelOrder: number | "";
    isActive: boolean;
  }>({
    levelName: "",
    levelOrder: 1,
    isActive: true,
  });

  // Helper: Synchronize cascading selection fields to parent form
  const syncCascadingToParent = (
    dir: { id: number; name: string; code?: string } | null,
    bde: { id: number; name: string; code?: string } | null,
    sp: { id: number; name: string; code?: string } | null,
    owner?: { id: number; name: string; type: "Director" | "BDE"; value: string } | null
  ) => {
    const updates: Partial<SalesAssignmentFormValues> = {
      // 1. Director
      directorId: dir ? dir.id : "",
      directorName: dir ? dir.name : "",
      directorCode: dir ? dir.code || "" : "",

      // 2. BDE User
      bdeUserId: bde ? bde.id : "",
      bdeUserName: bde ? bde.name : "",

      // 3. Sales Person (Coordinator)
      salesCoordinatorId: sp ? sp.id : "",
      salesCoordinatorName: sp ? sp.name : "",

      // Backward compatibility fields
      employeeId: sp ? sp.id : bde ? bde.id : dir ? dir.id : "",
      employeeName: sp ? sp.name : bde ? bde.name : dir ? dir.name : "",
      employeeCode: sp ? sp.code || "" : bde ? bde.code || "" : dir ? dir.code || "" : "",
      role: sp ? "Sales Person" : bde ? "Sales User" : dir ? "Director" : "",
      reportingToId: sp && bde ? bde.id : bde && dir ? dir.id : "",
      reportingToName: sp && bde ? bde.name : bde && dir ? dir.name : "",

      // Customer Owner: selected from chosen Director or BDE User
      customerOwnerId: owner ? owner.id : "",
      customerOwnerName: owner ? owner.name : "",
      customerOwnerType: owner ? owner.type : "",
      customerOwnerValue: owner ? owner.value : "",
    };

    handleValuesUpdate(updates);
  };

  // Helper to load BDE Users strictly assigned to a given Director ID
  const loadBdesForDirector = async (
    dirId: number,
    currentBdes: DynamicBdeUser[],
    _currentEmps: DynamicEmployee[]
  ) => {
    if (!dirId) {
      setFilteredBdes([]);
      return;
    }
    setIsLoadingBdes(true);
    try {
      // 1. Fetch from real backend API (/api/bdeuser/by-director/{dirId})
      const apiBdes = await getBdeUsersByDirectorId(dirId);

      // 2. Filter local dynamic BDE users by directorId
      const localMatches = currentBdes.filter((b) => b.directorId === dirId);

      // Combine unique BDE users strictly mapped to this Director in the database
      const combined: BdeUserOption[] = [...apiBdes];
      localMatches.forEach((item) => {
        if (!combined.some((b) => b.id === item.id)) {
          combined.push({
            id: item.id,
            name: item.name,
            value: item.name,
            code: item.code || "",
            directorId: dirId,
            isActive: true,
          });
        }
      });

      // Strictly set only the database-mapped BDE users
      setFilteredBdes(combined);
    } catch {
      const localMatches = currentBdes.filter((b) => b.directorId === dirId);
      setFilteredBdes(
        localMatches.map((item) => ({
          id: item.id,
          name: item.name,
          value: item.name,
          code: item.code || "",
          directorId: dirId,
          isActive: true,
        }))
      );
    } finally {
      setIsLoadingBdes(false);
    }
  };

  // Helper to load Sales Persons strictly assigned to a given BDE ID
  const loadSalesPersonsForBde = async (
    bdeId: number,
    currentScs: SalesCoordinatorItem[],
    _currentEmps: DynamicEmployee[]
  ) => {
    if (!bdeId) {
      setFilteredSalesPersons([]);
      return;
    }
    try {
      // 1. Fetch from real backend API (/api/sales-coordinator/by-bde/{bdeId})
      const apiScs = await getSalesCoordinatorsByBdeId(bdeId);

      // 2. Filter local dynamic Sales Coordinators by bdeUserId
      const localMatches = currentScs.filter((s) => s.bdeUserId === bdeId);

      // Combine unique Sales Persons strictly mapped to this BDE User in the database
      const combined: SalesCoordinatorOption[] = [...apiScs];
      localMatches.forEach((item) => {
        if (!combined.some((s) => s.salesCoordinatorId === item.salesCoordinatorId)) {
          combined.push({
            salesCoordinatorId: item.salesCoordinatorId,
            salesCoordinatorName: item.salesCoordinatorName,
            salesCoordinatorCode: item.salesCoordinatorCode || "",
            bdeUserId: bdeId,
            isActive: item.isActive !== false,
          });
        }
      });

      // Strictly set only the database-mapped Sales Persons
      setFilteredSalesPersons(combined);
    } catch {
      const localMatches = currentScs.filter((s) => s.bdeUserId === bdeId);
      setFilteredSalesPersons(
        localMatches.map((item) => ({
          salesCoordinatorId: item.salesCoordinatorId,
          salesCoordinatorName: item.salesCoordinatorName,
          salesCoordinatorCode: item.salesCoordinatorCode || "",
          bdeUserId: bdeId,
          isActive: item.isActive !== false,
        }))
      );
    }
  };

  // Fetch real dynamic master data from APIs
  useEffect(() => {
    let isMounted = true;
    const loadDynamicData = async () => {
      setIsLoadingDynamicData(true);
      try {
        const [empData, dirData, bdeData, levelsData, scData] = await Promise.allSettled([
          getEmployees(),
          getDirectors(),
          getBdeUsers(),
          getLevels(),
          getSalesCoordinators(),
        ]);

        if (!isMounted) return;

        // Populate Levels from backend API
        if (
          levelsData.status === "fulfilled" &&
          Array.isArray(levelsData.value)
        ) {
          setLevels(levelsData.value);
        } else {
          setLevels([]);
        }

        let loadedEmps: DynamicEmployee[] = [];
        if (empData.status === "fulfilled" && Array.isArray(empData.value)) {
          loadedEmps = (empData.value as EmployeeSelectItem[]).map((e: EmployeeSelectItem) => ({
            id: Number(e.id || 0),
            name:
              e.fullName ||
              `${e.firstName || ""} ${e.lastName || ""}`.trim() ||
              (e.id ? `Employee #${e.id}` : ""),
            code: e.employeeCode || "",
            role: e.role || e.designation || e.levelName || "",
            reportingTo: Number(e.reportingTo || 0) || undefined,
            reportingToName: e.reportingToName || undefined,
            isActive: (e as any).isActive !== false,
          }));
          setEmployees(loadedEmps);
        }

        // 1. Process Directors: Exclusively from Employee table
        let loadedDirs: DynamicDirector[] = [];
        if (dirData.status === "fulfilled" && Array.isArray(dirData.value) && dirData.value.length > 0) {
          loadedDirs = (dirData.value as DirectorItem[]).map((d: DirectorItem) => ({
            id: Number(d.directorId || 0),
            name: d.directorName || `Director #${d.directorId}`,
            code: d.directorCode || "",
          }));
        } else {
          // Extract employees tagged with Director designation/role/LevelId=1 from Employee table
          loadedDirs = loadedEmps
            .filter((e: DynamicEmployee) => {
              const r = (e.role || "").toLowerCase();
              return r.includes("director");
            })
            .map((e: DynamicEmployee) => ({
              id: e.id,
              name: e.name,
              code: e.code,
            }));
        }
        setDirectors(loadedDirs);

        // 2. Process BDE Users
        let loadedBdes: DynamicBdeUser[] = [];
        if (bdeData.status === "fulfilled" && Array.isArray(bdeData.value)) {
          loadedBdes = (bdeData.value as BdeUserItem[]).map((b: BdeUserItem) => {
            const id = Number(b.id || 0);
            let rawName = b.value || "";
            const code = b.code || "";
            const directorId = Number(
              b.directorEmployeeId || b.directorId || 0
            );
            const directorName = b.directorName || "";

            if (!rawName) {
              const matchedEmp = loadedEmps.find(
                (e) => e.id === id || (code && e.code === code)
              );
              if (matchedEmp) {
                rawName = matchedEmp.name;
              } else {
                rawName = id ? `Sales User #${id}` : "Sales User";
              }
            }

            const matchedEmp = loadedEmps.find(
              (e) => e.id === id || (code && e.code === code)
            );

            return {
              id,
              name: rawName,
              code,
              directorId,
              directorName,
              isActive:
                (b as any).isActive !== false &&
                matchedEmp?.isActive !== false,
            };
          });
        }
        loadedEmps.forEach((e) => {
          const r = (e.role || "").toLowerCase();
          const c = (e.code || "").toLowerCase();
          const isSalesUser =
            !r.includes("director") &&
            !r.replace(/[\s-]+/g, "").includes("coordinator") &&
            (r.includes("sales user") || r.includes("bde") || c.includes("bde"));
          if (
            isSalesUser &&
            !loadedBdes.some((b) => b.id === e.id)
          ) {
            loadedBdes.push({
              id: e.id,
              name: e.name,
              code: e.code,
              directorId: e.reportingTo || 0,
              directorName: e.reportingToName || "",
            });
          }
        });
        // Match any BDEs whose directorId is 0 against employee reporting
        loadedBdes = loadedBdes.map((b) => {
          if (!b.directorId) {
            const matchedEmp = loadedEmps.find((e) => e.id === b.id);
            if (matchedEmp && matchedEmp.reportingTo) {
              return {
                ...b,
                directorId: matchedEmp.reportingTo,
                directorName: b.directorName || matchedEmp.reportingToName || "",
              };
            }
          }
          return b;
        });
        setBdeUsers(loadedBdes);

        // 3. Process Sales Coordinators
        let loadedScs: SalesCoordinatorItem[] = [];
        if (scData.status === "fulfilled" && Array.isArray(scData.value)) {
          loadedScs = scData.value;
        }
        loadedEmps.forEach((e) => {
          const r = (e.role || "").toLowerCase();
          const isCoordinator =
            !r.includes("director") &&
            !r.includes("bde") &&
            !r.includes("sales user") &&
            (r.replace(/[\s-]+/g, "").includes("coordinator") || r.includes("sales person"));
          if (
            isCoordinator &&
            !loadedScs.some((s) => s.salesCoordinatorId === e.id)
          ) {
            loadedScs.push({
              salesCoordinatorId: e.id,
              salesCoordinatorName: e.name,
              salesCoordinatorCode: e.code,
              bdeUserId: e.reportingTo || null,
              bdeUserName: e.reportingToName || null,
              isActive: true,
            });
          }
        });
        loadedScs = loadedScs.map((sc) => {
          if (!sc.bdeUserId) {
            const matchedEmp = loadedEmps.find((e) => e.id === sc.salesCoordinatorId);
            if (matchedEmp && matchedEmp.reportingTo) {
              return {
                ...sc,
                bdeUserId: matchedEmp.reportingTo,
                bdeUserName: sc.bdeUserName || matchedEmp.reportingToName || null,
              };
            }
          }
          return sc;
        });
        setAllSalesCoordinators(loadedScs);

        // Derive database hierarchy assignments directly from loaded records
        const dbAssignments: AssignmentRecord[] = [];
        loadedScs.forEach((sc) => {
          if (sc.bdeUserId) {
            const bde = loadedBdes.find((b) => b.id === sc.bdeUserId);
            const dir = bde?.directorId ? loadedDirs.find((d) => d.id === bde.directorId) : null;
            const scEmp = loadedEmps.find((e) => e.id === sc.salesCoordinatorId);
            const isScActive = sc.isActive !== false && scEmp?.isActive !== false;
            dbAssignments.push({
              id: `sc-${sc.salesCoordinatorId}`,
              employeeId: sc.salesCoordinatorId,
              employeeName: sc.salesCoordinatorName,
              employeeCode: sc.salesCoordinatorCode || "",
              role: "Sales Person",
              reportingToId: sc.bdeUserId,
              reportingToName: bde?.name || `Sales User #${sc.bdeUserId}`,
              reportingToRole: "Sales User",
              directorId: dir?.id || bde?.directorId || null,
              directorName: dir?.name || null,
              directorCode: dir?.code || null,
              bdeUserId: sc.bdeUserId,
              bdeUserName: bde?.name || null,
              salesCoordinatorId: sc.salesCoordinatorId,
              salesCoordinatorName: sc.salesCoordinatorName,
              assignedDate: new Date().toISOString().split("T")[0],
              status: isScActive ? "Active" : "Inactive",
            });
          }
        });
        loadedBdes.forEach((bde) => {
          if (bde.directorId) {
            const dir = loadedDirs.find((d) => d.id === bde.directorId);
            const bdeEmp = loadedEmps.find((e) => e.id === bde.id);
            const isBdeActive = bde.isActive !== false && bdeEmp?.isActive !== false;
            dbAssignments.push({
              id: `bde-${bde.id}`,
              employeeId: bde.id,
              employeeName: bde.name,
              employeeCode: bde.code || "",
              role: "Sales User",
              reportingToId: bde.directorId,
              reportingToName: dir?.name || `Director #${bde.directorId}`,
              reportingToRole: "Director",
              directorId: bde.directorId,
              directorName: dir?.name || null,
              directorCode: dir?.code || null,
              bdeUserId: bde.id,
              bdeUserName: bde.name,
              salesCoordinatorId: null,
              salesCoordinatorName: null,
              assignedDate: new Date().toISOString().split("T")[0],
              status: isBdeActive ? "Active" : "Inactive",
            });
          }
        });
        setAssignments(dbAssignments);
        const initialDirId = Number(values.directorId || (values.role === "Director" ? values.employeeId : 0) || 0);
        const initialBdeId = Number(values.bdeUserId || (values.role === "Sales User" ? values.employeeId : 0) || 0);
        if (initialDirId) {
          loadBdesForDirector(initialDirId, loadedBdes, loadedEmps);
        }
        if (initialBdeId) {
          loadSalesPersonsForBde(initialBdeId, loadedScs, loadedEmps);
        }
      } catch (err) {
        console.error("Error loading sales assignment master data:", err);
      } finally {
        if (isMounted) {
          setIsLoadingDynamicData(false);
          setIsLoadingLevels(false);
        }
      }
    };

    loadDynamicData();
    return () => {
      isMounted = false;
    };
  }, []);

  // Sync state if external values change (e.g., editing customer)
  useEffect(() => {
    if (propValues) {
      if (propValues.directorId) {
        const dirId = Number(propValues.directorId);
        setSelectedDirectorId(dirId);
        if (bdeUsers.length > 0 || employees.length > 0) {
          loadBdesForDirector(dirId, bdeUsers, employees);
        }
      }
      if (propValues.bdeUserId) {
        const bdeId = Number(propValues.bdeUserId);
        setSelectedBdeId(bdeId);
        if (allSalesCoordinators.length > 0 || employees.length > 0) {
          loadSalesPersonsForBde(bdeId, allSalesCoordinators, employees);
        }
      }
      if (propValues.salesCoordinatorId !== undefined) {
        setSelectedSalesPersonId(
          propValues.salesCoordinatorId ? Number(propValues.salesCoordinatorId) : ""
        );
      }
      if (propValues.customerOwnerValue) {
        setSelectedOwnerValue(propValues.customerOwnerValue);
      } else if (propValues.customerOwnerType && propValues.customerOwnerId) {
        setSelectedOwnerValue(`${propValues?.customerOwnerType}:${propValues?.customerOwnerId}`);
      } else if (propValues.customerOwnerId && propValues.bdeUserId && Number(propValues.customerOwnerId) === Number(propValues.bdeUserId)) {
        setSelectedOwnerValue(`BDE:${propValues.bdeUserId}`);
      } else if (propValues.customerOwnerId && propValues.directorId && Number(propValues.customerOwnerId) === Number(propValues.directorId)) {
        setSelectedOwnerValue(`Director:${propValues.directorId}`);
      } else if (propValues.customerOwnerName && propValues.bdeUserName && propValues.customerOwnerName.trim().toLowerCase() === propValues.bdeUserName.trim().toLowerCase()) {
        setSelectedOwnerValue(`BDE:${propValues.bdeUserId || propValues.customerOwnerId}`);
      } else if (propValues.customerOwnerName && propValues.directorName && propValues.customerOwnerName.trim().toLowerCase() === propValues.directorName.trim().toLowerCase()) {
        setSelectedOwnerValue(`Director:${propValues.directorId || propValues.customerOwnerId}`);
      } if (false) {
        setSelectedOwnerValue(`${propValues?.customerOwnerType}:${propValues?.customerOwnerId}`);
      }
    }
  }, [
    propValues?.directorId,
    propValues?.bdeUserId,
    propValues?.salesCoordinatorId,
    propValues?.customerOwnerValue,
    propValues?.customerOwnerType,
    propValues?.customerOwnerId,
  ]);

  // Selected Director Object
  const selectedDirectorObj = useMemo(() => {
    if (!selectedDirectorId) return null;
    return (
      directors.find((d) => d.id === selectedDirectorId) ||
      employees.find((e) => e.id === selectedDirectorId) ||
      (values.directorId && Number(values.directorId) === selectedDirectorId ? { id: selectedDirectorId, name: values.directorName || "", code: values.directorCode || "" } : null) ||
      null
    );
  }, [selectedDirectorId, directors, employees, values.directorId, values.directorName, values.directorCode]);

  // Selected BDE Object
  const selectedBdeObj = useMemo(() => {
    if (!selectedBdeId) return null;
    return (
      filteredBdes.find((b) => b.id === selectedBdeId) ||
      bdeUsers.find((b) => b.id === selectedBdeId) ||
      employees.find((e) => e.id === selectedBdeId) ||
      (selectedDirectorObj && Number(selectedDirectorObj.id) === Number(selectedBdeId)
        ? selectedDirectorObj
        : null) ||
      (values.bdeUserId && Number(values.bdeUserId) === selectedBdeId ? { id: selectedBdeId, name: values.bdeUserName || "", code: (values as any).bdeUserCode || (values as any).bdeCode || "" } : null) ||
      null
    );
  }, [selectedBdeId, filteredBdes, bdeUsers, employees, selectedDirectorObj, values.bdeUserId, values.bdeUserName]);

  // Customer Owner dropdown options: Contains ONLY the selected Director and BDE User
  const customerOwnerOptions = useMemo(() => {
    if (!selectedSalesPersonId) return [];
    const list: Array<{
      value: string;
      label: string;
      id: number;
      name: string;
      type: "Director" | "BDE";
    }> = [];

    if (selectedDirectorObj) {
      list.push({
        value: `Director:${selectedDirectorObj.id}`,
        label: `${formatEmployeeDisplay(selectedDirectorObj.name, selectedDirectorObj.code)} (Director)`,
        id: selectedDirectorObj.id,
        name: selectedDirectorObj.name,
        type: "Director",
      });
    }

    if (selectedBdeObj) {
      list.push({
        value: `BDE:${selectedBdeObj.id}`,
        label: `${formatEmployeeDisplay(selectedBdeObj.name, selectedBdeObj.code)} (Sales User)`,
        id: selectedBdeObj.id,
        name: selectedBdeObj.name,
        type: "BDE",
      });
    }

    return list;
  }, [selectedSalesPersonId, selectedDirectorObj, selectedBdeObj]);

  // 1. Handle Director Change: populates BDE Users under this Director
  // handleDirectorChange replaced by onDirectorSelect

  // 2. Handle BDE Change: populates Sales Persons under this BDE User
  // handleBdeChange replaced by onBdeSelect

  // 3. Handle Sales Person Change: brings up Customer Owner column
  const handleSalesPersonChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const spId = e.target.value ? Number(e.target.value) : "";
    setSelectedSalesPersonId(spId);

    const dir = selectedDirectorObj;
    const bde = selectedBdeObj;
    const sp = spId
      ? allSalesCoordinators.find((s) => s.salesCoordinatorId === spId) ||
      filteredSalesPersons.find((s) => s.salesCoordinatorId === spId) ||
      salesPersonDisplayOptions.find((s) => s.salesCoordinatorId === spId) ||
      null
      : null;

    const currentOwnerOpt =
      spId && selectedOwnerValue
        ? customerOwnerOptions.find((o) => o.value === selectedOwnerValue) || null
        : null;

    if (!currentOwnerOpt) {
      setSelectedOwnerValue("");
    }

    setValidationErrors((prev) => ({
      ...prev,
      salesCoordinatorId: undefined,
      customerOwnerId: undefined,
    }));

    syncCascadingToParent(
      dir,
      bde,
      sp
        ? {
          id: sp.salesCoordinatorId,
          name: (sp as any).salesCoordinatorName || (sp as any).name,
          code: (sp as any).salesCoordinatorCode || (sp as any).code,
        }
        : null,
      currentOwnerOpt
        ? {
          id: currentOwnerOpt.id,
          name: currentOwnerOpt.name,
          type: currentOwnerOpt.type,
          value: currentOwnerOpt.value,
        }
        : null
    );
  };

  // 4. Handle Customer Owner Change: user selects Director or BDE as Customer Owner
  // handleCustomerOwnerChange replaced by onCustomerOwnerSelect

  // Reset Assignment Form
  const handleReset = () => {
    setSelectedDirectorId("");
    setSelectedBdeId("");
    setSelectedSalesPersonId("");
    setSelectedOwnerValue("");
    setFilteredBdes([]);
    setFilteredSalesPersons([]);
    setValidationErrors({});
    syncCascadingToParent(null, null, null, null);
  };

  // Standalone mode Save Assignment
  const handleSaveAssignment = async () => {
    const errors: { directorId?: string; bdeUserId?: string; salesCoordinatorId?: string } = {};

    if (!selectedDirectorId) {
      errors.directorId = "Please select a Director.";
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      const firstError = Object.values(errors)[0];
      toast.error(firstError || "Please fill in all required fields.");
      return;
    }

    const dir =
      directors.find((d) => d.id === selectedDirectorId) ||
      employees.find((e) => e.id === selectedDirectorId);
    const bde =
      filteredBdes.find((b) => b.id === selectedBdeId) ||
      bdeUsers.find((b) => b.id === selectedBdeId);
    const sp =
      filteredSalesPersons.find((s) => s.salesCoordinatorId === selectedSalesPersonId) ||
      allSalesCoordinators.find((s) => s.salesCoordinatorId === selectedSalesPersonId);

    const chosenPerson = sp || bde || dir;
    if (!chosenPerson) return;

    const newAssignment: AssignmentRecord = {
      id: `asg-${Date.now()}`,
      employeeId:
        (chosenPerson as any).salesCoordinatorId ||
        (chosenPerson as any).id ||
        Number(selectedDirectorId),
      employeeName:
        (chosenPerson as any).salesCoordinatorName ||
        (chosenPerson as any).name ||
        dir?.name ||
        "",
      employeeCode:
        (chosenPerson as any).salesCoordinatorCode ||
        (chosenPerson as any).code ||
        dir?.code ||
        "",
      role: sp ? "Sales Person" : bde ? "Sales User" : "Director",
      reportingToId: sp && bde ? bde.id : bde && dir ? dir.id : null,
      reportingToName: sp && bde ? bde.name : bde && dir ? dir.name : null,
      reportingToRole: sp ? "Sales User" : bde ? "Director" : null,
      directorId: selectedDirectorId ? Number(selectedDirectorId) : null,
      directorName: dir ? dir.name : null,
      directorCode: dir ? dir.code || null : null,
      bdeUserId: selectedBdeId ? Number(selectedBdeId) : null,
      bdeUserName: bde ? bde.name : null,
      salesCoordinatorId: selectedSalesPersonId ? Number(selectedSalesPersonId) : null,
      salesCoordinatorName: sp ? (sp as any).salesCoordinatorName || (sp as any).name : null,
      assignedDate: new Date().toISOString().split("T")[0],
      status:
        (sp as any)?.isActive === false ||
        (bde as any)?.isActive === false ||
        employees.find(
          (e) =>
            e.id ===
            Number(
              (chosenPerson as any).salesCoordinatorId ||
                (chosenPerson as any).id ||
                selectedDirectorId
            )
        )?.isActive === false
          ? "Inactive"
          : "Active",
    };

    setAssignments((prev) => {
      const filtered = prev.filter(
        (a) =>
          !(
            a.directorId === newAssignment.directorId &&
            a.bdeUserId === newAssignment.bdeUserId &&
            a.salesCoordinatorId === newAssignment.salesCoordinatorId
          )
      );
      const updated = [newAssignment, ...filtered];
      return updated;
    });

    try {
      if (selectedBdeId && selectedDirectorId) {
        await apiClient.put(`${API_ENDPOINTS.BdeUsers}/${selectedBdeId}`, {
          directorEmployeeId: Number(selectedDirectorId),
          value: bde?.name || "",
          code: bde?.code || "",
          isActive: true,
        });
        setEmployeeReporting(Number(selectedBdeId), Number(selectedDirectorId)).catch(() => { });
      }
      if (selectedSalesPersonId && selectedBdeId) {
        await apiClient.put(
          `${API_ENDPOINTS.SalesCoordinator || `${API_ENDPOINTS.BaseUrl}/sales-coordinator`}/${selectedSalesPersonId}`,
          {
            bdeUserId: Number(selectedBdeId),
            salesCoordinatorName: (sp as any)?.salesCoordinatorName || (sp as any)?.name || "",
            salesCoordinatorCode: (sp as any)?.salesCoordinatorCode || (sp as any)?.code || "",
            isActive: true,
          }
        );
        setEmployeeReporting(Number(selectedSalesPersonId), Number(selectedBdeId)).catch(() => { });
      }
      toast.success(`Hierarchy assignment saved to database successfully.`);
    } catch (saveErr) {
      console.warn("Hierarchy assignment saved locally, backend warning:", saveErr);
      toast.success(`Hierarchy assignment saved successfully.`);
    }

    syncCascadingToParent(
      dir || null,
      bde || null,
      sp
        ? {
          id: sp.salesCoordinatorId,
          name: (sp as any).salesCoordinatorName || (sp as any).name,
          code: (sp as any).salesCoordinatorCode || (sp as any).code,
        }
        : null
    );
  };

  // Standalone mode: Delete Assignment
  const handleDeleteAssignment = async (assignmentId: string, employeeName: string) => {
    const asg = assignments.find((a) => a.id === assignmentId);
    if (asg) {
      try {
        if (asg.id.startsWith("bde-") || asg.role === "Sales User") {
          await apiClient.put(`${API_ENDPOINTS.BdeUsers}/${asg.employeeId}`, {
            directorEmployeeId: null,
            value: asg.employeeName,
            code: asg.employeeCode,
            isActive: true,
          });
        } else if (asg.id.startsWith("sc-") || asg.role === "Sales Person") {
          await apiClient.put(
            `${API_ENDPOINTS.SalesCoordinator || `${API_ENDPOINTS.BaseUrl}/sales-coordinator`}/${asg.employeeId}`,
            {
              bdeUserId: null,
              salesCoordinatorName: asg.employeeName,
              salesCoordinatorCode: asg.employeeCode,
              isActive: true,
            }
          );
        }
      } catch (err) {
        console.warn("Could not unmap assignment in database:", err);
      }
    }
    setAssignments((prev) => {
      const updated = prev.filter((a) => a.id !== assignmentId);
      return updated;
    });
    toast.success(`Assignment for ${employeeName} removed.`);
  };

  // Standalone mode: Edit Assignment in Form
  const handleSelectAssignment = (asg: AssignmentRecord) => {
    const dirId = asg.directorId || (asg.role === "Director" ? asg.employeeId : "");
    const bdeId = asg.bdeUserId || (asg.role === "Sales User" ? asg.employeeId : "");
    const spId = asg.salesCoordinatorId || (asg.role === "Sales Person" ? asg.employeeId : "");

    setSelectedDirectorId(dirId);
    setSelectedBdeId(bdeId);
    setSelectedSalesPersonId(spId);
    setActiveSubTab("reporting");

    if (dirId) {
      loadBdesForDirector(Number(dirId), bdeUsers, employees);
    }
    if (bdeId) {
      loadSalesPersonsForBde(Number(bdeId), allSalesCoordinators, employees);
    }

    const dir = dirId ? directors.find((d) => d.id === Number(dirId)) || null : null;
    const bde = bdeId ? bdeUsers.find((b) => b.id === Number(bdeId)) || null : null;
    const sp = spId
      ? allSalesCoordinators.find((s) => s.salesCoordinatorId === Number(spId)) || null
      : null;

    syncCascadingToParent(
      dir,
      bde,
      sp
        ? {
          id: sp.salesCoordinatorId,
          name: sp.salesCoordinatorName,
          code: sp.salesCoordinatorCode,
        }
        : null
    );
    toast.info(`Loaded assignment details.`);
  };

  // Options for BDE dropdown:
  // Strictly filter by selected Director in customer form mode, and also include the selected Director
  const bdeDisplayOptions = useMemo(() => {
    const withSelectedDirector = (list: typeof bdeUsers) => {
      if (!selectedDirectorObj) return list;
      const alreadyExists = list.some(
        (b) => Number(b.id) === Number(selectedDirectorObj.id)
      );
      if (alreadyExists) return list;
      return [
        {
          id: selectedDirectorObj.id,
          name: selectedDirectorObj.name,
          code: selectedDirectorObj.code,
          directorId: selectedDirectorObj.id,
          directorName: selectedDirectorObj.name,
        },
        ...list,
      ];
    };

    if (standalone) {
      if (selectedDirectorId) {
        if (filteredBdes.length > 0) return withSelectedDirector(filteredBdes);
        const matched = bdeUsers.filter((b) => b.directorId === Number(selectedDirectorId));
        if (matched.length > 0) return withSelectedDirector(matched);
        return withSelectedDirector([]);
      }
      return bdeUsers.length > 0 ? bdeUsers : filteredBdes;
    }

    // In Customer Form: strict cascade (only show BDEs belonging to selected Director + the selected Director)
    if (!selectedDirectorId) return [];
    const baseList =
      filteredBdes.length > 0
        ? filteredBdes
        : bdeUsers.filter((b) => b.directorId === Number(selectedDirectorId));
    return withSelectedDirector(baseList);
  }, [standalone, selectedDirectorId, selectedDirectorObj, filteredBdes, bdeUsers]);

  // Options for Sales Co-ordinator dropdown:
  // Independent of Sales User — displays all active Sales Co-ordinators + the selected Director (without duplicates)
  const salesPersonDisplayOptions = useMemo(() => {
    const baseList = allSalesCoordinators
      .filter((s) => s.isActive !== false)
      .map((s) => ({
        salesCoordinatorId: s.salesCoordinatorId,
        salesCoordinatorName: s.salesCoordinatorName,
        salesCoordinatorCode: s.salesCoordinatorCode || "",
        bdeUserId: s.bdeUserId || 0,
        isActive: s.isActive !== false,
      }));

    if (selectedDirectorObj) {
      const alreadyExists = baseList.some(
        (s) => Number(s.salesCoordinatorId) === Number(selectedDirectorObj.id)
      );
      if (!alreadyExists) {
        return [
          {
            salesCoordinatorId: selectedDirectorObj.id,
            salesCoordinatorName: selectedDirectorObj.name,
            salesCoordinatorCode: selectedDirectorObj.code || "",
            bdeUserId: 0,
            isActive: true,
          },
          ...baseList,
        ];
      }
    }

    return baseList;
  }, [allSalesCoordinators, selectedDirectorObj]);

  const getSalesPersonOptionLabel = (sp: {
    salesCoordinatorId: number;
    salesCoordinatorName: string;
    salesCoordinatorCode?: string;
    bdeUserId?: number | null;
  }) => {
    return formatEmployeeDisplay(sp.salesCoordinatorName, sp.salesCoordinatorCode);
  };

  const selectedSalesPersonOpt = useMemo(() => {
    if (!selectedSalesPersonId) return null;
    const matched = salesPersonDisplayOptions.find(
      (sp) => String(sp.salesCoordinatorId) === String(selectedSalesPersonId)
    );
    if (matched) {
      return {
        value: matched.salesCoordinatorId,
        label: getSalesPersonOptionLabel(matched),
      };
    }
    if (values.salesCoordinatorName) {
      return {
        value: Number(selectedSalesPersonId),
        label: values.salesCoordinatorName,
      };
    }
    return null;
  }, [selectedSalesPersonId, salesPersonDisplayOptions, values.salesCoordinatorName]);

  // Searchable Select Options for Required Fields
  const directorSelectOptions = useMemo(() => {
    const list = directors.length > 0
      ? directors
      : employees.filter((e) => (e.role || "").toLowerCase().includes("director"));
    return list.map((dir) => ({
      value: dir.id,
      label: formatEmployeeDisplay(dir.name, dir.code),
    }));
  }, [directors, employees]);

  const selectedDirectorOpt = directorSelectOptions.find((d) => d.value === selectedDirectorId) || null;

  const bdeSelectOptions = useMemo(() => {
    return bdeDisplayOptions.map((b) => ({
      value: b.id,
      label: formatEmployeeDisplay(b.name, b.code),
    }));
  }, [bdeDisplayOptions]);

  const selectedBdeOpt = bdeSelectOptions.find((b) => b.value === selectedBdeId) || null;

  const selectedOwnerOpt = customerOwnerOptions.find((o) => o.value === selectedOwnerValue) || null;

  const getPreservedSalesCoordinator = () => {
    if (!selectedSalesPersonId) return null;
    const matched =
      allSalesCoordinators.find(
        (s) => s.salesCoordinatorId === Number(selectedSalesPersonId)
      ) ||
      filteredSalesPersons.find(
        (s) => s.salesCoordinatorId === Number(selectedSalesPersonId)
      ) ||
      salesPersonDisplayOptions.find(
        (s) => s.salesCoordinatorId === Number(selectedSalesPersonId)
      );
    if (matched) {
      return {
        id: matched.salesCoordinatorId,
        name: (matched as any).salesCoordinatorName || (matched as any).name,
        code: (matched as any).salesCoordinatorCode || (matched as any).code,
      };
    }
    if (values.salesCoordinatorName) {
      return {
        id: Number(selectedSalesPersonId),
        name: values.salesCoordinatorName,
        code: "",
      };
    }
    return null;
  };

  const onDirectorSelect = (opt: { value: number; label: string } | null) => {
    const dirId = opt?.value ? Number(opt.value) : "";
    setSelectedDirectorId(dirId);
    setSelectedBdeId("");
    setSelectedOwnerValue("");

    setValidationErrors((prev) => ({
      ...prev,
      directorId: undefined,
      bdeUserId: undefined,
      salesCoordinatorId: undefined,
      customerOwnerId: undefined,
    }));

    const dir = dirId
      ? directors.find((d) => d.id === dirId) ||
      employees.find((e) => e.id === dirId) ||
      null
      : null;

    // If the previously selected Sales Coordinator was only the previous Director (not in master coordinator list), reset it
    const existingMasterSc = selectedSalesPersonId
      ? allSalesCoordinators.find(
          (s) => s.salesCoordinatorId === Number(selectedSalesPersonId)
        )
      : null;
    const nextPreservedSc =
      dir && existingMasterSc
        ? getPreservedSalesCoordinator()
        : dir && selectedSalesPersonId && Number(selectedSalesPersonId) === Number(dir.id)
          ? { id: dir.id, name: dir.name, code: dir.code }
          : null;
    if (!nextPreservedSc && selectedSalesPersonId) {
      setSelectedSalesPersonId("");
    }

    syncCascadingToParent(dir, null, nextPreservedSc, null);

    if (dirId) {
      loadBdesForDirector(dirId, bdeUsers, employees);
    } else {
      setFilteredBdes([]);
    }
  };

  const onBdeSelect = (opt: { value: number; label: string } | null) => {
    const bdeId = opt?.value ? Number(opt.value) : "";
    setSelectedBdeId(bdeId);

    setValidationErrors((prev) => ({
      ...prev,
      bdeUserId: undefined,
      salesCoordinatorId: undefined,
      customerOwnerId: undefined,
    }));

    const dir = selectedDirectorObj;
    const bde = bdeId
      ? filteredBdes.find((b) => b.id === bdeId) ||
      bdeUsers.find((b) => b.id === bdeId) ||
      employees.find((e) => e.id === bdeId) ||
      (dir && Number(dir.id) === Number(bdeId) ? dir : null) ||
      null
      : null;

    const preservedOwner =
      selectedOwnerValue && dir && selectedOwnerValue === `Director:${dir.id}`
        ? {
          id: dir.id,
          name: dir.name,
          type: "Director" as const,
          value: selectedOwnerValue,
        }
        : null;
    if (!preservedOwner) {
      setSelectedOwnerValue("");
    }

    syncCascadingToParent(dir, bde, getPreservedSalesCoordinator(), preservedOwner);
  };

  const onCustomerOwnerSelect = (opt: { value: string; label: string } | null) => {
    const val = opt?.value || "";
    setSelectedOwnerValue(val);
    setValidationErrors((prev) => ({ ...prev, customerOwnerId: undefined }));

    const dir = selectedDirectorObj;
    const bde = selectedBdeObj;
    const sp = selectedSalesPersonId
      ? filteredSalesPersons.find((s) => s.salesCoordinatorId === selectedSalesPersonId) ||
      allSalesCoordinators.find((s) => s.salesCoordinatorId === selectedSalesPersonId) ||
      salesPersonDisplayOptions.find((s) => s.salesCoordinatorId === selectedSalesPersonId) ||
      null
      : null;

    if (!val) {
      syncCascadingToParent(
        dir,
        bde,
        sp
          ? {
            id: sp.salesCoordinatorId,
            name: (sp as any).salesCoordinatorName || (sp as any).name,
            code: (sp as any).salesCoordinatorCode || (sp as any).code,
          }
          : null,
        null
      );
      return;
    }

    const matchedOption = customerOwnerOptions.find((o) => o.value === val);
    syncCascadingToParent(
      dir,
      bde,
      sp
        ? {
          id: sp.salesCoordinatorId,
          name: (sp as any).salesCoordinatorName || (sp as any).name,
          code: (sp as any).salesCoordinatorCode || (sp as any).code,
        }
        : null,
      matchedOption
        ? {
          id: matchedOption.id,
          name: matchedOption.name,
          type: matchedOption.type,
          value: matchedOption.value,
        }
        : null
    );
  };


  // Level Modal Handlers
  const handleOpenAddLevel = () => {
    setEditingLevelId(null);
    setLevelFormData({
      levelName: "",
      levelOrder: levels.length + 1,
      isActive: true,
    });
    setIsLevelModalOpen(true);
  };

  const handleOpenEditLevel = (lvl: HierarchyLevel) => {
    setEditingLevelId(lvl.id);
    setLevelFormData({
      levelName: lvl.levelName,
      levelOrder: lvl.levelOrder,
      isActive: lvl.isActive,
    });
    setIsLevelModalOpen(true);
  };

  const handleDeleteLevel = async (id: number, levelName: string) => {
    try {
      await deleteLevel(id);
      setLevels((prev) => prev.filter((l) => l.id !== id));
      toast.success(`Level "${levelName}" deleted successfully.`);
    } catch (err) {
      console.error("Error deleting level:", err);
      toast.error(`Failed to delete level "${levelName}".`);
    }
  };

  const handleSaveLevel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!levelFormData.levelName.trim()) {
      toast.error("Please enter a level name.");
      return;
    }

    const orderNum = Number(levelFormData.levelOrder) || levels.length + 1;
    setIsSavingLevel(true);

    try {
      if (editingLevelId) {
        await updateLevel(editingLevelId, {
          levelName: levelFormData.levelName.trim(),
          levelOrder: orderNum,
          isActive: levelFormData.isActive,
        });
        setLevels((prev) =>
          prev.map((lvl) =>
            lvl.id === editingLevelId
              ? {
                ...lvl,
                levelName: levelFormData.levelName.trim(),
                levelOrder: orderNum,
                isActive: levelFormData.isActive,
              }
              : lvl
          )
        );
        toast.success("Level updated successfully.");
      } else {
        const created = await createLevel({
          levelName: levelFormData.levelName.trim(),
          levelOrder: orderNum,
          isActive: levelFormData.isActive,
        });
        setLevels((prev) => [...prev, created]);
        toast.success("Level created successfully.");
      }
      setIsLevelModalOpen(false);
    } catch (err) {
      console.error("Error saving level:", err);
      toast.error("Failed to save level. Please try again.");
    } finally {
      setIsSavingLevel(false);
    }
  };

  // Filtered levels for search
  const filteredLevels = useMemo(() => {
    if (!levelSearchText.trim()) return levels;
    return levels.filter((lvl) =>
      lvl.levelName.toLowerCase().includes(levelSearchText.toLowerCase())
    );
  }, [levels, levelSearchText]);

  // Filtered assignments for search
  const filteredAssignments = useMemo(() => {
    return assignments.filter((asg) => {
      const matchesSearch =
        asg.employeeName.toLowerCase().includes(assignmentSearchText.toLowerCase()) ||
        asg.employeeCode.toLowerCase().includes(assignmentSearchText.toLowerCase());

      const matchesRole =
        assignmentRoleFilter === "All" || asg.role === assignmentRoleFilter;

      return matchesSearch && matchesRole;
    });
  }, [assignments, assignmentSearchText, assignmentRoleFilter]);

  return (
    <div
      className={
        standalone
          ? "bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden"
          : "space-y-4"
      }
    >
      {/* 1. Header (Rendered on standalone page matching user reference images) */}
      {(!hideHeader || standalone) && (
        <div className="p-5 md:p-6 pb-0 border-b border-gray-100">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 bg-orange-50 border border-[#FF7900]/30 text-[#FF7900] rounded-xl flex items-center justify-center shrink-0 shadow-xs">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">
                  Hierarchy Management
                </h1>
              </div>
            </div>
          </div>

          {/* Tab Navigation: Levels | Reporting To */}
          <div className="flex items-center gap-2 pt-2 border-b border-gray-200">
            <button
              type="button"
              onClick={() => setActiveSubTab("levels")}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${activeSubTab === "levels"
                ? "border-[#FF7900] text-[#FF7900] bg-orange-50/50 rounded-t-lg"
                : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                }`}
            >
              <Layers className="w-4 h-4 text-[#FF7900]" />
              <span>Levels</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab("reporting")}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-all cursor-pointer ${activeSubTab === "reporting"
                ? "border-[#FF7900] text-[#FF7900] bg-orange-50/50 rounded-t-lg"
                : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                }`}
            >
              <GitBranch className="w-4 h-4 text-[#FF7900]" />
              <span>Reporting To</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. TAB CONTENT: REPORTING TO */}
      {activeSubTab === "reporting" && (
        <div className={standalone ? "p-5 md:p-6 space-y-6" : "space-y-4"}>
          <div className="bg-white rounded-xl border border-gray-200 p-5 md:p-6 shadow-xs space-y-6">
            {/* Dynamic Grid: 4 columns if Sales Person is selected, otherwise 3 columns */}
            <div
              className={`grid grid-cols-1 ${selectedSalesPersonId ? "md:grid-cols-4" : "md:grid-cols-3"
                } gap-x-8 gap-y-6 transition-all duration-200`}
            >
              {/* FIELD 1: Select Director */}
              <div>
                <label
                  htmlFor="role_assignment_director_select"
                  className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block"
                >
                  Select Director <span className="text-red-500">*</span>
                </label>
                <Select
                  id="role_assignment_director_select"
                  value={selectedDirectorOpt}
                  onChange={onDirectorSelect}
                  options={directorSelectOptions}
                  isDisabled={disabled || isLoadingDynamicData}
                  isSearchable
                  isClearable
                  placeholder={isLoadingDynamicData ? "Loading directors..." : "-- Search & Select Director --"}
                  styles={customSelectStyles(Boolean(validationErrors.directorId || propErrors.directorId), disabled || isLoadingDynamicData)}
                />
                {validationErrors.directorId && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle size={12} /> {validationErrors.directorId}
                  </p>
                )}
              </div>

              {/* FIELD 2: Select BDE User (Cascade from Director) */}
              <div>
                <label
                  htmlFor="role_assignment_bde_select"
                  className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block"
                >
                  Select Sales User <span className="text-red-500">*</span>
                </label>
                <Select
                  id="role_assignment_bde_select"
                  value={selectedBdeOpt}
                  onChange={onBdeSelect}
                  options={bdeSelectOptions}
                  isDisabled={disabled || isLoadingDynamicData || isLoadingBdes || (!standalone && !selectedDirectorId)}
                  isSearchable
                  isClearable
                  placeholder={
                    isLoadingBdes
                      ? "Loading Sales Users..."
                      : !selectedDirectorId && !standalone
                        ? "-- Select Director first --"
                        : standalone
                          ? "-- Search & Select Sales User --"
                          : bdeSelectOptions.length === 0
                            ? "-- No Sales Users available --"
                            : "-- Search & Select Sales User --"
                  }
                  styles={customSelectStyles(
                    Boolean(validationErrors.bdeUserId || propErrors.bdeUserId),
                    disabled || isLoadingDynamicData || isLoadingBdes || (!standalone && !selectedDirectorId)
                  )}
                />
                {validationErrors.bdeUserId && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle size={12} /> {validationErrors.bdeUserId}
                  </p>
                )}
                {!standalone && selectedDirectorId && !isLoadingBdes && bdeSelectOptions.length === 0 && (
                  <p className="text-xs text-amber-600 mt-1 font-medium">
                    No Sales Users assigned under this Director.
                  </p>
                )}
              </div>

              {/* FIELD 3: Select Sales Co-ordinator (Independent of Sales User) */}
              <div>
                <label
                  htmlFor="role_assignment_sales_person_select"
                  className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block"
                >
                  Select Sales Co-ordinator
                </label>
                <Select
                  id="role_assignment_sales_person_select"
                  value={selectedSalesPersonOpt}
                  onChange={(opt: any) => {
                    handleSalesPersonChange({
                      target: { value: opt ? String(opt.value) : "" },
                    } as any);
                  }}
                  options={salesPersonDisplayOptions.map((sp) => ({
                    value: sp.salesCoordinatorId,
                    label: getSalesPersonOptionLabel(sp),
                  }))}
                  isDisabled={disabled || isLoadingDynamicData}
                  isSearchable
                  isClearable
                  placeholder={
                    isLoadingDynamicData
                      ? "Loading Sales Co-ordinators..."
                      : salesPersonDisplayOptions.length === 0
                        ? "-- No Sales Co-ordinators available --"
                        : "-- Search & Select Sales Co-ordinator --"
                  }
                  styles={customSelectStyles(
                    Boolean(validationErrors.salesCoordinatorId || propErrors.salesCoordinatorId),
                    disabled || isLoadingDynamicData
                  )}
                  menuPortalTarget={typeof document !== "undefined" ? document.body : undefined}
                  menuPosition="fixed"
                />
                {validationErrors.salesCoordinatorId && (
                  <p className="text-xs text-red-500 mt-1 flex items-center gap-1 font-medium">
                    <AlertCircle size={12} /> {validationErrors.salesCoordinatorId}
                  </p>
                )}
              </div>

              {/* FIELD 4: Select Customer Owner (Appears after Sales Person is selected) */}
              {selectedSalesPersonId && (
                <div className="animate-in fade-in duration-200">
                  <label
                    htmlFor="role_assignment_customer_owner_select"
                    className="text-[11px] font-extrabold text-gray-500 uppercase mb-1 tracking-widest block"
                  >
                    Select Customer Owner <span className="text-red-500">*</span>
                  </label>
                  <Select
                    id="role_assignment_customer_owner_select"
                    value={selectedOwnerOpt}
                    onChange={onCustomerOwnerSelect}
                    options={customerOwnerOptions}
                    isDisabled={disabled}
                    isSearchable
                    isClearable
                    placeholder="-- Search & Select Customer Owner --"
                    styles={customSelectStyles(Boolean(validationErrors.customerOwnerId || propErrors.customerOwnerId), disabled)}
                  />
                  {validationErrors.customerOwnerId && (
                    <p className="text-xs text-red-500 mt-1 flex items-center gap-1 font-medium">
                      <AlertCircle size={12} /> {validationErrors.customerOwnerId}
                    </p>
                  )}
                </div>
              )}
            </div>
            {/* Action Bar */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={handleReset}
                disabled={disabled}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold transition cursor-pointer shadow-xs disabled:opacity-50"
                title="Clear selection"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>

              {standalone && (
                <button
                  type="button"
                  onClick={handleSaveAssignment}
                  disabled={disabled}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
                >
                  <Save size={14} />
                  <span>Save Assignment</span>
                </button>
              )}
            </div>
          </div>

          {/* Standalone mode: Active Assignments Table */}
          {standalone && (
            <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-gray-50/50">
                <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                  Active Role Assignments
                </h4>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search
                      size={13}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                      type="text"
                      placeholder="Search assignment..."
                      value={assignmentSearchText}
                      onChange={(e) => setAssignmentSearchText(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs border border-gray-300 rounded-lg outline-none focus:border-blue-500 bg-white w-48"
                    />
                  </div>

                  <select
                    value={assignmentRoleFilter}
                    onChange={(e) => setAssignmentRoleFilter(e.target.value)}
                    className="py-1.5 px-2.5 text-xs border border-gray-300 rounded-lg outline-none focus:border-blue-500 bg-white cursor-pointer"
                  >
                    <option value="All">All Roles</option>
                    {ASSIGNMENT_ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">
                  <thead>
                    <tr className="bg-gray-100/75 border-b border-gray-200 text-gray-600 font-semibold uppercase tracking-wider text-[13px]">
                      <th className="py-3 px-4">Sr. No.</th>
                      <th className="py-3 px-4">Director Name</th>
                      <th className="py-3 px-4">Sales User</th>
                      <th className="py-3 px-4">Sales Person</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-700">
                    {filteredAssignments.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-gray-400">
                          {isLoadingDynamicData ? (
                            <div className="flex items-center justify-center gap-2">
                              <Loader2 size={16} className="animate-spin text-blue-600" />
                              <span>Loading assignments...</span>
                            </div>
                          ) : (
                            "No assignments saved yet."
                          )}
                        </td>
                      </tr>
                    ) : (
                      filteredAssignments.map((asg, idx) => (
                        <tr
                          key={asg.id}
                          className={`hover:bg-blue-50/40 transition cursor-pointer ${selectedDirectorId === asg.directorId || selectedSalesPersonId === asg.salesCoordinatorId ? "bg-blue-50/70" : ""
                            }`}
                          onClick={() => handleSelectAssignment(asg)}
                        >
                          <td className="py-3 px-4 font-medium text-gray-500">{idx + 1}</td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-gray-900">{asg.directorName || (asg.role === "Director" ? asg.employeeName : asg.reportingToRole === "Director" ? asg.reportingToName : "-")}</p>
                            {(asg.directorCode || asg.employeeCode) && (
                              <p className="text-[11px] text-gray-500 font-mono">{asg.directorCode || asg.employeeCode}</p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-gray-800">{asg.bdeUserName || (asg.role === "Sales User" ? asg.employeeName : asg.reportingToRole === "Sales User" ? asg.reportingToName : "-") || "-"}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-gray-800">{asg.salesCoordinatorName || (asg.role === "Sales Person" ? asg.employeeName : "-") || "-"}</p>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`font-semibold border px-2 py-0.5 rounded text-[11px] ${
                                asg.status === "Inactive"
                                  ? "text-red-700 bg-red-50 border-red-200"
                                  : "text-emerald-700 bg-emerald-50 border-emerald-200"
                              }`}
                            >
                              {asg.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div
                              className="inline-flex items-center gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => handleSelectAssignment(asg)}
                                className="p-1.5 rounded hover:bg-blue-100 text-[#154068] transition"
                                title="Edit in form"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAssignment(asg.id, asg.employeeName)}
                                className="p-1.5 rounded hover:bg-red-100 text-rose-600 transition"
                                title="Delete Assignment"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. TAB CONTENT: LEVELS (Matching User Reference Image 1) */}
      {activeSubTab === "levels" && (
        <div className={standalone ? "p-5 md:p-6 space-y-6" : "space-y-4"}>
          <div className="bg-white rounded-xl border border-gray-200 shadow-xs p-5 md:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
              <h2 className="border-b-2 border-[#FF7900] pb-2 text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
                Levels
              </h2>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleOpenAddLevel}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#00234a] hover:bg-[#FF7900] text-white font-semibold px-5 py-2.5 transition shadow-[0_10px_18px_rgba(0,35,74,0.18)] cursor-pointer text-sm"
                >
                  <Plus size={18} />
                  <span>Add Level</span>
                </button>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600 font-medium">Search:</span>
                  <input
                    type="text"
                    value={levelSearchText}
                    onChange={(e) => setLevelSearchText(e.target.value)}
                    placeholder="Search levels..."
                    className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs sm:text-sm text-gray-700 outline-none transition focus:border-[#FF7900] shadow-xs w-40 sm:w-56"
                  />
                </div>
              </div>
            </div>

            {/* Levels Table matching reference standard */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-[#FF7900] text-white text-[13px] font-semibold uppercase tracking-wider">
                    <th className="py-3 px-4 border-r border-[#e06800]">Sr. No.</th>
                    <th className="py-3 px-4 border-r border-[#e06800]">Level Name</th>
                    <th className="py-3 px-4 border-r border-[#e06800]">Level Order</th>
                    <th className="py-3 px-4 border-r border-[#e06800]">Status</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 text-gray-800">
                  {isLoadingLevels ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-gray-500">
                        <div className="flex items-center justify-center gap-2">
                          <Loader2 className="w-5 h-5 animate-spin text-[#00234a]" />
                          <span className="text-sm font-medium">Loading levels from database...</span>
                        </div>
                      </td>
                    </tr>
                  ) : filteredLevels.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-gray-500">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Layers className="w-8 h-8 text-gray-300" />
                          <p className="text-sm font-medium text-gray-600">No levels found in database.</p>
                          <p className="text-xs text-gray-400">Click &ldquo;+ Add Level&rdquo; above to create organization hierarchy levels.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredLevels.map((lvl, index) => (
                      <tr key={lvl.id} className="hover:bg-slate-50 transition">
                        <td className="py-3.5 px-4 font-semibold text-gray-700">{index + 1}</td>
                        <td className="py-3.5 px-4 font-bold text-gray-800">{lvl.levelName}</td>
                        <td className="py-3.5 px-4 text-gray-600">{lvl.levelOrder}</td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`font-bold text-xs ${lvl.isActive ? "text-[#16a34a]" : "text-[#dc2626]"
                              }`}
                          >
                            {lvl.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleOpenEditLevel(lvl)}
                              className="text-blue-600 hover:text-blue-800 transition cursor-pointer"
                              title="Edit Level"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteLevel(lvl.id, lvl.levelName)}
                              className="text-rose-600 hover:text-rose-800 transition cursor-pointer"
                              title="Delete Level"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL: Add / Edit Level (Matching User Reference Image 1) */}
      {isLevelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-2xs p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-5 pb-3 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">
                {editingLevelId ? "Edit Level" : "Add Level"}
              </h3>
              <button
                type="button"
                onClick={() => setIsLevelModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveLevel} className="p-5 space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Level Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={levelFormData.levelName}
                  onChange={(e) =>
                    setLevelFormData((prev) => ({ ...prev, levelName: e.target.value }))
                  }
                  placeholder="e.g. DIRECTOR, General Manager"
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Level Order <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={levelFormData.levelOrder}
                  onChange={(e) =>
                    setLevelFormData((prev) => ({
                      ...prev,
                      levelOrder: e.target.value ? Number(e.target.value) : "",
                    }))
                  }
                  className="w-full rounded-lg border border-gray-300 px-3.5 py-2 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="level_active_checkbox"
                  checked={levelFormData.isActive}
                  onChange={(e) =>
                    setLevelFormData((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <label
                  htmlFor="level_active_checkbox"
                  className="text-xs font-bold text-gray-700 cursor-pointer"
                >
                  Active
                </label>
              </div>

              {/* Action Buttons: Cancel and Save Level */}
              <div className="flex items-center justify-center gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsLevelModalOpen(false)}
                  className="px-5 py-2 rounded-lg bg-[#5c6978] hover:bg-[#4b5563] text-white text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingLevel}
                  className="px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
                >
                  {isSavingLevel ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    "Save Level"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesAssignmentSection;
