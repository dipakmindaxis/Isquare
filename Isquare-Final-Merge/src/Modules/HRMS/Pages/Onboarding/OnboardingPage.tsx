import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  ClipboardCheck,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Users,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  deleteOnboarding,
  getAllOnboardings,
  getOnboardingEmailHistory,
  type OnboardingSummaryItem,
} from "./Services/OnboardingService";
import {
  getActiveOnboardingChecklists,
  getEmployeeSelectionList,
  type EmployeeSelectItem,
  type OnboardingChecklistOption,
} from "../../Services/MasterDataService";
import OnboardingModal, { type OnboardingModalMode } from "./OnboardingModal";
import MyOnboardingPage from "./MyOnboardingPage";
import OnboardingChecklistMaster from "../Masters/OnboardingChecklist/OnboardingChecklistMaster";
import ConfirmationModal from "../../../../Components/Common/ConfirmationModal";
import Pagination from "../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";
import { useAuth } from "../../../../hooks/useAuth";

type OnboardingTab = "records" | "checklist-master";

const STATUS_OPTIONS: SearchableOption[] = [
  { value: "All", label: "All Statuses" },
  { value: "Pending", label: "Pending" },
  { value: "In Progress", label: "In Progress" },
  { value: "Completed", label: "Completed" },
  { value: "Cancelled", label: "Cancelled" },
];

const formatDate = (iso: string | null): string => {
  if (!iso) return "-";
  return iso.includes("T") ? iso.split("T")[0] : iso;
};

const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");

  const activeTab: OnboardingTab =
    searchParams.get("tab") === "checklist-master"
      ? "checklist-master"
      : "records";

  const [items, setItems] = useState<OnboardingSummaryItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeSelectItem[]>([]);
  const [checklists, setChecklists] = useState<OnboardingChecklistOption[]>([]);
  const [pendingEmailsCount, setPendingEmailsCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<OnboardingModalMode>("initiate");
  const [selectedItem, setSelectedItem] =
    useState<OnboardingSummaryItem | null>(null);
  const [itemToDelete, setItemToDelete] =
    useState<OnboardingSummaryItem | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const fetchDropdowns = useCallback(async () => {
    if (!isAdminOrHr) return;
    try {
      const [empList, clList] = await Promise.all([
        getEmployeeSelectionList().catch(() => []),
        getActiveOnboardingChecklists().catch(() => []),
      ]);
      setEmployees(empList);
      setChecklists(clList.filter((c) => c.isActive));
    } catch {
      // ignore dropdown fetch errors
    }
  }, [isAdminOrHr]);

  const fetchPendingEmailCount = useCallback(async () => {
    if (!isAdminOrHr) return;
    try {
      const res = await getOnboardingEmailHistory({
        search: "",
        status: "Pending",
        page: 1,
        pageSize: 1,
      });
      setPendingEmailsCount(res.pendingCount);
    } catch {
      setPendingEmailsCount(0);
    }
  }, [isAdminOrHr]);

  const fetchOnboardings = useCallback(async () => {
    if (!isAdminOrHr) return;
    setIsLoading(true);
    try {
      const list = await getAllOnboardings();
      setItems(list);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load onboarding records."
        : "Failed to load onboarding records.";
      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [isAdminOrHr]);

  useEffect(() => {
    if (!isAdminOrHr) return;
    fetchDropdowns();
    fetchOnboardings();
    fetchPendingEmailCount();
  }, [isAdminOrHr, fetchDropdowns, fetchOnboardings, fetchPendingEmailCount]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.employeeName.toLowerCase().includes(q) ||
        item.employeeCode.toLowerCase().includes(q) ||
        (item.departmentName || "").toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q);
      const matchStatus =
        statusFilter === "All" ||
        item.status.trim().toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [items, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const paginatedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  if (!isAdminOrHr) {
    return <MyOnboardingPage />;
  }

  const switchTab = (tab: OnboardingTab) => {
    if (tab === "checklist-master") {
      setSearchParams({ tab: "checklist-master" });
    } else {
      setSearchParams({});
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    try {
      await deleteOnboarding(itemToDelete.id);
      toast.success("Onboarding record deleted successfully.");
      setItemToDelete(null);
      fetchOnboardings();
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to delete onboarding record."
        : "Failed to delete onboarding record.";
      toast.error(msg);
      setItemToDelete(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        {/* Single-Line Header with Heading (Left) & Tabs + Actions (Right) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3 lg:flex-nowrap">
          <h1 className="shrink-0 whitespace-nowrap text-2xl font-bold text-[#153E63]">
            Onboarding
          </h1>

          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
            <div className="flex shrink-0 items-center gap-1.5 mr-1">
              <button
                type="button"
                onClick={() => switchTab("records")}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition cursor-pointer ${
                  activeTab === "records"
                    ? "bg-[#FF7900] text-white shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <Users className="h-4 w-4" />
                <span>Onboarding Records</span>
              </button>
              <button
                type="button"
                onClick={() => switchTab("checklist-master")}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition cursor-pointer ${
                  activeTab === "checklist-master"
                    ? "bg-[#FF7900] text-white shadow-2xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                <ClipboardCheck className="h-4 w-4" />
                <span>Checklist Master</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigate("/hrms/onboarding/email-history")}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
            >
              <Mail className="h-4 w-4 text-[#FF7900]" />
              <span>Email Queue</span>
              {pendingEmailsCount > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-bold text-white">
                  {pendingEmailsCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                fetchOnboardings();
                fetchPendingEmailCount();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Refresh</span>
            </button>

            {activeTab === "records" && (
              <button
                type="button"
                onClick={() => {
                  setModalMode("initiate");
                  setSelectedItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#153E63] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#FF7900] cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Initiate Onboarding</span>
              </button>
            )}
          </div>
        </div>

        {activeTab === "checklist-master" ? (
          <OnboardingChecklistMaster isEmbedded={true} />
        ) : (
          <>
            {/* Filters Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative min-w-[240px] max-w-md flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search employee, code, department..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#FF7900] focus:bg-white"
                />
              </div>

              <div className="w-44">
                <SearchableSelect
                  value={statusFilter}
                  isSearchable={true}
                  isClearable={false}
                  portal={true}
                  minHeight="38px"
                  options={STATUS_OPTIONS}
                  onChange={(val: string | number | null) =>
                    setStatusFilter(val !== null ? String(val) : "All")
                  }
                />
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-none border border-slate-200">
              <table className="w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#FF7900] text-white">
                  <tr>
                    <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                      Sr. No.
                    </th>
                    <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                      Employee
                    </th>
                    <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                      Joining Date
                    </th>
                    <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                      Probation End
                    </th>
                    <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                      Progress
                    </th>
                    <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                      Status
                    </th>
                    <th className="px-3 py-3 text-right text-[13px] font-bold uppercase whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                        Loading onboarding records...
                      </td>
                    </tr>
                  ) : paginatedItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        No onboarding records found.
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((item, idx) => (
                      <tr key={item.id} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-600">
                          {startIdx + idx + 1}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <div className="font-bold text-[#153E63]">
                            {item.employeeName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.employeeCode}
                            {item.departmentName
                              ? ` • ${item.departmentName}`
                              : ""}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                          {formatDate(item.joiningDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                          {formatDate(item.probationEndDate)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full bg-[#FF7900]"
                                style={{ width: `${item.progress}%` }}
                              />
                            </div>
                            <span className="text-xs font-semibold text-slate-700">
                              {item.completedChecklistItems}/
                              {item.totalChecklistItems} ({item.progress}%)
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              item.status.toLowerCase() === "completed"
                                ? "bg-emerald-100 text-emerald-700"
                                : item.status.toLowerCase() === "in progress"
                                  ? "bg-blue-100 text-[#153E63]"
                                  : item.status.toLowerCase() === "cancelled"
                                    ? "bg-rose-100 text-rose-700"
                                    : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {item.status}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setModalMode("view");
                                setSelectedItem(item);
                                setModalOpen(true);
                              }}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                              title="View"
                            >
                              <FaEye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setModalMode("edit");
                                setSelectedItem(item);
                                setModalOpen(true);
                              }}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                              title="Edit"
                            >
                              <FaEdit className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setItemToDelete(item)}
                              className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                              title="Delete"
                            >
                              <FaTrash className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <Pagination
                totalItems={filteredItems.length}
                rowsPerPage={rowsPerPage}
                setRowsPerPage={setRowsPerPage}
                currentPage={safePage}
                setCurrentPage={setCurrentPage}
              />
            </div>
          </>
        )}
      </div>

      <OnboardingModal
        isOpen={modalOpen}
        mode={modalMode}
        selectedItem={selectedItem}
        employees={employees}
        checklists={checklists}
        isAdminOrHr={isAdminOrHr}
        onClose={() => setModalOpen(false)}
        onSuccess={() => {
          setModalOpen(false);
          fetchOnboardings();
          fetchPendingEmailCount();
        }}
      />

      <ConfirmationModal
        isOpen={itemToDelete !== null}
        onClose={() => setItemToDelete(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Onboarding Record"
        message={`Are you sure you want to delete the onboarding record for ${itemToDelete ? itemToDelete.employeeName : "this employee"}?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default OnboardingPage;
