import React, { useState, useEffect, useCallback, useMemo } from "react";
import axios from "axios";
import {
  Plus,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Laptop,
} from "lucide-react";
import { FaEdit, FaEye, FaTrash } from "react-icons/fa";
import { toast } from "sonner";
import {
  ASSET_STATUS_OPTIONS,
  getAllAssets,
  deleteAsset,
  type AssetMasterItem,
} from "./Services/AssetMasterService";
import AssetFormModal from "./AssetFormModal";
import AssetViewModal from "./AssetViewModal";
import ConfirmationModal from "../../../../../Components/Common/ConfirmationModal";
import { actionButtonStyles } from "../../../../../Components/Common/buttonStyles";
import { usePermissions } from "../../../../../hooks/usePermissions";

const STATUS_BADGE_CLASSES: Record<string, string> = {
  Available: "bg-emerald-50 text-emerald-700",
  Allocated: "bg-blue-50 text-blue-700",
  "Under Repair": "bg-amber-50 text-amber-700",
  Lost: "bg-rose-50 text-rose-700",
};

const AssetMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canAdd = hasPermission("AssetMaster", "CanAdd");
  const canEdit = hasPermission("AssetMaster", "CanEdit");
  const canDelete = hasPermission("AssetMaster", "CanDelete");

  const [assets, setAssets] = useState<AssetMasterItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formMode, setFormMode] = useState<"add" | "edit">("add");
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<AssetMasterItem | null>(
    null,
  );
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const fetchItems = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getAllAssets();
      setAssets(data);
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to fetch assets."
        : "Failed to fetch assets.";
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
    assets.forEach((a) => {
      if (a.category) set.add(a.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [assets]);

  const filteredItems = useMemo(() => {
    const term = searchQuery.toLowerCase().trim();
    return assets.filter((item) => {
      const matchesSearch =
        !term ||
        item.assetCode.toLowerCase().includes(term) ||
        item.assetName.toLowerCase().includes(term) ||
        item.category.toLowerCase().includes(term) ||
        (item.brand ?? "").toLowerCase().includes(term) ||
        (item.model ?? "").toLowerCase().includes(term) ||
        (item.serialNumber ?? "").toLowerCase().includes(term);

      const matchesCategory =
        !categoryFilter || item.category === categoryFilter;

      const matchesStatus = !statusFilter || item.assetStatus === statusFilter;

      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [assets, searchQuery, categoryFilter, statusFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, statusFilter, itemsPerPage]);

  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredItems.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredItems, currentPage, itemsPerPage]);

  const handleOpenAdd = () => {
    setSelectedAsset(null);
    setFormMode("add");
    setFormModalOpen(true);
  };

  const handleOpenEdit = (item: AssetMasterItem) => {
    setSelectedAsset(item);
    setFormMode("edit");
    setFormModalOpen(true);
  };

  const handleOpenView = (item: AssetMasterItem) => {
    setSelectedAsset(item);
    setViewModalOpen(true);
  };

  const handleDeleteRequest = (item: AssetMasterItem) => {
    setSelectedAsset(item);
    setIsConfirmModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!selectedAsset) return;
    try {
      await deleteAsset(selectedAsset.assetID);
      toast.success(`Asset "${selectedAsset.assetName}" deactivated.`);
      fetchItems();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to delete asset."
        : "Failed to delete asset.";
      toast.error(message);
    } finally {
      setIsConfirmModalOpen(false);
      setSelectedAsset(null);
    }
  };

  return (
    <div className="min-h-screen space-y-6 bg-[#e4e8e1] p-4 md:p-6">
      {/* Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#153E63] text-white shadow-sm">
            <Laptop size={20} />
          </div>
          <h2 className="border-b-2 border-[#153E63] pb-1 text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#172B4D] inline-block">
            Asset Master
          </h2>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#153E63] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(21,62,99,0.18)] transition hover:bg-[#103454] cursor-pointer"
          >
            <Plus size={18} />
            <span>Add Asset</span>
          </button>
        )}
      </div>

      {/* Search & Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search code, name, brand, model, serial..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
            >
              <option value="">All Statuses</option>
              {ASSET_STATUS_OPTIONS.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs font-medium text-slate-500">
            Showing {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "asset" : "assets"}
          </div>
        </div>
      </div>

      {/* Asset Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.04)]">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FF7900] text-white">
              <tr>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Asset Code
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Asset Name
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Category
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Brand / Model
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Serial No.
                </th>
                <th className="px-5 py-3.5 text-center text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Status
                </th>
                <th className="px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-white border-r border-[#e06800]">
                  Allocated To
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-bold uppercase tracking-wider text-white">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="text-center py-12">
                    <Loader2 className="animate-spin inline-block text-[#153E63] mr-2" />{" "}
                    <span className="text-slate-500 font-medium">
                      Loading assets...
                    </span>
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-500">
                    No assets found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((item) => {
                  const badgeClass =
                    STATUS_BADGE_CLASSES[item.assetStatus] ||
                    "bg-slate-100 text-slate-700";

                  return (
                    <tr
                      key={item.assetID}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-5 py-4 font-semibold text-[#153E63] border-r border-slate-100 whitespace-nowrap">
                        {item.assetCode}
                      </td>
                      <td className="px-5 py-4 font-semibold text-[#172B4D] border-r border-slate-100">
                        {item.assetName}
                      </td>
                      <td className="px-5 py-4 text-slate-700 border-r border-slate-100">
                        {item.category}
                      </td>
                      <td className="px-5 py-4 text-slate-600 border-r border-slate-100">
                        {[item.brand, item.model].filter(Boolean).join(" / ") ||
                          "-"}
                      </td>
                      <td className="px-5 py-4 text-slate-600 border-r border-slate-100">
                        {item.serialNumber || "-"}
                      </td>
                      <td className="px-5 py-4 text-center border-r border-slate-100">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                        >
                          {item.assetStatus}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-700 border-r border-slate-100">
                        {item.currentAllocation
                          ? `${item.currentAllocation.employeeName} (${item.currentAllocation.employeeCode})`
                          : "-"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex justify-end items-center gap-3.5">
                          <button
                            type="button"
                            onClick={() => handleOpenView(item)}
                            className={`${actionButtonStyles.base} ${actionButtonStyles.view}`}
                            title="View Details & Status"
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
                  );
                })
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

      <AssetFormModal
        isOpen={formModalOpen}
        mode={formMode}
        onClose={() => setFormModalOpen(false)}
        onSuccess={fetchItems}
        asset={selectedAsset}
      />

      <AssetViewModal
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        onSuccess={fetchItems}
        asset={selectedAsset}
        canEdit={canEdit}
      />

      <ConfirmationModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Asset"
        message={`Are you sure you want to delete "${selectedAsset?.assetName ?? ""}" (${selectedAsset?.assetCode ?? ""})?`}
        confirmButtonVariant="danger"
      />
    </div>
  );
};

export default AssetMaster;
