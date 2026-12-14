import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Layers,
  CheckSquare,
  RefreshCw,
  CheckCircle2,
  PieChart,
  Flag,
  Paperclip,
  Upload,
} from "lucide-react";
import { FaPlus } from "react-icons/fa";
import { toast } from "sonner";
import type {
  ActivityStatus,
  ActivitySummaryStats,
  ActivityType,
  CustomerOption,
  EmployeeOption,
  SalesActivity,
} from "./Types/SalesActivityTypes";
import {
  getSalesActivities,
  getActivityById,
  getActivitySummaryStats,
  deleteSalesActivity,
  getCustomerOptions,
  getEmployeeOptions,
  getAllActivityTypes,
} from "./Services/SalesActivityService";
import { SalesActivityStatsCards } from "./Components/SalesActivityStatsCards";
import { SalesActivityFilterBar } from "./Components/SalesActivityFilterBar";
import { SalesActivityTable } from "./Components/SalesActivityTable";
import { AddSalesActivityModal } from "./Components/AddSalesActivityModal";
import { EditSalesActivityModal } from "./Components/EditSalesActivityModal";
import { ViewSalesActivityModal } from "./Components/ViewSalesActivityModal";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import { FollowUpsMaster } from "../Sales/FollowUps/FollowUpsMaster";
import { exportToExcel } from "../../../../Utils/exportToExcel";
import { getCustomers } from "../Customer/Services/CustomerService";
import { getEmployees } from "../Customer/Services/CustomerMasterDataService";
import ActivityTypeMaster from "../Master/ActivityType/ActivityTypeMaster";
import CustomerStatus from "../Master/CustomerStatus/CustomerStatus";
import PriorityMaster from "../Master/Priority/PriorityMaster";
import DocumentTypeMaster from "../Master/DocumentType/DocumentTypeMaster";

export type SalesActivityMasterTab =
  | "all"
  | "followups"
  | "activity-types"
  | "customer-status"
  | "priority"
  | "document-types";

export interface SalesActivitiesProps {
  defaultTab?: SalesActivityMasterTab;
}

export const SalesActivities: React.FC<SalesActivitiesProps> = ({ defaultTab }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlTab = searchParams.get("tab") as SalesActivityMasterTab | null;

  const validTabs: SalesActivityMasterTab[] = useMemo(
    () => [
      "all",
      "followups",
      "activity-types",
      "customer-status",
      "priority",
      "document-types",
    ],
    []
  );

  const resolveTab = useCallback(
    (tabParam: string | null): SalesActivityMasterTab => {
      if (!tabParam) return "all";
      const lower = tabParam.toLowerCase().trim();
      if (lower === "all" || lower === "activities") return "all";
      if (
        lower === "followups" ||
        lower === "follow-up" ||
        lower === "follow-ups" ||
        lower === "followup"
      )
        return "followups";
      if (
        lower === "activity-types" ||
        lower === "activity-type" ||
        lower === "activitytype" ||
        lower === "activity"
      )
        return "activity-types";
      if (
        lower === "customer-status" ||
        lower === "customerstatus" ||
        lower === "status"
      )
        return "customer-status";
      if (lower === "priority" || lower === "priorities")
        return "priority";
      if (
        lower === "document-types" ||
        lower === "document-type" ||
        lower === "documenttype" ||
        lower === "doc-type" ||
        lower === "attachments"
      )
        return "document-types";
      return "all";
    },
    []
  );

  const [mainView, setMainView] = useState<SalesActivityMasterTab>(() => {
    if (urlTab && validTabs.includes(urlTab)) return resolveTab(urlTab);
    if (defaultTab && validTabs.includes(defaultTab)) return defaultTab;
    return "all";
  });

  useEffect(() => {
    if (urlTab) {
      const tabParam = String(urlTab).toLowerCase();
      if (tabParam.includes("task") || tabParam.includes("assignment")) {
        navigate("/rsm/task-assignment", { replace: true });
        return;
      }
      setMainView(resolveTab(urlTab));
    } else if (defaultTab && validTabs.includes(defaultTab)) {
      setMainView(defaultTab);
    }
  }, [urlTab, defaultTab, resolveTab, validTabs, navigate]);

  const handleSwitchMainView = (tab: SalesActivityMasterTab) => {
    setMainView(tab);
    setSearchParams(tab === "all" ? {} : { tab });
  };

  // Data states
  const [activities, setActivities] = useState<SalesActivity[]>([]);
  const [stats, setStats] = useState<ActivitySummaryStats>({
    total: 0,
    dueToday: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
  });
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [customerDirectorMap, setCustomerDirectorMap] = useState<Record<string, string>>({});
  const [employeeDirectorMap, setEmployeeDirectorMap] = useState<Record<string, string>>({});
  const [employeeNameDirectorMap, setEmployeeNameDirectorMap] = useState<Record<string, string>>({});
  const [directorOptions, setDirectorOptions] = useState<{ key: string; name: string }[]>([]);
  const [activityTypeOptions, setActivityTypeOptions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Filter states
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedType, setSelectedType] = useState<ActivityType | "All">("All");
  const [selectedStatus, setSelectedStatus] = useState<ActivityStatus | "All">("All");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | "All">("All");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | "All">("All");
  const [selectedDirector, setSelectedDirector] = useState<string | "All">("All");
  const [activeTab, setActiveTab] = useState<
    "all" | "today" | "upcoming" | "overdue" | "completed"
  >("all");

  // Pagination states
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);

  // Modal states
  const [isAddOpen, setIsAddOpen] = useState<boolean>(false);
  const [isEditOpen, setIsEditOpen] = useState<boolean>(false);
  const [isViewOpen, setIsViewOpen] = useState<boolean>(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState<boolean>(false);
  const [selectedActivity, setSelectedActivity] = useState<SalesActivity | null>(null);

  // Fetch activities and summary stats
  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [actData, statData, custData, empData, fullCustomers, fullEmployees, rawActivityTypes] = await Promise.all([
        getSalesActivities({
          search: searchQuery,
          activityType: selectedType,
          status: selectedStatus,
          customerId: selectedCustomerId,
          assignedEmployeeId: selectedEmployeeId,
          tabFilter: activeTab,
        }),
        getActivitySummaryStats(),
        getCustomerOptions(),
        getEmployeeOptions(),
        getCustomers().catch(() => []),
        getEmployees().catch(() => []),
        getAllActivityTypes().catch(() => []),
      ]);

      const typeNamesMap = new Map<string, string>();
      (Array.isArray(rawActivityTypes) ? rawActivityTypes : []).forEach((t) => {
        if (t.isDeleted || t.isActive === false) return;
        const name = (t.activityName || t.value || "").trim();
        if (name && !typeNamesMap.has(name.toLowerCase())) {
          typeNamesMap.set(name.toLowerCase(), name);
        }
      });
      setActivityTypeOptions(
        Array.from(typeNamesMap.values()).sort((a, b) => a.localeCompare(b))
      );

      setActivities(actData);
      setStats(statData);
      setCustomers(custData);
      setEmployees(empData);

      const cDirMap: Record<string, string> = {};
      fullCustomers.forEach((c) => {
        const cid = String(c.customerId || c.companyId || "");
        if (cid && c.directorName) cDirMap[cid] = c.directorName;
      });
      setCustomerDirectorMap(cDirMap);

      const empById = new Map<number, (typeof fullEmployees)[number]>();
      const dirMap = new Map<string, { key: string; name: string }>();
      fullEmployees.forEach((emp) => {
        empById.set(emp.id, emp);
        if ((emp.designation || "").toLowerCase().includes("director")) {
          const name = (emp.fullName || "").trim();
          if (name) {
            const key = name.toLowerCase();
            if (!dirMap.has(key)) dirMap.set(key, { key, name });
          }
        }
      });
      setDirectorOptions(
        Array.from(dirMap.values()).sort((a, b) => a.name.localeCompare(b.name))
      );

      const eDirMap: Record<string, string> = {};
      const eNameDirMap: Record<string, string> = {};
      fullEmployees.forEach((emp) => {
        const visited = new Set<number>();
        let curr: (typeof fullEmployees)[number] | undefined = emp;
        let resolvedDir = "";
        for (let depth = 0; depth < 10 && curr; depth += 1) {
          if (visited.has(curr.id)) break;
          visited.add(curr.id);
          if ((curr.designation || "").toLowerCase().includes("director")) {
            resolvedDir = (curr.fullName || "").trim();
            break;
          }
          if (curr.reportingTo && empById.has(curr.reportingTo)) {
            curr = empById.get(curr.reportingTo);
          } else {
            if (curr.reportingToName) {
              resolvedDir = curr.reportingToName.trim();
            }
            break;
          }
        }
        if (resolvedDir) {
          eDirMap[String(emp.id)] = resolvedDir;
          const empNameKey = (emp.fullName || "").trim().toLowerCase();
          if (empNameKey) eNameDirMap[empNameKey] = resolvedDir;
        }
      });
      setEmployeeDirectorMap(eDirMap);
      setEmployeeNameDirectorMap(eNameDirMap);
    } catch {
      toast.error("Failed to load sales activities.");
    } finally {
      setIsLoading(false);
    }
  }, [
    searchQuery,
    selectedType,
    selectedStatus,
    selectedCustomerId,
    selectedEmployeeId,
    selectedDirector,
    activeTab,
  ]);

  useEffect(() => {
    if (mainView === "all") {
      loadData();
    }
  }, [mainView, loadData]);

  useEffect(() => {
    const activityIdParam = searchParams.get("activityId");
    if (!activityIdParam) return;

    const targetId = Number(activityIdParam);
    if (!Number.isInteger(targetId) || targetId <= 0) return;

    setMainView("all");

    let cancelled = false;
    getActivityById(String(targetId))
      .then((item) => {
        if (cancelled) return;
        if (item) {
          setSelectedActivity(item);
          setIsViewOpen(true);
        } else {
          toast.error("Sales activity not found or has been deleted.");
        }
      })
      .catch(() => {
        if (!cancelled) {
          toast.error("Sales activity not found or you do not have access.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete("activityId");
          setSearchParams(nextParams, { replace: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams]);

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    selectedType,
    selectedStatus,
    selectedCustomerId,
    selectedEmployeeId,
    selectedDirector,
    activeTab,
  ]);

  const handleTabChange = (
    tab: "all" | "today" | "upcoming" | "overdue" | "completed"
  ) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedType("All");
    setSelectedStatus("All");
    setSelectedCustomerId("All");
    setSelectedEmployeeId("All");
    setSelectedDirector("All");
    setActiveTab("all");
    setCurrentPage(1);
  };

  const handleView = (activity: SalesActivity) => {
    setSelectedActivity(activity);
    setIsViewOpen(true);
  };

  const handleEdit = (activity: SalesActivity) => {
    setSelectedActivity(activity);
    setIsEditOpen(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeleteRequest = (activity: SalesActivity) => {
    setSelectedActivity(activity);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedActivity) return;
    try {
      const { id, activityCode } = selectedActivity;
      // Optimistically remove from state so it immediately disappears
      setActivities((prev) =>
        prev.filter((a) => a.id !== id && (!activityCode || a.activityCode !== activityCode))
      );
      const success = await deleteSalesActivity(id, activityCode);
      if (success) {
        toast.success(
          `Activity ${activityCode || id} deleted successfully.`
        );
        await loadData();
      } else {
        toast.error("Failed to delete sales activity.");
        await loadData();
      }
    } catch {
      toast.error("An error occurred while deleting.");
      await loadData();
    } finally {
      setIsDeleteOpen(false);
      setSelectedActivity(null);
    }
  };

  const resolveActivityDirectorName = useCallback(
    (a: SalesActivity): string => {
      if (a.customerId && customerDirectorMap[String(a.customerId)]) {
        return customerDirectorMap[String(a.customerId)];
      }
      if (a.assignedEmployeeId && employeeDirectorMap[String(a.assignedEmployeeId)]) {
        return employeeDirectorMap[String(a.assignedEmployeeId)];
      }
      const empNameKey = (a.assignedEmployeeName || "").trim().toLowerCase();
      if (empNameKey && employeeNameDirectorMap[empNameKey]) {
        return employeeNameDirectorMap[empNameKey];
      }
      return "-";
    },
    [customerDirectorMap, employeeDirectorMap, employeeNameDirectorMap]
  );

  const filteredActivities = useMemo(() => {
    if (selectedDirector === "All") return activities;
    return activities.filter(
      (a) => resolveActivityDirectorName(a).trim().toLowerCase() === selectedDirector
    );
  }, [activities, selectedDirector, resolveActivityDirectorName]);

  const handleExportClick = () => {
    if (!filteredActivities || filteredActivities.length === 0) {
      toast.info("No activities available to export.");
      return;
    }

    const exportData = filteredActivities.map((a, idx) => ({
      "Sr No": idx + 1,
      "Activity Code": a.activityCode,
      "Activity Type": a.activityType,
      Subject: a.subject,
      Customer: a.customerName,
      "Director Name": resolveActivityDirectorName(a),
      "Contact Person": a.contactPerson,
      "Contact Phone": a.contactPhone || "-",
      "Email ID": a.contactEmail || "-",
      "Assigned Rep": a.assignedEmployeeName,
      Date: a.activityDate,
      Time: a.activityTime,
      Status: a.status,
      "Next Action Date": a.nextActionDate || "-",
      "Next Action Details": a.nextActionDetails || "-",
    }));
    exportToExcel(exportData, "Sales_Activities", "Activities");
    toast.success("Sales activities exported to Excel.");
  };

  const SALES_TABS = [
    {
      id: "all" as const,
      label: "All Activities",
      icon: <Layers size={16} />,
      count: stats.total,
    },
    {
      id: "activity-types" as const,
      label: "Activity Type",
      icon: <CheckCircle2 size={16} />,
    },
    {
      id: "customer-status" as const,
      label: "Customer Status",
      icon: <PieChart size={16} />,
    },
    {
      id: "priority" as const,
      label: "Priority Master",
      icon: <Flag size={16} />,
    },
    {
      id: "document-types" as const,
      label: "Document Types",
      icon: <Paperclip size={16} />,
    },
  ];

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-full space-y-6">
      {/* Unified Master Header Card matching CustomerMaster */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-200 p-5 pb-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-gray-100">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-orange-50 border border-[#FF7900]/30 text-[#FF7900] rounded-xl flex items-center justify-center shrink-0 shadow-xs">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-gray-900">
                Sales Activities
              </h1>
            </div>
          </div>
        </div>

        {/* Tab Navigation: Only Operational Sales Activities Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pt-2">
          {SALES_TABS.map((tab) => {
            const isActive = mainView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchMainView(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-xs sm:text-sm font-medium border-b-2 whitespace-nowrap transition-all cursor-pointer ${isActive
                    ? "border-[#FF7900] text-[#FF7900] font-semibold bg-orange-50/50 rounded-t-lg"
                    : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                  }`}
              >
                <span className={isActive ? "text-[#FF7900]" : "text-gray-400"}>
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
                {typeof tab.count === "number" && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${isActive
                        ? "bg-[#FF7900] text-white"
                        : "bg-gray-100 text-gray-600"
                      }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main View Display */}
      {mainView === "all" && (
        <div>
          {isAddOpen ? (
            <AddSalesActivityModal
              isOpen={isAddOpen}
              onClose={() => setIsAddOpen(false)}
              onSuccess={() => {
                setIsAddOpen(false);
                loadData();
              }}
            />
          ) : isEditOpen && selectedActivity ? (
            <EditSalesActivityModal
              isOpen={isEditOpen}
              isModal={false}
              activity={selectedActivity}
              onClose={() => {
                setIsEditOpen(false);
                setSelectedActivity(null);
              }}
              onSuccess={() => {
                setIsEditOpen(false);
                setSelectedActivity(null);
                loadData();
              }}
            />
          ) : (
            <div className="space-y-6">
              {/* Listing Action Header matching EmployeeMaster */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="border-b-2 border-[#153E63] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#172B4D]">
                    All Activities
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={loadData}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#153E63] shadow-sm transition hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw size={16} className={isLoading ? "animate-spin" : ""} />
                    <span>Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportClick}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#153E63] bg-white px-4 py-2.5 text-sm font-semibold text-[#153E63] transition hover:bg-slate-50 cursor-pointer"
                  >
                    <Upload size={16} />
                    <span>Export</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/rsm/task-assignment")}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#153E63] shadow-sm transition hover:bg-slate-50 cursor-pointer"
                  >
                    <CheckSquare size={16} />
                    <span>Task Assignment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddOpen(true);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="rounded-xl bg-[#153E63] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(21,62,99,0.18)] transition hover:bg-[#103454] cursor-pointer inline-flex items-center gap-2"
                  >
                    <FaPlus size={13} />
                    <span>Record Activity</span>
                  </button>
                </div>
              </div>

              {/* KPI / Summary Cards */}
              <SalesActivityStatsCards
                stats={stats}
                activeTab={activeTab}
                onSelectTab={handleTabChange}
              />

              {/* Filters & Quick Status Tabs */}
              <SalesActivityFilterBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                selectedType={selectedType}
                onTypeChange={setSelectedType}
                selectedStatus={selectedStatus}
                onStatusChange={setSelectedStatus}
                selectedCustomerId={selectedCustomerId}
                onCustomerChange={setSelectedCustomerId}
                selectedEmployeeId={selectedEmployeeId}
                onEmployeeChange={setSelectedEmployeeId}
                selectedDirector={selectedDirector}
                onDirectorChange={setSelectedDirector}
                directorOptions={directorOptions}
                activityTypes={activityTypeOptions}
                activeTab={activeTab}
                onTabChange={handleTabChange}
                onResetFilters={handleResetFilters}
                customers={customers}
                employees={employees}
              />

              {/* Sales Activities Data Table without Related Link */}
              <SalesActivityTable
                activities={filteredActivities}
                isLoading={isLoading}
                currentPage={currentPage}
                itemsPerPage={itemsPerPage}
                onPageChange={setCurrentPage}
                onItemsPerPageChange={setItemsPerPage}
                onView={handleView}
                onEdit={handleEdit}
                onDelete={handleDeleteRequest}
                onAddNew={() => {
                  setIsAddOpen(true);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </div>
          )}

          {/* View Details Modal */}
          <ViewSalesActivityModal
            isOpen={isViewOpen}
            activity={selectedActivity}
            onClose={() => {
              setIsViewOpen(false);
              setSelectedActivity(null);
            }}
            onEdit={(act) => {
              setIsViewOpen(false);
              setSelectedActivity(act);
              setIsEditOpen(true);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />

          {/* Delete Confirmation Modal */}
          <ConfirmationModal
            isOpen={isDeleteOpen}
            onClose={() => {
              setIsDeleteOpen(false);
              setSelectedActivity(null);
            }}
            onConfirm={handleConfirmDelete}
            title="Delete Sales Activity"
            message={`Are you sure you want to delete "${selectedActivity?.subject}" (${selectedActivity?.activityCode})? This action cannot be undone.`}
            confirmButtonVariant="danger"
          />
        </div>
      )}

      {/* Operations & Master Views matching EnquiryMaster layout */}
      {mainView === "followups" && <FollowUpsMaster isTab={true} />}
      {mainView === "activity-types" && <ActivityTypeMaster isTab={true} />}
      {mainView === "customer-status" && <CustomerStatus isTab={true} />}
      {mainView === "priority" && <PriorityMaster isTab={true} />}
      {mainView === "document-types" && <DocumentTypeMaster isTab={true} />}
    </div>
  );
};

export default SalesActivities;
