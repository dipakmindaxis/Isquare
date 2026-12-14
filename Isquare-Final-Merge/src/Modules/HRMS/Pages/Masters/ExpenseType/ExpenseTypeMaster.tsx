import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Receipt,
} from "lucide-react";
import { FaEdit, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  getAllExpenseTypes,
  createExpenseType,
  deleteExpenseType,
  type ExpenseTypeItem,
} from "./Services/ExpenseTypeService";
import EditExpenseTypeModal from "./EditExpenseTypeModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

const ExpenseTypeMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("ExpenseType", "CanAdd");
  const canEdit = hasPermission("ExpenseType", "CanEdit");
  const canDelete = hasPermission("ExpenseType", "CanDelete");

  const [items, setItems] = useState<ExpenseTypeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [newName, setNewName] = useState("");

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ExpenseTypeItem | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllExpenseTypes();
      setItems(data);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to fetch expense types."
        : "Failed to fetch expense types.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2 || trimmed.length > 150) {
      toast.error("Expense Type Name must be between 2 and 150 characters.");
      return;
    }

    setIsSaving(true);
    try {
      await createExpenseType({ expenseTypeName: trimmed });
      toast.success("Expense type created successfully!");
      setNewName("");
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to create expense type."
        : "Failed to create expense type.";
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const filteredItems = useMemo(
    () =>
      items.filter((item) =>
        item.expenseTypeName
          .toLowerCase()
          .includes(searchQuery.toLowerCase().trim()),
      ),
    [items, searchQuery],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, itemsPerPage]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const handleEditClick = (item: ExpenseTypeItem) => {
    setSelectedItem(item);
    setIsEditModalOpen(true);
  };

  const handleDeleteRequest = (item: ExpenseTypeItem) => {
    setSelectedItem(item);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteExpenseType(selectedItem.id);
      toast.success(`Expense type "${selectedItem.expenseTypeName}" deleted.`);
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete expense type."
        : "Failed to delete expense type.";
      toast.error(message);
    } finally {
      setIsConfirmModalOpen(false);
      setSelectedItem(null);
    }
  };

  return (
    <div className="min-h-screen space-y-6 bg-[#e4e8e1] p-4 md:p-6">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#153E63] text-white shadow-sm">
            <Receipt size={20} />
          </div>
          <h2 className="border-b-2 border-[#153E63] pb-1 text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#172B4D] inline-block">
            Expense Type Master
          </h2>
        </div>
      </div>

      {/* Add New Expense Type Card */}
      {canAdd && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
          <h3 className="text-lg font-bold text-[#172B4D] mb-4">
            Add New Expense Type
          </h3>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col md:flex-row items-end gap-4"
          >
            <div className="w-full md:w-1/3">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Expense Type Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="e.g., Travel, Lodging, Food"
                maxLength={150}
                required
              />
            </div>
            <div className="w-full md:w-auto">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-6 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(21,62,99,0.18)] transition hover:bg-[#103454] h-[42px] cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  <Plus size={18} />
                )}
                <span>{isSaving ? "Saving..." : "Add"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="flex w-full items-center md:w-auto">
          <label className="mr-2 text-sm font-medium text-slate-600">Search:</label>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by expense type name..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="text-xs font-medium text-slate-500">
          Showing {filteredItems.length} expense{" "}
          {filteredItems.length === 1 ? "type" : "types"}
        </div>
      </div>

      {/* Expense Type Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800] w-20">
                  Sr. No.
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Expense Type Name
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white w-36">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="text-center py-12">
                    <Loader2 className="animate-spin inline-block text-[#153E63] mr-2" />{" "}
                    <span className="text-slate-500 font-medium">
                      Loading expense types...
                    </span>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={3} className="text-center py-12 text-slate-500">
                    No expense types found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item, idx) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-6 py-4 text-slate-500 border-r border-slate-100">
                      {(currentPage - 1) * itemsPerPage + idx + 1}
                    </td>
                    <td className="px-6 py-4 font-semibold text-[#172B4D] border-r border-slate-100">
                      {item.expenseTypeName}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end items-center gap-4">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleEditClick(item)}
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

      {selectedItem && (
        <EditExpenseTypeModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          onSuccess={fetchItems}
          expenseType={selectedItem}
        />
      )}

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Expense Type"
        message={`Are you sure you want to delete "${selectedItem?.expenseTypeName ?? ""}"?`}
        confirmButtonVariant="danger"
      />
    </div>
  );
};

export default ExpenseTypeMaster;
