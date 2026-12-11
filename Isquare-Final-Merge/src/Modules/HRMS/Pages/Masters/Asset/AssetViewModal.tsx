import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  ASSET_STATUS_OPTIONS,
  updateAssetStatus,
  type AssetMasterItem,
} from "./Services/AssetMasterService";

interface AssetViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  asset: AssetMasterItem | null;
  canEdit: boolean;
}

const formatDisplayDate = (iso: string | null): string => {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const AssetViewModal: React.FC<AssetViewModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  asset,
  canEdit,
}) => {
  const [newStatus, setNewStatus] = useState("");
  const [statusRemarks, setStatusRemarks] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  useEffect(() => {
    if (isOpen && asset) {
      setNewStatus(asset.assetStatus);
      setStatusRemarks("");
    }
  }, [isOpen, asset]);

  if (!isOpen || !asset) return null;

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusRemarks.trim()) {
      toast.error("Remarks or reason is required for status changes.");
      return;
    }

    setIsUpdatingStatus(true);
    try {
      await updateAssetStatus(asset.assetID, {
        status: newStatus,
        remarks: statusRemarks.trim(),
      });
      toast.success(`Asset status updated to ${newStatus}.`);
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to update asset status."
        : "Failed to update asset status.";
      toast.error(message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-[#172B4D]">Asset Details</h2>
            <p className="text-xs font-medium text-slate-500">
              {asset.assetCode}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <DetailField label="Asset Code" value={asset.assetCode} />
            <DetailField label="Asset Name" value={asset.assetName} />
            <DetailField label="Category" value={asset.category} />
            <DetailField label="Status" value={asset.assetStatus} />
            <DetailField label="Brand" value={asset.brand || "-"} />
            <DetailField label="Model" value={asset.model || "-"} />
            <DetailField label="Serial Number" value={asset.serialNumber || "-"} />
            <DetailField
              label="Purchase Date"
              value={formatDisplayDate(asset.purchaseDate)}
            />
            <DetailField
              label="Warranty Expiry Date"
              value={formatDisplayDate(asset.warrantyExpiryDate)}
            />
            <DetailField
              label="Active"
              value={asset.isActive ? "Active" : "Inactive"}
            />
            <div className="sm:col-span-2">
              <DetailField label="Remarks" value={asset.remarks || "-"} />
            </div>
          </div>

          {asset.currentAllocation && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 mb-2">
                Current Allocation
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                <div>
                  <span className="font-medium text-slate-500">Employee: </span>
                  <span className="font-semibold text-[#172B4D]">
                    {asset.currentAllocation.employeeName} (
                    {asset.currentAllocation.employeeCode})
                  </span>
                </div>
                <div>
                  <span className="font-medium text-slate-500">
                    Allocated On:{" "}
                  </span>
                  <span>
                    {formatDisplayDate(asset.currentAllocation.allocationDate)}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-slate-500">
                    Expected Return:{" "}
                  </span>
                  <span>
                    {formatDisplayDate(
                      asset.currentAllocation.expectedReturnDate,
                    )}
                  </span>
                </div>
                <div>
                  <span className="font-medium text-slate-500">Status: </span>
                  <span className="font-semibold">
                    {asset.currentAllocation.allocationStatus}
                  </span>
                </div>
              </div>
            </div>
          )}

          {canEdit && (
            <form
              onSubmit={handleStatusUpdate}
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
            >
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#172B4D]">
                Update Asset Status
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    New Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                  >
                    {ASSET_STATUS_OPTIONS.map((statusOption) => (
                      <option key={statusOption} value={statusOption}>
                        {statusOption}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Reason / Remarks <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={statusRemarks}
                    onChange={(e) => setStatusRemarks(e.target.value)}
                    maxLength={1000}
                    placeholder="Reason for status change..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63]"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdatingStatus}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#FF7900] px-4 py-2 text-xs font-semibold text-white hover:bg-[#e56d00] transition cursor-pointer disabled:opacity-50"
                >
                  {isUpdatingStatus && (
                    <Loader2 className="animate-spin" size={14} />
                  )}
                  {isUpdatingStatus ? "Updating..." : "Update Status"}
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-4 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-500 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-600 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

interface DetailFieldProps {
  label: string;
  value: string;
}

const DetailField: React.FC<DetailFieldProps> = ({ label, value }) => (
  <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
    <div className="text-xs font-medium text-slate-500">{label}</div>
    <div className="mt-0.5 font-semibold text-[#172B4D] break-words">
      {value}
    </div>
  </div>
);

export default AssetViewModal;
