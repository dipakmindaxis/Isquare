import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Clock,
  CheckCircle2,
  Flag,
} from "lucide-react";
import { FollowUpMaster } from "../FollowUp/FollowUpMaster";
import { ActivityTypeMaster } from "../ActivityType/ActivityTypeMaster";
import { PriorityMaster } from "../Priority/PriorityMaster";

export type FollowUpContactTab =
  | "follow-up"
  | "activity-type"
  | "priority";

interface FollowUpContactUpdatesMasterProps {
  initialTab?: FollowUpContactTab;
}

interface TabConfig {
  id: FollowUpContactTab;
  label: string;
  shortDesc: string;
  icon: React.ReactElement;
}

const TABS: TabConfig[] = [
  {
    id: "follow-up",
    label: "Follow-Up",
    shortDesc: "Automated follow-up cadences, schedule intervals & company reminders",
    icon: <Clock className="w-4 h-4" />,
  },
  {
    id: "activity-type",
    label: "Activity Types",
    shortDesc: "Sales activity outcomes, engagement classifications & result types",
    icon: <CheckCircle2 className="w-4 h-4" />,
  },
  {
    id: "priority",
    label: "Priorities",
    shortDesc: "SLA urgency levels, task escalations & colored priority flags",
    icon: <Flag className="w-4 h-4" />,
  },
];

const TAB_ROUTES: Record<FollowUpContactTab, string> = {
  "follow-up": "/rsm/master/follow-up",
  "activity-type": "/rsm/master/activity-type",
  "priority": "/rsm/master/priority",
};

export const FollowUpContactUpdatesMaster: React.FC<
  FollowUpContactUpdatesMasterProps
> = ({ initialTab }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryTab = searchParams.get("tab")?.toLowerCase() as FollowUpContactTab | undefined;

  const validTabs: FollowUpContactTab[] = [
    "follow-up",
    "activity-type",
    "priority",
  ];

  const [activeTab, setActiveTab] = useState<FollowUpContactTab>(() => {
    if (queryTab && validTabs.includes(queryTab)) return queryTab;
    if (initialTab && validTabs.includes(initialTab)) return initialTab;
    return "follow-up";
  });

  // Sync if initialTab prop changes (e.g. user clicked another item in sidebar)
  useEffect(() => {
    if (initialTab && validTabs.includes(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Sync if query param changes
  useEffect(() => {
    if (queryTab && validTabs.includes(queryTab) && queryTab !== activeTab) {
      setActiveTab(queryTab);
    }
  }, [queryTab]);

  const handleSelectTab = (tabId: FollowUpContactTab) => {
    setActiveTab(tabId);
    navigate(TAB_ROUTES[tabId]);
  };

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-full space-y-6">
      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
            Follow-Up &amp; Contact Updates
          </h2>
        </div>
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
                    ? "border-[#FF7900] text-[#FF7900] font-semibold bg-orange-50/50"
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
        {activeTab === "follow-up" && <FollowUpMaster isTab={true} />}
        {activeTab === "activity-type" && <ActivityTypeMaster isTab={true} />}
        {activeTab === "priority" && <PriorityMaster isTab={true} />}
      </div>
    </div>
  );
};

export default FollowUpContactUpdatesMaster;
