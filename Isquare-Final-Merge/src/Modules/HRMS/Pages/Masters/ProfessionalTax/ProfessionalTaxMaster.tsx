import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Landmark,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import { getStates, type StateItem } from "../../../Services/MasterDataService";
import {
  GENDER_OPTIONS,
  getAllProfessionalTaxSlabs,
  deleteProfessionalTaxSlab,
  type ProfessionalTaxSlabItem,
} from "./Services/ProfessionalTaxSlabService";
import ProfessionalTaxSlabModal, {
  type ProfessionalTaxModalMode,
} from "./ProfessionalTaxSlabModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

const formatCurrency = (val: number): string =>
  val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ProfessionalTaxMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("ProfessionalTaxSlab", "CanAdd");
  const canEdit = hasPermission("ProfessionalTaxSlab", "CanEdit");
  const canDelete = hasPermission("ProfessionalTaxSlab", "CanDelete");

  const [items, setItems] = useState<ProfessionalTaxSlabItem[]>([]);
  const [states, setStates] = useState<StateItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<ProfessionalTaxModalMode>("add");
  const [selectedItem, setSelectedItem] =
    useState<ProfessionalTaxSlabItem | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const [slabsData, statesData] = await Promise.all([
        getAllProfessionalTaxSlabs(),
        getStates(),
      ]);
      setItems(slabsData);
      setStates(statesData);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to fetch professional tax slabs."
        : "Failed to fetch professional tax slabs.";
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
        item.state.toLowerCase().includes(term) ||
        item.gender.toLowerCase().includes(term) ||
        String(item.minGrossSalary).includes(term) ||
        String(item.monthlyTaxAmount).includes(term);

      const matchesState =
        !stateFilter || String(item.stateId) === stateFilter;

      const matchesGender =
        !genderFilter || item.gender.toLowerCase() === genderFilter.toLowerCase();

      return matchesSearch && matchesState && matchesGender;
    });
  }, [items, searchQuery, stateFilter, genderFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, stateFilter, genderFilter, itemsPerPage]);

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

  const handleOpenView = (item: ProfessionalTaxSlabItem) => {
    setSelectedItem(item);
    setModalMode("view");
    setModalOpen(true);
  };

  const handleOpenEdit = (item: ProfessionalTaxSlabItem) => {
    setSelectedItem(item);
    setModalMode("edit");
    setModalOpen(true);
  };

  const handleDeleteRequest = (item: ProfessionalTaxSlabItem) => {
    setSelectedItem(item);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteProfessionalTaxSlab(selectedItem.id);
      toast.success("Professional tax slab deleted successfully.");
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete professional tax slab."
        : "Failed to delete professional tax slab.";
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
            <Landmark size={20} />
          </div>
          <h2 className="border-b-2 border-[#153E63] pb-1 text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#172B4D] inline-block">
            Professional Tax Master
          </h2>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(21,62,99,0.18)] transition hover:bg-[#103454] cursor-pointer"
          >
            <Plus size={18} />
            <span>Add PT Slab</span>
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
                placeholder="Search state, gender, amount..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
            >
              <option value="">All States</option>
              {states.map((st) => (
                <option key={st.id} value={String(st.id)}>
                  {st.stateName}
                </option>
              ))}
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
            >
              <option value="">All Genders</option>
              {GENDER_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs font-medium text-slate-500">
            Showing {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "slab" : "slabs"}
          </div>
        </div>
      </div>

      {/* Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  State
                </th>
                <th className="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Gender
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Min Gross Salary
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Max Gross Salary
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Monthly Tax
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
                      Loading professional tax slabs...
                    </span>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-slate-500">
                    No professional tax slabs found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-5 py-4 font-semibold text-[#172B4D] border-r border-slate-100">
                      {item.state || `State #${item.stateId}`}
                    </td>
                    <td className="px-5 py-4 text-center border-r border-slate-100">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {item.gender}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right font-medium text-slate-700 border-r border-slate-100">
                      {formatCurrency(item.minGrossSalary)}
                    </td>
                    <td className="px-5 py-4 text-right font-medium text-slate-700 border-r border-slate-100">
                      {item.maxGrossSalary !== null
                        ? formatCurrency(item.maxGrossSalary)
                        : "And Above"}
                    </td>
                    <td className="px-5 py-4 text-right font-bold text-[#153E63] border-r border-slate-100">
                      {formatCurrency(item.monthlyTaxAmount)}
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

      <ProfessionalTaxSlabModal
        isOpen={modalOpen}
        mode={modalMode}
        onClose={() => setModalOpen(false)}
        onSuccess={fetchItems}
        slab={selectedItem}
        states={states}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Professional Tax Slab"
        message={`Are you sure you want to delete this Professional Tax slab for "${selectedItem?.state ?? ""}"?`}
        confirmButtonVariant="danger"
      />
    </div>
  );
};

export default ProfessionalTaxMaster;
