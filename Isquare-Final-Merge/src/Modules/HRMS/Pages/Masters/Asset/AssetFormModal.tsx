import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createAsset,
  updateAsset,
  getNextAssetCodePreview,
  type AssetMasterItem,
  type AssetMasterPayload,
} from "./Services/AssetMasterService";

interface AssetFormModalProps {
  isOpen: boolean;
  mode: "add" | "edit";
  onClose: () => void;
  onSuccess: () => void;
  asset: AssetMasterItem | null;
}

const toDateInputValue = (iso: string | null): string => {
  if (!iso) return "";
  return iso.slice(0, 10);
};

const AssetFormModal: React.FC<AssetFormModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  asset,
}) => {
  const [assetCodePreview, setAssetCodePreview] = useState("");
  const [assetName, setAssetName] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [warrantyExpiryDate, setWarrantyExpiryDate] = useState("");
  const [remarks, setRemarks] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === "edit" && asset) {
      setAssetCodePreview(asset.assetCode);
      setAssetName(asset.assetName);
      setCategory(asset.category);
      setBrand(asset.brand ?? "");
      setModel(asset.model ?? "");
      setSerialNumber(asset.serialNumber ?? "");
      setPurchaseDate(toDateInputValue(asset.purchaseDate));
      setWarrantyExpiryDate(toDateInputValue(asset.warrantyExpiryDate));
      setRemarks(asset.remarks ?? "");
    } else {
      setAssetCodePreview("Auto-generated");
      setAssetName("");
      setCategory("");
      setBrand("");
      setModel("");
      setSerialNumber("");
      setPurchaseDate("");
      setWarrantyExpiryDate("");
      setRemarks("");

      getNextAssetCodePreview()
        .then((res) => {
          if (res?.assetCode) setAssetCodePreview(res.assetCode);
        })
        .catch(() => {
          setAssetCodePreview("Auto-generated");
        });
    }
  }, [isOpen, mode, asset]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = assetName.trim();
    const trimmedCategory = category.trim();

    if (!trimmedName) {
      toast.error("Asset name is required.");
      return;
    }
    if (!trimmedCategory) {
      toast.error("Category is required.");
      return;
    }
    if (purchaseDate && warrantyExpiryDate && warrantyExpiryDate < purchaseDate) {
      toast.error("Warranty expiry date cannot be before purchase date.");
      return;
    }

    const payload: AssetMasterPayload = {
      assetName: trimmedName,
      category: trimmedCategory,
      brand: brand.trim() ? brand.trim() : null,
      model: model.trim() ? model.trim() : null,
      serialNumber: serialNumber.trim() ? serialNumber.trim() : null,
      purchaseDate: purchaseDate ? purchaseDate : null,
      warrantyExpiryDate: warrantyExpiryDate ? warrantyExpiryDate : null,
      remarks: remarks.trim() ? remarks.trim() : null,
    };

    setIsSaving(true);
    try {
      if (mode === "edit" && asset) {
        await updateAsset(asset.assetID, payload);
        toast.success("Asset updated successfully!");
      } else {
        await createAsset(payload);
        toast.success("Asset created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit" ? "Failed to update asset." : "Failed to create asset.";
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message || err.response?.data?.title || fallback
        : fallback;
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-[#172B4D]">
            {mode === "edit" ? "Edit Asset" : "Add New Asset"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Asset Code
              </label>
              <input
                type="text"
                value={assetCodePreview}
                disabled
                className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm font-semibold text-slate-600 outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Asset Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={assetName}
                onChange={(e) => setAssetName(e.target.value)}
                maxLength={200}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="e.g., Dell Latitude 5430"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Category <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="e.g., Laptop, Mobile, ID Card"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Brand
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="e.g., Dell, HP, Apple"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="e.g., Latitude 5430"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Serial Number
              </label>
              <input
                type="text"
                value={serialNumber}
                onChange={(e) => setSerialNumber(e.target.value)}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="e.g., SN-987654321"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Warranty Expiry Date
              </label>
              <input
                type="date"
                value={warrantyExpiryDate}
                onChange={(e) => setWarrantyExpiryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Remarks
              </label>
              <textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                maxLength={2000}
                rows={3}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white"
                placeholder="Additional asset details or notes..."
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-500 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-600 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white hover:bg-[#103454] transition cursor-pointer disabled:opacity-50"
            >
              {isSaving && <Loader2 className="animate-spin" size={16} />}
              {isSaving
                ? "Saving..."
                : mode === "edit"
                ? "Save Changes"
                : "Create Asset"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AssetFormModal;
