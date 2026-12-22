import React, { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Edit, Trash2, RefreshCw, X, Package, FileSpreadsheet, Scale, History } from "lucide-react";
import { toast } from "sonner";
import {
  productService,
  getApiErrorMessage,
  resolveImageUrl,
} from "../services/quotationService";
import type { Product } from "../models/quotationModels";
import { formatINR } from "../utils/quotationCalculations";
import { ProductExcelImportModal } from "../components/ProductExcelImportModal";
import { AddProductModal } from "../components/AddProductModal";
import { ProductStockHistoryModal } from "../components/ProductStockHistoryModal";
import { UnitOfMeasureMaster } from "../../RSM/Pages/Master/EnquiryMaster/UnitOfMeasure/UnitOfMeasureMaster";
import { usePermissions } from "../../../hooks/usePermissions";

export type ProductMasterTab = "products" | "uom";

interface TabConfig {
  id: ProductMasterTab;
  label: string;
  icon: React.ReactElement;
}

const TABS: TabConfig[] = [
  {
    id: "products",
    label: "Products",
    icon: <Package className="w-4 h-4" />,
  },
  {
    id: "uom",
    label: "Unit of Measure (UOM)",
    icon: <Scale className="w-4 h-4" />,
  },
];

const ProductThumbnail: React.FC<{ src?: string | null; alt: string; itemCode?: string | null }> = ({ src, alt, itemCode }) => {
  const [hasError, setHasError] = useState(false);
  const cleanCode = itemCode ? itemCode.trim() : null;
  const namePrefix = alt ? alt.split(/\s+/)[0]?.trim() : null;
  const resolved =
    resolveImageUrl(src) ||
    (cleanCode ? resolveImageUrl(cleanCode) : null) ||
    (cleanCode ? resolveImageUrl(cleanCode.replace(/\s+/g, "-")) : null) ||
    (cleanCode ? resolveImageUrl(cleanCode.replace(/-/g, " ")) : null) ||
    (namePrefix ? resolveImageUrl(namePrefix) : null) ||
    (namePrefix ? resolveImageUrl(namePrefix.replace(/\s+/g, "-")) : null) ||
    (alt ? resolveImageUrl(alt) : null) ||
    (itemCode ? resolveImageUrl(`/images/products/${itemCode.trim().replace(/\s+/g, "-")}.png`) : null) ||
    (itemCode ? resolveImageUrl(`/images/products/${itemCode.trim().replace(/-/g, " ")}.png`) : null) ||
    src;

  useEffect(() => {
    setHasError(false);
  }, [src, resolved, itemCode, alt]);

  return (
    <div className="w-9 h-9 rounded-lg bg-gray-100 border border-gray-200/90 flex items-center justify-center overflow-hidden mx-auto shadow-2xs">
      {resolved && !hasError ? (
        <img
          src={resolved}
          alt={alt}
          className="w-full h-full object-contain p-0.5"
          onError={() => setHasError(true)}
        />
      ) : (
        <Package size={16} className="text-gray-400" />
      )}
    </div>
  );
};

export const ProductMaster: React.FC = () => {
  const { hasPermission } = usePermissions();
  const canViewPurchasePrice = hasPermission("InventoryPurchasePrice", "CanView");
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTabParam = searchParams.get("tab");
  const activeTab: ProductMasterTab = useMemo(() => {
    return rawTabParam === "uom" ? "uom" : "products";
  }, [rawTabParam]);

  const handleSelectTab = (tabId: ProductMasterTab) => {
    setSearchParams(tabId === "products" ? {} : { tab: tabId });
  };

  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchText, setSearchText] = useState<string>("");

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [historyProduct, setHistoryProduct] = useState<Product | null>(null);

  // Delete Modal
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);

  // Bulk Delete State
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState<boolean>(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);

  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const data = await productService.getAll();
      setProducts(data);
      const newIdSet = new Set(data.map((p) => p.productId));
      setSelectedIds((prev) => prev.filter((id) => newIdSet.has(id)));

    } catch (e: any) {
      console.error("Failed to fetch products:", e);
      const msg =
        getApiErrorMessage(e?.response?.data) ||
        e?.message ||
        "Failed to load products from API";
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const filteredProducts = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return products.filter((p) => {
      if (!query) return true;
      const name = (p.productName || "").toLowerCase();
      const code = (p.itemCode || "").toLowerCase();
      const cat = (p.categoryName || "").toLowerCase();
      const b = (p.brand || "").toLowerCase();
      const mdl = (p.model || "").toLowerCase();
      const sz = (p.size || "").toLowerCase();
      const spec = (p.specification || "").toLowerCase();
      const hsn = (p.hsnCode || "").toLowerCase();
      return (
        name.includes(query) ||
        code.includes(query) ||
        cat.includes(query) ||
        b.includes(query) ||
        mdl.includes(query) ||
        sz.includes(query) ||
        spec.includes(query) ||
        hsn.includes(query)
      );
    });
  }, [products, searchText]);

  const isAllSelected = useMemo(() => {
    return (
      filteredProducts.length > 0 &&
      filteredProducts.every((p) => selectedIds.includes(p.productId))
    );
  }, [filteredProducts, selectedIds]);

  const isSomeSelected = useMemo(() => {
    return (
      filteredProducts.some((p) => selectedIds.includes(p.productId)) && !isAllSelected
    );
  }, [filteredProducts, selectedIds, isAllSelected]);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const displayedIds = filteredProducts.map((p) => p.productId);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...displayedIds])));
    } else {
      const displayedSet = new Set(filteredProducts.map((p) => p.productId));
      setSelectedIds((prev) => prev.filter((id) => !displayedSet.has(id)));
    }
  };

  const handleSelectRow = (productId: number, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, productId] : prev.filter((id) => id !== productId)
    );
  };

  const handleClearSelection = () => {
    setSelectedIds([]);
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedIds.length === 0 || isBulkDeleting) return;

    setIsBulkDeleting(true);
    let deletedCount = 0;
    let failedCount = 0;

    try {
      for (const id of selectedIds) {
        try {
          await productService.delete(id);
          deletedCount++;
        } catch (err) {
          console.error(`Failed to delete product ID ${id}:`, err);
          failedCount++;
        }
      }

      if (deletedCount > 0) {
        toast.success(`Successfully deleted ${deletedCount} ${deletedCount === 1 ? "product" : "products"}.`);
        setSelectedIds([]);
        setBulkDeleteModalOpen(false);
        fetchProducts();
      }

      if (failedCount > 0) {
        toast.error(`Failed to delete ${failedCount} product(s). Please try again.`);
      }
    } catch (err: any) {
      console.error("Bulk delete error:", err);
      toast.error("An error occurred during bulk deletion.");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (prod: Product) => {
    setEditingProduct(prod);
    setModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!productToDelete) return;
    setIsDeletingProduct(true);
    try {
      await productService.delete(productToDelete.productId);
      toast.success(`Product '${productToDelete.productName}' deleted`);
      setProducts(products.filter((p) => p.productId !== productToDelete.productId));
      setSelectedIds((prev) => prev.filter((id) => id !== productToDelete.productId));
      setDeleteModalOpen(false);
      setProductToDelete(null);
    } catch (err: any) {
      const msg =
        getApiErrorMessage(err?.response?.data) ||
        err?.message ||
        "Failed to delete product";
      toast.error(msg);
    } finally {
      setIsDeletingProduct(false);
    }
  };

  return (
    <div className="p-4 md:p-6 bg-[#F5F7F5] min-h-full space-y-6">
      {/* Top Header Card matching Customer Master */}
      <div className="bg-white rounded-xl shadow-xs border border-gray-200/80 p-4 md:p-5 pb-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-orange-50 border border-[#FF7900]/30 text-[#FF7900] rounded-xl flex items-center justify-center shrink-0 shadow-xs">
              <Package size={24} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#00234a] tracking-tight">
                Product Master
              </h1>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-1 overflow-x-auto scrollbar-none pt-2">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center gap-2.5 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? "border-[#FF7900] text-[#FF7900] font-semibold bg-orange-50/50 rounded-t-lg"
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
      {activeTab === "products" && (
        <>
          {/* Section Title & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="border-b-2 border-[#FF7900] pb-2 text-3xl font-bold tracking-[-0.03em] text-[#00234a]">
          Products
        </h2>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={fetchProducts}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#00234a] shadow-xs transition hover:bg-slate-50 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={14} className="text-[#FF7900]" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 px-4 py-2.5 text-sm font-semibold text-[#00234a] hover:text-emerald-800 shadow-xs transition cursor-pointer"
            title="Import Excel"
          >
            <FileSpreadsheet size={16} className="text-emerald-600" />
            <span>Import Excel</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="rounded-xl bg-[#00234a] hover:bg-[#FF7900] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_18px_rgba(0,35,74,0.18)] transition cursor-pointer flex items-center gap-2"
          >
            <Plus size={15} />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-xs flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <Search size={15} />
          </span>
          <input
            type="text"
            placeholder="Search products by code, name, or brand..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="w-full text-sm pl-9 pr-3 py-2 bg-gray-50/70 border border-gray-200 rounded-lg text-slate-700 placeholder:text-sm focus:bg-white focus:border-[#FF7900] focus:ring-2 focus:ring-[#FF7900]/20 focus:outline-none transition shadow-2xs"
          />
        </div>

        <div className="text-sm text-slate-500 font-medium">
          Showing <span className="font-bold text-[#00234a]">{filteredProducts.length}</span> products
        </div>
      </div>

      {/* Bulk Action Buttons Section */}
      {selectedIds.length > 0 && (
        <div className="bg-orange-50/80 border border-[#FF7900]/30 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#FF7900]" />
            <span className="text-sm font-semibold text-[#00234a]">
              Selected Products: <span className="font-bold text-[#FF7900] ml-1">{selectedIds.length}</span>
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setBulkDeleteModalOpen(true)}
              disabled={isBulkDeleting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={14} />
              <span>Delete Selected</span>
            </button>
            <button
              type="button"
              onClick={handleClearSelection}
              disabled={isBulkDeleting}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white hover:bg-gray-100 text-gray-700 border border-gray-200 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <X size={13} />
              <span>Clear Selection</span>
            </button>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FF7900] text-white font-semibold uppercase text-[13px] tracking-wider">
                <th className="p-3.5 w-10 text-center border-r border-[#e06800]">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    ref={(input) => {
                      if (input) input.indeterminate = isSomeSelected;
                    }}
                    onChange={(e) => handleSelectAll(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-[#FF7900] focus:ring-[#FF7900] cursor-pointer accent-[#FF7900]"
                    title={isAllSelected ? "Deselect All" : "Select All Displayed"}
                  />
                </th>
                <th className="p-3.5 w-14 text-center border-r border-[#e06800]">Image</th>
                <th className="p-3.5 w-24 border-r border-[#e06800]">Item Code</th>
                <th className="p-3.5 border-r border-[#e06800]">Product Name</th>
                <th className="p-3.5 border-r border-[#e06800]">Category</th>
                <th className="p-3.5 border-r border-[#e06800]">Brand / Make</th>
                <th className="p-3.5 border-r border-[#e06800]">Model / Size</th>
                <th className="p-3.5 border-r border-[#e06800] text-center w-24">HSN Code</th>
                <th className="p-3.5 border-r border-[#e06800]">Specification</th>
                <th className="p-3.5 text-right border-r border-[#e06800] w-32">Standard Rate (₹)</th>
                {canViewPurchasePrice && (
                  <th className="p-3.5 text-right border-r border-[#e06800] w-32">Purchase Rate (₹)</th>
                )}
                {canViewPurchasePrice && (
                  <th className="p-3.5 text-center border-r border-[#e06800] w-24">Profit %</th>
                )}
                <th className="p-3.5 text-center border-r border-[#e06800] w-24">GST Rate %</th>
                <th className="p-3.5 text-center border-r border-[#e06800] w-24">Stock</th>
                <th className="p-3.5 text-center border-r border-[#e06800] w-24">Min Stock</th>
                <th className="p-3.5 text-right w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                <tr>
                  <td colSpan={16} className="p-10 text-center text-gray-400 font-medium">
                    Loading products from API...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={16} className="p-10 text-center text-gray-400 font-medium">
                    No products found. Click "Add Product" to create items.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const isSelected = selectedIds.includes(p.productId);
                  return (
                    <tr
                      key={p.productId}
                      className={`transition duration-150 min-h-[52px] ${isSelected ? "bg-orange-50/50 hover:bg-orange-50/80" : "hover:bg-[#f0f7ff]"
                        }`}
                    >
                      <td className="p-3.5 text-center w-10">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={(e) => handleSelectRow(p.productId, e.target.checked)}
                          className="w-4 h-4 rounded border-gray-300 text-[#FF7900] focus:ring-[#FF7900] cursor-pointer accent-[#FF7900]"
                        />
                      </td>
                      <td className="p-3.5 text-center w-14">
                        <ProductThumbnail
                          src={p.productImage || p.productImagePath || p.imageUrl}
                          alt={p.productName}
                          itemCode={p.itemCode}
                        />
                      </td>
                      <td className="p-3.5 font-semibold text-[#00234a]">
                        {p.itemCode || `PRD-${p.productId}`}
                      </td>
                      <td className="p-3.5 font-bold text-gray-900">{p.productName}</td>
                      <td className="p-3.5 text-gray-600 font-medium">
                        {p.categoryName || "—"}
                      </td>
                      <td className="p-3.5 text-gray-600 font-medium">{p.brand || "ISQUARE"}</td>
                      <td className="p-3.5 text-gray-600">
                        {[p.model, p.size].filter(Boolean).join(" / ") || "—"}
                      </td>
                      <td className="p-3.5 text-center text-gray-700 font-medium">
                        {p.hsnCode || "—"}
                      </td>
                      <td className="p-3.5 text-gray-500 max-w-xs align-top">
                        <div
                          className="truncate"
                          title={p.specification || "No specification"}
                        >
                          {p.specification || "—"}
                        </div>
                      </td>
                      <td className="p-3.5 text-right font-semibold text-gray-900">
                        {formatINR(p.standardRate ?? 0)}
                      </td>
                      {canViewPurchasePrice && (
                        <td className="p-3.5 text-right font-medium text-gray-700">
                          {p.purchaseRate != null ? formatINR(p.purchaseRate) : "—"}
                        </td>
                      )}
                      {canViewPurchasePrice && (
                        <td className="p-3.5 text-center font-medium text-gray-700">
                          {p.profitPercentage != null ? `${p.profitPercentage}%` : "—"}
                        </td>
                      )}
                      <td className="p-3.5 text-center font-semibold text-gray-700">
                        {p.gstRate ?? 0}%
                      </td>
                      <td className="p-3.5 text-center font-semibold">
                        {p.trackStock === false ? (
                          <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                            Untracked
                          </span>
                        ) : (
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              (p.stock ?? 0) <= 0
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : p.minStock != null && (p.stock ?? 0) <= p.minStock
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            {p.stock ?? 0}
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-center font-medium text-gray-600">
                        {p.minStock != null ? p.minStock : "—"}
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setHistoryProduct(p)}
                          className="p-1.5 bg-blue-50 hover:bg-[#00234a] hover:text-white text-[#00234a] rounded-lg transition cursor-pointer shadow-2xs"
                          title="Stock History"
                        >
                          <History size={14} />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="p-1.5 bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-600 rounded-lg transition cursor-pointer shadow-2xs"
                          title="Edit Product"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => {
                            setProductToDelete(p);
                            setDeleteModalOpen(true);
                          }}
                          className="p-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-600 rounded-lg transition cursor-pointer shadow-2xs"
                          title="Delete Product"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal reusing AddProductModal */}
      <AddProductModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingProduct={editingProduct}
        existingProductsCount={products.length}
        onSuccess={() => {
          fetchProducts();
        }}
      />

      {/* Delete Confirmation Modal – Modern Gradient Premium */}
      {deleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-[420px] rounded-[24px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] border border-gray-100 overflow-hidden bg-white animate-in zoom-in-95 duration-200">
            {/* Premium Header with Deep Red Gradient and Ambient Wave */}
            <div className="relative bg-gradient-to-br from-[#E60033] via-[#C4002B] to-[#A90024] pt-7 pb-10 px-6 text-center overflow-hidden">
              {/* Subtle ambient lighting */}
              <div className="absolute -top-12 -left-12 w-44 h-44 rounded-full bg-white/10 blur-xl pointer-events-none" />
              <div className="absolute top-2 right-4 w-36 h-36 rounded-full bg-black/15 blur-2xl pointer-events-none" />

              {/* Close (X) Icon Button */}
              <button
                type="button"
                onClick={() => {
                  if (!isDeletingProduct) {
                    setDeleteModalOpen(false);
                    setProductToDelete(null);
                  }
                }}
                disabled={isDeletingProduct}
                className="absolute top-4 right-4 text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition cursor-pointer disabled:opacity-40"
                title="Close"
              >
                <X size={18} />
              </button>

              {/* Centered Glowing Red Circular Badge with Trash Icon */}
              <div className="relative inline-flex items-center justify-center mb-1">
                <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#FF2E55] to-[#B30026] flex items-center justify-center text-white shadow-[0_0_26px_rgba(255,46,85,0.75),0_4px_14px_rgba(0,0,0,0.25)] border border-white/25">
                  <Trash2 size={24} className="text-white drop-shadow-xs" />
                </div>
              </div>

              {/* Modal Title */}
              <h3 className="text-xl font-bold text-white tracking-tight mt-2.5">
                Delete Product
              </h3>

              {/* Ambient Layered Bottom Waves matching Option 1 reference */}
              <div className="absolute bottom-0 left-0 right-0 pointer-events-none overflow-hidden leading-none">
                {/* Secondary subtle shadow wave */}
                <svg
                  className="relative block w-full h-8 text-black/10 fill-current"
                  viewBox="0 0 420 50"
                  preserveAspectRatio="none"
                >
                  <path d="M0,15 C150,45 270,-5 420,18 L420,50 L0,50 Z" />
                </svg>
              </div>
              <div className="absolute bottom-0 left-0 right-0 pointer-events-none overflow-hidden leading-none">
                {/* Primary white wave flowing into body */}
                <svg
                  className="relative block w-full h-7 text-white fill-current"
                  viewBox="0 0 420 50"
                  preserveAspectRatio="none"
                >
                  <path d="M0,25 C130,50 280,2 420,24 L420,50 L0,50 Z" />
                </svg>
              </div>
            </div>

            {/* Modal Body */}
            <div className="px-6 sm:px-8 pt-4 pb-7 text-center">
              <p className="text-[13.5px] font-semibold text-[#082B50]">
                Are you sure you want to delete this product?
              </p>
              <p className="text-[12px] text-gray-500 mt-1">
                This action cannot be undone.
              </p>

              {/* Product Information Pill */}
              <div className="my-5 mx-auto max-w-[340px] bg-[#FFF0F2] border border-[#FFE0E5] rounded-full px-4 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Package size={17} className="text-[#E60033] shrink-0" />
                  <span
                    className="text-xs font-bold text-[#082B50] truncate"
                    title={productToDelete?.productName}
                  >
                    {productToDelete?.productName}
                  </span>
                </div>
                {productToDelete?.itemCode && (
                  <span className="text-[11px] font-mono font-bold text-[#E60033] bg-white border border-[#FFE0E5] px-2 py-0.5 rounded-md shrink-0">
                    {productToDelete.itemCode}
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDeleteModalOpen(false);
                    setProductToDelete(null);
                  }}
                  disabled={isDeletingProduct}
                  className="min-w-[110px] px-6 py-2.5 bg-white hover:bg-gray-50 active:bg-gray-100 text-[#082B50] font-bold text-xs rounded-xl border border-[#E5E7EB] shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteConfirm}
                  disabled={isDeletingProduct}
                  className="min-w-[140px] px-6 py-2.5 bg-gradient-to-r from-[#E60033] to-[#A90024] hover:from-[#d1002e] hover:to-[#940020] text-white font-bold text-xs rounded-xl shadow-[0_4px_14px_rgba(230,0,51,0.35)] hover:shadow-[0_6px_20px_rgba(230,0,51,0.45)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isDeletingProduct ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={14} className="text-white" />
                      <span>Confirm Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Product Excel Import Modal */}
      <ProductExcelImportModal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImportSuccess={fetchProducts}
        existingProducts={products}
      />

      {/* Per-Product Stock History Modal */}
      {historyProduct && (
        <ProductStockHistoryModal
          isOpen={Boolean(historyProduct)}
          productId={historyProduct.productId}
          productName={historyProduct.productName}
          itemCode={historyProduct.itemCode || `PRD-${historyProduct.productId}`}
          currentStock={historyProduct.stock ?? 0}
          onClose={() => setHistoryProduct(null)}
        />
      )}

      {/* Bulk Delete Confirmation Modal – Modern Gradient Premium (Option 1) */}
      {bulkDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-[420px] rounded-[24px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] border border-gray-100 overflow-hidden bg-white animate-in zoom-in-95 duration-200">
            {/* Premium Header with Deep Red Gradient and Ambient Wave */}
            <div className="relative bg-gradient-to-br from-[#E60033] via-[#C4002B] to-[#A90024] pt-7 pb-10 px-6 text-center overflow-hidden">
              {/* Subtle ambient lighting */}
              <div className="absolute -top-12 -left-12 w-44 h-44 rounded-full bg-white/10 blur-xl pointer-events-none" />
              <div className="absolute top-2 right-4 w-36 h-36 rounded-full bg-black/15 blur-2xl pointer-events-none" />

              {/* Close (X) Icon Button */}
              <button
                type="button"
                onClick={() => !isBulkDeleting && setBulkDeleteModalOpen(false)}
                disabled={isBulkDeleting}
                className="absolute top-4 right-4 text-white/80 hover:text-white hover:bg-white/10 p-1.5 rounded-full transition cursor-pointer disabled:opacity-40"
                title="Close"
              >
                <X size={18} />
              </button>

              {/* Centered Glowing Red Circular Badge with Trash Icon */}
              <div className="relative inline-flex items-center justify-center mb-1">
                <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#FF2E55] to-[#B30026] flex items-center justify-center text-white shadow-[0_0_26px_rgba(255,46,85,0.75),0_4px_14px_rgba(0,0,0,0.25)] border border-white/25">
                  <Trash2 size={24} className="text-white drop-shadow-xs" />
                </div>
              </div>

              {/* Modal Title */}
              <h3 className="text-xl font-bold text-white tracking-tight mt-2.5">
                Confirm Bulk Delete
              </h3>

              {/* Ambient Layered Bottom Waves matching Option 1 reference */}
              <div className="absolute bottom-0 left-0 right-0 pointer-events-none overflow-hidden leading-none">
                {/* Secondary subtle shadow wave */}
                <svg
                  className="relative block w-full h-8 text-black/10 fill-current"
                  viewBox="0 0 420 50"
                  preserveAspectRatio="none"
                >
                  <path d="M0,15 C150,45 270,-5 420,18 L420,50 L0,50 Z" />
                </svg>
              </div>
              <div className="absolute bottom-0 left-0 right-0 pointer-events-none overflow-hidden leading-none">
                {/* Primary white wave flowing into body */}
                <svg
                  className="relative block w-full h-7 text-white fill-current"
                  viewBox="0 0 420 50"
                  preserveAspectRatio="none"
                >
                  <path d="M0,25 C130,50 280,2 420,24 L420,50 L0,50 Z" />
                </svg>
              </div>
            </div>

            {/* Modal Body */}
            <div className="px-6 sm:px-8 pt-4 pb-7 text-center">
              <p className="text-[13.5px] font-semibold text-[#082B50]">
                Are you sure you want to delete the selected products?
              </p>
              <p className="text-[12px] text-gray-500 mt-1">
                This action cannot be undone.
              </p>

              {/* Selected Products Information Pill */}
              <div className="my-5 mx-auto max-w-[280px] bg-[#FFF0F2] border border-[#FFE0E5] rounded-full px-5 py-2.5 flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-2">
                  <Package size={18} className="text-[#E60033]" />
                  <span className="text-xs font-bold text-[#082B50]">
                    Selected Products:
                  </span>
                </div>
                <span className="text-base font-extrabold text-[#E60033]">
                  {selectedIds.length}
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-3.5 pt-1">
                <button
                  type="button"
                  onClick={() => setBulkDeleteModalOpen(false)}
                  disabled={isBulkDeleting}
                  className="min-w-[110px] px-6 py-2.5 bg-white hover:bg-gray-50 active:bg-gray-100 text-[#082B50] font-bold text-xs rounded-xl border border-[#E5E7EB] shadow-2xs transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleBulkDeleteConfirm}
                  disabled={isBulkDeleting}
                  className="min-w-[140px] px-6 py-2.5 bg-gradient-to-r from-[#E60033] to-[#A90024] hover:from-[#d1002e] hover:to-[#940020] text-white font-bold text-xs rounded-xl shadow-[0_4px_14px_rgba(230,0,51,0.35)] hover:shadow-[0_6px_20px_rgba(230,0,51,0.45)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isBulkDeleting ? (
                    <>
                      <RefreshCw size={13} className="animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 size={14} className="text-white" />
                      <span>Confirm Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
        </>
      )}

      {/* UOM Tab View */}
      {activeTab === "uom" && (
        <div className="w-full">
          <UnitOfMeasureMaster isTab={true} />
        </div>
      )}
    </div>
  );
};

export default ProductMaster;
