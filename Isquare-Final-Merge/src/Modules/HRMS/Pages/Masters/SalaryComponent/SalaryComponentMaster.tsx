import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Layers,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  COMPONENT_TYPE_OPTIONS,
  getAllSalaryComponents,
  deleteSalaryComponent,
  type SalaryComponentItem,
} from "./Services/SalaryComponentService";
import SalaryComponentModal, {
  type SalaryComponentModalMode,
} from "./SalaryComponentModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

type TaxableFilter = "all" | "taxable" | "non-taxable";

const SalaryComponentMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("SalaryComponent", "CanAdd");
  const canEdit = hasPermission("SalaryComponent", "CanEdit");
  const canDelete = hasPermission("SalaryComponent", "CanDelete");

  const [items, setItems] = useState<SalaryComponentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<SalaryComponentModalMode>("add");
  const [selectedItem, setSelectedItem] = useState<SalaryComponentItem | null>(
    null,
  );
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [taxableFilter, setTaxableFilter] = useState<TaxableFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllSalaryComponents();
      setItems(data);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to fetch salary components."
        : "Failed to fetch salary components.";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const filteredItems = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      const matchesSearch =
        !term ||
        item.componentName.toLowerCase().includes(term) ||
        item.componentType.toLowerCase().includes(term);

      const matchesType =
        typeFilter === "all" ||
        item.componentType.toLowerCase() === typeFilter.toLowerCase();

      const matchesTaxable =
        taxableFilter === "all" ||
        (taxableFilter === "taxable" && item.isTaxable) ||
        (taxableFilter === "non-taxable" && !item.isTaxable);

      return matchesSearch && matchesType && matchesTaxable;
    });
  }, [items, searchQuery, typeFilter, taxableFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, typeFilter, taxableFilter, itemsPerPage]);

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

  const handleOpenView = (item: SalaryComponentItem) => {
    setSelectedItem(item);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleOpenEdit = (item: SalaryComponentItem) => {
    setSelectedItem(item);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleDeleteRequest = (item: SalaryComponentItem) => {
    setSelectedItem(item);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteSalaryComponent(selectedItem.id);
      toast.success(`Salary component "${selectedItem.componentName}" deleted.`);
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete salary component."
        : "Failed to delete salary component.";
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
            <Layers size={20} />
          </div>
          <h2 className="border-b-2 border-[#153E63] pb-1 text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#172B4D] inline-block">
            Salary Component Master
          </h2>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(21,62,99,0.18)] transition hover:bg-[#103454] cursor-pointer"
          >
            <Plus size={18} />
            <span>Add Salary Component</span>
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
                placeholder="Search component name..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
            >
              <option value="all">All Types</option>
              {COMPONENT_TYPE_OPTIONS.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>

            <select
              value={taxableFilter}
              onChange={(e) =>
                setTaxableFilter(e.target.value as TaxableFilter)
              }
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
            >
              <option value="all">All Taxability</option>
              <option value="taxable">Taxable</option>
              <option value="non-taxable">Non-Taxable</option>
            </select>
          </div>

          <div className="text-xs font-medium text-slate-500">
            Showing {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "component" : "components"}
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800] w-20">
                  Sr. No.
                </th>
                <th className="px-6 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Component Name
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Component Type
                </th>
                <th className="px-6 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Taxable
                </th>
                <th className="px-6 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="text-center py-12">
                    <Loader2 className="animate-spin inline-block text-[#153E63] mr-2" />{" "}
                    <span className="text-slate-500 font-medium">
                      Loading salary components...
                    </span>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-slate-500">
                    No salary components found.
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
                      {item.componentName}
                    </td>
                    <td className="px-6 py-4 text-center border-r border-slate-100">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.componentType.toLowerCase() === "earning"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {item.componentType}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center border-r border-slate-100">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          item.isTaxable
                            ? "bg-blue-50 text-blue-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.isTaxable ? "Taxable" : "Non-Taxable"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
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

      <SalaryComponentModal
        isOpen={modalOpen}
        mode={modalMode}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchItems}
        component={selectedItem}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Salary Component"
        message={`Are you sure you want to delete "${selectedItem?.componentName ?? ""}"?`}
        confirmButtonVariant="danger"
      />
    </div>
  );
};

export default SalaryComponentMaster;
