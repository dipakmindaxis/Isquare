import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  getAllOnboardingChecklists,
  updateOnboardingChecklist,
  deleteOnboardingChecklist,
  type OnboardingChecklistItem,
} from "./Services/OnboardingChecklistService";
import OnboardingChecklistModal, {
  type OnboardingModalMode,
} from "./OnboardingChecklistModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import {
  SearchableSelect,
  type SearchableOption,
} from "../../../../../Components/Common/SearchableSelect";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

type StatusFilter = "all" | "active" | "inactive";

interface OnboardingChecklistMasterProps {
  isEmbedded?: boolean;
}

const OnboardingChecklistMaster: React.FC<OnboardingChecklistMasterProps> = ({
  isEmbedded = false,
}) => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("OnboardingChecklistMaster", "CanAdd");
  const canEdit = hasPermission("OnboardingChecklistMaster", "CanEdit");
  const canDelete = hasPermission("OnboardingChecklistMaster", "CanDelete");

  const [items, setItems] = useState<OnboardingChecklistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<OnboardingModalMode>("add");
  const [selectedItem, setSelectedItem] =
    useState<OnboardingChecklistItem | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllOnboardingChecklists(false);
      setItems(data);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to fetch onboarding checklist items."
        : "Failed to fetch onboarding checklist items.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const filteredItems = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      const matchesSearch =
        !term ||
        item.checklistName.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        (item.description ?? "").toLowerCase().includes(term);

      const matchesCategory =
        categoryFilter === "all" || item.category === categoryFilter;

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && item.isActive) ||
        (statusFilter === "inactive" && !item.isActive);

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [items, searchQuery, categoryFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, statusFilter, itemsPerPage]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const handleOpenAdd = () => {
    setSelectedItem(null);
    setModalMode("add");
    setModalOpen(true);
  };

  const handleOpenView = (item: OnboardingChecklistItem) => {
    setSelectedItem(item);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleOpenEdit = (item: OnboardingChecklistItem) => {
    setSelectedItem(item);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleToggleActive = async (item: OnboardingChecklistItem) => {
    try {
      await updateOnboardingChecklist(item.id, {
        checklistName: item.checklistName,
        category: item.category,
        description: item.description,
        isMandatory: item.isMandatory,
        requiresDocument: item.requiresDocument,
        isActive: !item.isActive,
      });
      toast.success(
        `Checklist item "${item.checklistName}" marked as ${
          !item.isActive ? "Active" : "Inactive"
        }.`,
      );
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to update status."
        : "Failed to update status.";
      toast.error(message);
    }
  };

  const handleDeleteRequest = (item: OnboardingChecklistItem) => {
    setSelectedItem(item);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteOnboardingChecklist(selectedItem.id);
      toast.success(`Checklist item "${selectedItem.checklistName}" deleted.`);
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete checklist item."
        : "Failed to delete checklist item.";
      toast.error(message);
    } finally {
      setIsConfirmModalOpen(false);
      setSelectedItem(null);
    }
  };

  return (
    <div
      className={
        isEmbedded
          ? "space-y-4"
          : "min-h-screen space-y-6 bg-[#e4e8e1] p-4 md:p-6"
      }
    >
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {!isEmbedded ? (
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#153E63] text-white shadow-sm">
              <ClipboardCheck size={20} />
            </div>
            <h2 className="border-b-2 border-[#153E63] pb-1 text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#172B4D] inline-block">
              Onboarding Checklist Master
            </h2>
          </div>
        ) : (
          <h3 className="text-lg font-bold text-[#00234a]">
            Checklist Master
          </h3>
        )}

        {canAdd && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(21,62,99,0.18)] transition hover:bg-[#103454] cursor-pointer"
          >
            <Plus size={18} />
            <span>Add Checklist Item</span>
          </button>
        )}
      </div>

      {/* Search & Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search checklist name or category..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="w-52">
              <SearchableSelect
                value={categoryFilter}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="40px"
                options={[
                  { value: "all", label: "All Categories" },
                  ...categories.map(
                    (cat): SearchableOption => ({ value: cat, label: cat }),
                  ),
                ]}
                onChange={(val: string | number | null) =>
                  setCategoryFilter(val !== null ? String(val) : "all")
                }
              />
            </div>

            <div className="w-40">
              <SearchableSelect
                value={statusFilter}
                isSearchable={true}
                isClearable={false}
                portal={true}
                minHeight="40px"
                options={[
                  { value: "all", label: "All Status" },
                  { value: "active", label: "Active" },
                  { value: "inactive", label: "Inactive" },
                ]}
                onChange={(val: string | number | null) =>
                  setStatusFilter(
                    val !== null ? (String(val) as StatusFilter) : "all",
                  )
                }
              />
            </div>
          </div>

          <div className="text-xs font-medium text-slate-500">
            Showing {filteredItems.length} checklist{" "}
            {filteredItems.length === 1 ? "item" : "items"}
          </div>
        </div>
      </div>

      {/* Checklist Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Checklist Name
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Category / Section
                </th>
                <th className="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Mandatory
                </th>
                <th className="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Document Required
                </th>
                <th className="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Status
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="text-center py-12">
                    <Loader2 className="animate-spin inline-block text-[#153E63] mr-2" />{" "}
                    <span className="text-slate-500 font-medium">
                      Loading checklist items...
                    </span>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    No checklist items found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-5 py-4 border-r border-slate-100">
                      <div className="font-semibold text-[#172B4D]">
                        {item.checklistName}
                      </div>
                      {item.description && (
                        <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                          {item.description}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-700 border-r border-slate-100">
                      {item.category}
                    </td>
                    <td className="px-5 py-4 text-center border-r border-slate-100">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.isMandatory
                            ? "bg-blue-50 text-blue-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.isMandatory ? "Yes" : "No"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center border-r border-slate-100">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.requiresDocument
                            ? "bg-amber-50 text-amber-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.requiresDocument ? "Required" : "Optional"}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-center border-r border-slate-100">
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => handleToggleActive(item)}
                          title="Click to toggle status"
                          className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold transition cursor-pointer ${
                            item.isActive
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </button>
                      ) : (
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold ${
                            item.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {item.isActive ? "Active" : "Inactive"}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="flex justify-end items-center gap-3.5">
                        <button
                          type="button"
                          onClick={() => handleOpenView(item)}
                          className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                          title="View"
                        >
                          <FaEye size={16} />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.edit}`}
                            title="Edit"
                          >
                            <FaEdit size={16} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRequest(item)}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.delete}`}
                            title="Delete"
                          >
                            <FaTrash size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {totalPages > 0 && (
          <div className="bg-white border-t border-slate-200 px-6 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-medium text-slate-600">
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-[#153E63]"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
              </select>
            </div>
            <div className="flex items-center gap-4">
              <span>
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => p - 1)}
                  disabled={currentPage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => p + 1)}
                  disabled={currentPage === totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed transition cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <OnboardingChecklistModal
        isOpen={modalOpen}
        mode={modalMode}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchItems}
        item={selectedItem}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Checklist Item"
        message={`Are you sure you want to delete "${selectedItem?.checklistName ?? ""}"?`}
        confirmButtonVariant="danger"
      />
    </div>
  );
};

export default OnboardingChecklistMaster;
