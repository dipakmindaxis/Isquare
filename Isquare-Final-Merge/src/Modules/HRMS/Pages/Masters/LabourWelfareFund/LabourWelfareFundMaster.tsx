import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Loader2, Plus, Search } from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  deleteLabourWelfareFund,
  getAllLabourWelfareFunds,
  type LabourWelfareFundItem,
} from "./Services/LabourWelfareFundService";
import LabourWelfareFundModal, {
  type LwfModalMode,
} from "./LabourWelfareFundModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import Pagination from "../../../../../Components/Common/Pagination";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";

interface LabourWelfareFundMasterProps {
  isEmbedded?: boolean;
}

const STATUS_OPTIONS: SearchableOption[] = [
  { value: "all", label: "All Status" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const LabourWelfareFundMaster: React.FC<LabourWelfareFundMasterProps> = ({
  isEmbedded = false,
}) => {
  const [items, setItems] = useState<LabourWelfareFundItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<LwfModalMode>("add");
  const [selectedItem, setSelectedItem] =
    useState<LabourWelfareFundItem | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<LabourWelfareFundItem | null>(null);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllLabourWelfareFunds();
      setItems(data);
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to fetch LWF rules."
        : "Failed to fetch LWF rules.";
      toast.error(msg);
      setItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter === "active" && !item.isActive) return false;
      if (statusFilter === "inactive" && item.isActive) return false;
      if (!q) return true;
      return (
        item.stateName.toLowerCase().includes(q) ||
        item.deductionFrequency.toLowerCase().includes(q) ||
        (item.deductionMonth || "").toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * rowsPerPage;
  const pagedItems = useMemo(
    () => filteredItems.slice(startIdx, startIdx + rowsPerPage),
    [filteredItems, startIdx, rowsPerPage],
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLabourWelfareFund(deleteTarget.id);
      toast.success("LWF rule deleted successfully.");
      setDeleteTarget(null);
      fetchItems();
    } catch {
      toast.error("Failed to delete LWF rule.");
      setDeleteTarget(null);
    }
  };

  return (
    <div className={isEmbedded ? "space-y-4" : "space-y-5 p-4 sm:p-6"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative min-w-[220px] max-w-xs flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search state, frequency, month..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
            />
          </div>
          <div className="w-40">
            <SearchableSelect
              value={statusFilter}
              isSearchable={true}
              isClearable={false}
              portal={true}
              minHeight="38px"
              options={STATUS_OPTIONS}
              onChange={(val: string | number | null) =>
                setStatusFilter(val !== null ? String(val) : "all")
              }
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedItem(null);
            setModalMode("add");
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add LWF</span>
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-[#FF7900] text-white">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                Sr. No.
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                State
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                Employee (₹)
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                Employer (₹)
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                Frequency / Month
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                Status
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#153E63]" />
                  Loading LWF rules...
                </td>
              </tr>
            ) : pagedItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-500">
                  No LWF rules found.
                </td>
              </tr>
            ) : (
              pagedItems.map((item, idx) => (
                <tr key={item.id} className="transition hover:bg-slate-50/80">
                  <td className="px-4 py-3 text-slate-600">
                    {startIdx + idx + 1}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    {item.stateName}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    ₹{item.employeeContribution.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    ₹{item.employerContribution.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {item.deductionFrequency}
                    {item.deductionMonth ? ` (${item.deductionMonth})` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-rose-50 text-rose-700"
                      }`}
                    >
                      {item.isActive ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItem(item);
                          setModalMode("view");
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
                          setSelectedItem(item);
                          setModalMode("edit");
                          setModalOpen(true);
                        }}
                        className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                        title="Edit"
                      >
                        <FaEdit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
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

      <LabourWelfareFundModal
        isOpen={modalOpen}
        mode={modalMode}
        item={selectedItem}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchItems}
      />

      <ConfirmationModal
        isOpen={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Delete LWF Rule"
        message={`Are you sure you want to delete the LWF rule for "${deleteTarget ? deleteTarget.stateName : ""}"?`}
        confirmText="Delete"
      />
    </div>
  );
};

export default LabourWelfareFundMaster;
