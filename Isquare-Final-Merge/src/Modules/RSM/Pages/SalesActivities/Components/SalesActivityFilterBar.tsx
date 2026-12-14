import { SearchableSelect } from "../../../../../Components/Common/SearchableSelect";
import React from "react";
import { FaSearch } from "react-icons/fa";
import type {
  ActivityType,
  ActivityStatus,
  CustomerOption,
  EmployeeOption,
} from "../Types/SalesActivityTypes";

interface SalesActivityFilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedType: ActivityType | "All";
  onTypeChange: (value: ActivityType | "All") => void;
  selectedStatus: ActivityStatus | "All";
  onStatusChange: (value: ActivityStatus | "All") => void;
  selectedCustomerId: string | "All";
  onCustomerChange: (value: string | "All") => void;
  selectedEmployeeId: string | "All";
  onEmployeeChange: (value: string | "All") => void;
  selectedDirector: string | "All";
  onDirectorChange: (value: string | "All") => void;
  directorOptions: { key: string; name: string }[];
  activityTypes: string[];
  activeTab: "all" | "today" | "upcoming" | "overdue" | "completed";
  onTabChange: (tab: "all" | "today" | "upcoming" | "overdue" | "completed") => void;
  onResetFilters: () => void;
  customers: CustomerOption[];
  employees: EmployeeOption[];
}

export const SalesActivityFilterBar: React.FC<SalesActivityFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedType,
  onTypeChange,
  selectedCustomerId,
  onCustomerChange,
  selectedDirector,
  onDirectorChange,
  directorOptions,
  activityTypes,
  activeTab,
  onTabChange,
  customers,
}) => {

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)] p-4 flex flex-col xl:flex-row justify-between items-stretch xl:items-center gap-3">
      {/* Search Input matching EmployeeMaster */}
      <div className="relative w-full xl:w-64 shrink-0">
        <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search subject, customer, code..."
          className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-slate-50 rounded-xl text-sm text-slate-700 shadow-sm outline-none transition focus:border-[#153E63] focus:bg-white"
        />
      </div>

      {/* Filter Controls matching EmployeeMaster */}
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between sm:justify-end gap-2 w-full xl:w-auto">
        {/* Activity Type Dropdown */}
        <div className="min-w-[145px] max-w-[165px]">
          <SearchableSelect
            value={selectedType}
            onChange={(val) => onTypeChange((val as ActivityType) || "All")}
            options={[
              { value: "All", label: "All Activity Types" },
              ...activityTypes.map((t) => ({ value: t, label: t })),
            ]}
            placeholder="All Activity Types"
            isClearable={false}
            minHeight="34px"
          />
        </div>

        {/* Director Dropdown */}
        <div className="min-w-[135px] max-w-[160px]">
          <SearchableSelect
            value={selectedDirector}
            onChange={(val) => onDirectorChange(String(val || "All"))}
            options={[
              { value: "All", label: "All Directors" },
              ...directorOptions.map((d) => ({ value: d.key, label: d.name })),
            ]}
            placeholder="All Directors"
            isClearable={false}
            minHeight="34px"
          />
        </div>

        {/* Customer Dropdown */}
        <div className="min-w-[145px] max-w-[175px]">
          <SearchableSelect
            value={selectedCustomerId}
            onChange={(val) => onCustomerChange(String(val || "All"))}
            options={[
              { value: "All", label: "All Customers" },
              ...customers.map((c) => ({ value: String(c.id), label: c.name })),
            ]}
            placeholder="All Customers"
            isClearable={false}
            minHeight="34px"
          />
        </div>

        {/* Status Pills matching CustomerMaster exactly */}
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-gray-500 whitespace-nowrap">
            Status:
          </span>
          <div className="flex bg-gray-100 p-1 rounded-lg">
            {(
              [
                { id: "all", label: "All" },
                { id: "today", label: "Due Today" },
                { id: "overdue", label: "Overdue" },
                { id: "completed", label: "Completed" },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onTabChange(st.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-all text-center cursor-pointer ${
                  activeTab === st.id
                    ? "bg-white text-[#153E63] shadow-sm font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SalesActivityFilterBar;

