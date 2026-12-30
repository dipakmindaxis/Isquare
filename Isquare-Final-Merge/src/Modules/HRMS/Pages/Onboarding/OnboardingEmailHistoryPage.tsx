import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { FaEye } from "react-icons/fa";
import { toast } from "sonner";
import {
  getOnboardingEmailHistory,
  type OnboardingEmailHistoryItem,
} from "./Services/OnboardingService";
import OnboardingEmailPreviewModal from "./OnboardingEmailPreviewModal";
import Pagination from "../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../Components/Common/buttonStyles";

const STATUS_OPTIONS: SearchableOption[] = [
  { value: "All", label: "All Statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Sent", label: "Sent" },
  { value: "Failed", label: "Failed" },
];

const formatDateTime = (iso: string | null): string => {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.split("T")[0];
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const OnboardingEmailHistoryPage: React.FC = () => {
  const navigate = useNavigate();

  const [items, setItems] = useState<OnboardingEmailHistoryItem[]>([]);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [sentCount, setSentCount] = useState<number>(0);
  const [failedCount, setFailedCount] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [previewEmailId, setPreviewEmailId] = useState<number | null>(null);

  const fetchHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getOnboardingEmailHistory({
        search: searchQuery.trim(),
        status: statusFilter,
        page: currentPage,
        pageSize: rowsPerPage,
      });
      setItems(Array.isArray(res.items) ? res.items : []);
      setPendingCount(res.pendingCount);
      setSentCount(res.sentCount);
      setFailedCount(res.failedCount);
      setTotalCount(res.totalCount);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load email history."
        : "Failed to load email history.";
      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, statusFilter, currentPage, rowsPerPage]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const startIdx = (currentPage - 1) * rowsPerPage;

  return (
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6">
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/hrms/onboarding")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-[#153E63]">
                Onboarding Completion Emails
              </h1>
              <p className="text-sm text-slate-500">
                Review, edit, and send pending onboarding completion emails
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={fetchHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-700">
                Pending
              </p>
              <p className="text-2xl font-extrabold text-[#153E63]">
                {pendingCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                Sent
              </p>
              <p className="text-2xl font-extrabold text-[#153E63]">
                {sentCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50/70 p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              <XCircle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-rose-700">
                Failed
              </p>
              <p className="text-2xl font-extrabold text-[#153E63]">
                {failedCount}
              </p>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-100 pt-3.5">
          <div className="relative min-w-[240px] max-w-md flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee, code, email, subject..."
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
                  Recipient Email
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase">
                  Subject
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Status
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Created / Sent
                </th>
                <th className="px-3 py-3 text-left text-[13px] font-bold uppercase whitespace-nowrap">
                  Sent By
                </th>
                <th className="px-3 py-3 text-right text-[13px] font-bold uppercase whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <Loader2 className="mx-auto mb-2 h-6 w-6 animate-spin text-[#153E63]" />
                    Loading email history...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <Mail className="mx-auto mb-2 h-7 w-7 text-slate-300" />
                    No onboarding email records found.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-600">
                      {startIdx + idx + 1}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <div className="font-bold text-[#153E63]">
                        {item.employeeName || "-"}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.employeeCode}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                      {item.recipientEmail || "-"}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-medium text-slate-800">
                        {item.emailSubject}
                      </div>
                      {item.errorMessage && (
                        <div className="mt-0.5 line-clamp-1 text-xs text-rose-600">
                          {item.errorMessage}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.emailStatus === "Sent"
                            ? "bg-emerald-100 text-emerald-700"
                            : item.emailStatus === "Failed"
                              ? "bg-rose-100 text-rose-700"
                              : "bg-amber-100 text-amber-700"
                        }`}
                      >
                        {item.emailStatus}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600">
                      <div>C: {formatDateTime(item.createdDate)}</div>
                      {item.sentDate && (
                        <div>S: {formatDateTime(item.sentDate)}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-700">
                      {item.sentByName || "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setPreviewEmailId(item.id)}
                        className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                        title="View / Edit / Send"
                      >
                        <FaEye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <Pagination
            totalItems={totalCount}
            rowsPerPage={rowsPerPage}
            setRowsPerPage={setRowsPerPage}
            currentPage={currentPage}
            setCurrentPage={setCurrentPage}
          />
        </div>
      </div>

      <OnboardingEmailPreviewModal
        isOpen={previewEmailId !== null}
        emailId={previewEmailId}
        onClose={() => setPreviewEmailId(null)}
        onUpdated={fetchHistory}
      />
    </div>
  );
};

export default OnboardingEmailHistoryPage;
