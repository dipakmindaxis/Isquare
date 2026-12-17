import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CheckSquare, CheckCircle2, Paperclip, Flag, History, RefreshCw } from "lucide-react";
import { FaFileExcel, FaPlus } from "react-icons/fa";
import { TasksMaster } from "../SalesActivities/Components/TasksMaster";
import { TaskStatusMaster } from "../Master/TaskStatus/TaskStatusMaster";
import { TaskAttachmentMaster } from "../Master/TaskAttachment/TaskAttachmentMaster";
import { PriorityMaster } from "../Master/Priority/PriorityMaster";
import { TaskHistoryMaster } from "../Master/TaskHistory/TaskHistoryMaster";

export type TaskAssignmentTab = "tasks" | "status" | "attachments" | "priority" | "history";

interface TabConfig {
  id: TaskAssignmentTab;
  label: string;
  icon: React.ReactElement;
}

const TABS: TabConfig[] = [
  {
    id: "tasks",
    label: "Task Assignment",
    icon: <CheckSquare className="w-4 h-4" />,
  },
  {
    id: "status",
    label: "Task Status",
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  {
    id: "attachments",
    label: "Task Attachments",
    icon: <Paperclip className="w-4 h-4" />,
  },
  {
    id: "priority",
    label: "Priority Master",
    icon: <Flag className="w-4 h-4" />,
  },
  {
    id: "history",
    label: "Task History",
    icon: <History className="w-4 h-4" />,
  },
];

export const TaskAssignmentPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryTab = searchParams.get("tab")?.toLowerCase() as
    | TaskAssignmentTab
    | undefined;

  const validTabs: TaskAssignmentTab[] = [
    "tasks",
    "status",
    "attachments",
    "priority",
    "history",
  ];
  const initialTab: TaskAssignmentTab =
    queryTab && validTabs.includes(queryTab) ? queryTab : "tasks";

  const rawTaskId = searchParams.get("taskId");
  const parsedTaskId = rawTaskId ? Number(rawTaskId) : NaN;
  const initialTaskId =
    !Number.isNaN(parsedTaskId) && parsedTaskId > 0 ? parsedTaskId : null;

  const [activeTab, setActiveTab] = useState<TaskAssignmentTab>(initialTab);
  const [tasksRefreshTick, setTasksRefreshTick] = useState<number>(0);
  const [tasksExportTick, setTasksExportTick] = useState<number>(0);
  const [tasksAddTick, setTasksAddTick] = useState<number>(0);
  const [tasksLoading, setTasksLoading] = useState<boolean>(false);

  useEffect(() => {
    if (queryTab && validTabs.includes(queryTab)) {
      setActiveTab(queryTab);
    } else if (initialTaskId) {
      setActiveTab("tasks");
    }
  }, [queryTab, initialTaskId]);

  const handleSelectTab = (tabId: TaskAssignmentTab) => {
    setActiveTab(tabId);
    setSearchParams(tabId === "tasks" ? {} : { tab: tabId });
  };

  const handleInitialTaskHandled = () => {
    if (searchParams.has("taskId")) {
      const next = new URLSearchParams(searchParams);
      next.delete("taskId");
      setSearchParams(next, { replace: true });
    }
  };

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-full space-y-6">
      {/* Page Heading & Top Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
            {TABS.find((t) => t.id === activeTab)?.label || "Task Assignment"}
          </h2>
        </div>
        {activeTab === "tasks" && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTasksRefreshTick((n) => n + 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw size={15} className={tasksLoading ? "animate-spin" : ""} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setTasksExportTick((n) => n + 1)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-sm transition hover:bg-slate-50 cursor-pointer"
            >
              <FaFileExcel className="text-emerald-600 text-sm" />
              <span>Export</span>
            </button>
            <button
              type="button"
              onClick={() => setTasksAddTick((n) => n + 1)}
              className="rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2"
            >
              <FaPlus size={12} />
              <span>Add Task</span>
            </button>
          </div>
        )}
      </div>

      {/* Tab Navigation Below Heading (0 border-radius) */}
      <div className="bg-white rounded-none shadow-xs border border-gray-200 px-4 pt-1 pb-0">
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center gap-2.5 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-all cursor-pointer rounded-none ${isActive
                    ? "border-[#FF7900] text-[#FF7900] font-bold bg-orange-50/50"
                    : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"
                  }`}
              >
                <span className={isActive ? "text-[#FF7900]" : "text-gray-400"}>
                  {tab.icon}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab View */}
      <div className="w-full">
        {activeTab === "tasks" && (
          <TasksMaster
            initialTaskId={initialTaskId}
            onInitialTaskHandled={handleInitialTaskHandled}
            refreshTrigger={tasksRefreshTick}
            exportTrigger={tasksExportTick}
            addTrigger={tasksAddTick}
            onLoadingChange={setTasksLoading}
          />
        )}
        {activeTab === "status" && <TaskStatusMaster isTab={true} />}
        {activeTab === "attachments" && <TaskAttachmentMaster isTab={true} />}
        {activeTab === "priority" && <PriorityMaster isTab={true} />}
        {activeTab === "history" && <TaskHistoryMaster isTab={true} />}
      </div>
    </div>
  );
};

export default TaskAssignmentPage;
