import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  createStatutorySetting,
  updateStatutorySetting,
  type StatutorySettingItem,
} from "./Services/StatutorySettingService";

export type StatutoryModalMode = "add" | "edit" | "view";

interface StatutorySettingModalProps {
  isOpen: boolean;
  mode: StatutoryModalMode;
  onClose: () => void;
  onSuccess: () => void;
  setting: StatutorySettingItem | null;
}

const StatutorySettingModal: React.FC<StatutorySettingModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSuccess,
  setting,
}) => {
  const isView = mode === "view";
  const [settingName, setSettingName] = useState("");
  const [settingValue, setSettingValue] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (setting && (mode === "edit" || mode === "view")) {
      setSettingName(setting.settingName);
      setSettingValue(setting.settingValue);
      setEffectiveDate(setting.effectiveDate.slice(0, 10));
    } else {
      setSettingName("");
      setSettingValue("");
      setEffectiveDate(new Date().toISOString().slice(0, 10));
    }
  }, [isOpen, mode, setting]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView) {
      onClose();
      return;
    }

    const trimmedName = settingName.trim();
    const trimmedValue = settingValue.trim();

    if (!trimmedName) {
      toast.error("Setting name is required.");
      return;
    }
    if (!trimmedValue) {
      toast.error("Setting value is required.");
      return;
    }
    if (!effectiveDate) {
      toast.error("Effective date is required.");
      return;
    }

    setIsSaving(true);
    try {
      if (mode === "edit" && setting) {
        await updateStatutorySetting(setting.id, {
          settingName: trimmedName,
          settingValue: trimmedValue,
          effectiveDate,
          rowVersion: setting.rowVersion || null,
        });
        toast.success("Statutory setting updated successfully!");
      } else {
        await createStatutorySetting({
          settingName: trimmedName,
          settingValue: trimmedValue,
          effectiveDate,
        });
        toast.success("Statutory setting created successfully!");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const fallback =
        mode === "edit"
          ? "Failed to update statutory setting."
          : "Failed to create statutory setting.";
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message || err.response?.data?.title || fallback
        : fallback;
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  };

  const title =
    mode === "add"
      ? "Add Statutory Setting"
      : mode === "edit"
      ? "Edit Statutory Setting"
      : "Statutory Setting Details";

  return (
    <div className="fixed inset-0 bg-black/60 flex justify-center items-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center border-b border-slate-200 px-6 py-4">
          <h2 className="text-lg font-bold text-[#172B4D]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Setting Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={settingName}
                onChange={(e) => setSettingName(e.target.value)}
                disabled={isView}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="e.g., PF_RATE, ESIC_EMPLOYEE_RATE"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Setting Value <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={settingValue}
                onChange={(e) => setSettingValue(e.target.value)}
                disabled={isView}
                maxLength={100}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                placeholder="e.g., 12%, 15000"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Effective Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                disabled={isView}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 shadow-xs outline-none transition focus:border-[#153E63] focus:bg-white disabled:opacity-75"
                required
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-slate-500 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-600 transition cursor-pointer"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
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
                  : "Create"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default StatutorySettingModal;
