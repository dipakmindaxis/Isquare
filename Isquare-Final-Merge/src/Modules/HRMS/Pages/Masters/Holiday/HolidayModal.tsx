import React, { useState, useEffect } from "react";
import axios from "axios";
import { X, Loader2, Calendar } from "lucide-react";
import { toast } from "sonner";
import {
  createHoliday,
  updateHoliday,
  type HolidayItem,
} from "./Services/HolidayService";

export type HolidayModalMode = "add" | "edit" | "view";

interface HolidayModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  item: HolidayItem | null;
  mode: HolidayModalMode;
  defaultYear: number;
}

const toDateInputValue = (value: string): string => {
  if (!value) return "";
  return value.split("T")[0];
};

const HolidayModal: React.FC<HolidayModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  item,
  mode,
  defaultYear,
}) => {
  const isView = mode === "view";
  const isEdit = mode === "edit";

  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [year, setYear] = useState(defaultYear);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (item) {
      const formattedDate = toDateInputValue(item.date);
      setDate(formattedDate);
      setDescription(item.description);
      setYear(item.year);
    } else {
      setDate(`${defaultYear}-01-01`);
      setDescription("");
      setYear(defaultYear);
    }
  }, [isOpen, item, defaultYear]);

  if (!isOpen) return null;

  const handleDateChange = (value: string) => {
    setDate(value);
    if (value) {
      const parsedYear = Number(value.split("-")[0]);
      if (!Number.isNaN(parsedYear) && parsedYear > 1900) {
        setYear(parsedYear);
      }
    }
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!date.trim()) {
      nextErrors.date = "Holiday date is required.";
    }
    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      nextErrors.description = "Holiday description is required.";
    } else if (trimmedDesc.length < 2 || trimmedDesc.length > 100) {
      nextErrors.description = "Description must be between 2 and 100 characters.";
    }
    if (!year || year < 1900 || year > 2100) {
      nextErrors.year = "Valid year is required.";
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isView || !validate()) return;

    setIsSubmitting(true);
    try {
      const payload = {
        id: item ? item.id : 0,
        date: `${date}T00:00:00`,
        description: description.trim(),
        year,
        isDeleted: false,
      };

      if (isEdit && item) {
        await updateHoliday(item.id, payload);
        toast.success("Holiday updated successfully.");
      } else {
        await createHoliday(payload);
        toast.success("Holiday created successfully.");
      }
      onSuccess();
      onClose();
    } catch (err) {
      const message = axios.isAxiosError<{ message?: string; title?: string }>(err)
        ? err.response?.data?.message ||
          err.response?.data?.title ||
          "Failed to save holiday."
        : "Failed to save holiday.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalTitle = isView
    ? "View Holiday"
    : isEdit
      ? "Edit Holiday"
      : "Add Holiday";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">{modalTitle}</h3>
              <p className="text-xs text-slate-500">
                Manage organization holiday calendar entry
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Holiday Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => handleDateChange(e.target.value)}
              disabled={isView}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
            />
            {errors.date && (
              <p className="mt-1 text-xs font-medium text-red-500">{errors.date}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Year <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              disabled={isView}
              min={1900}
              max={2100}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
            />
            {errors.year && (
              <p className="mt-1 text-xs font-medium text-red-500">{errors.year}</p>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Description <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isView}
              maxLength={100}
              placeholder="e.g., Independence Day"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-[#153E63] disabled:bg-slate-50 disabled:text-slate-600"
            />
            {errors.description && (
              <p className="mt-1 text-xs font-medium text-red-500">
                {errors.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              {isView ? "Close" : "Cancel"}
            </button>
            {!isView && (
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#10304d] disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isEdit ? "Update Holiday" : "Save Holiday"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};

export default HolidayModal;
