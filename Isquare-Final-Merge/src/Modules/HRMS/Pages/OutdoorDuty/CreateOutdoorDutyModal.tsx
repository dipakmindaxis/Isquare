import React, { useEffect, useState } from "react";
import { AlertCircle, Briefcase, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import {
  createOutdoorDuty,
  extractOutdoorDutyError,
} from "./Services/OutdoorDutyService";

interface CreateOutdoorDutyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const getTodayIso = (): string => {
  const d = new Date();
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const CreateOutdoorDutyModal: React.FC<CreateOutdoorDutyModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [fromDate, setFromDate] = useState<string>(getTodayIso());
  const [toDate, setToDate] = useState<string>(getTodayIso());
  const [description, setDescription] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    const today = getTodayIso();
    setFromDate(today);
    setToDate(today);
    setDescription("");
    setErrorMsg("");
  }, [isOpen]);

  if (!isOpen) return null;

  const totalDays =
    fromDate && toDate && toDate >= fromDate
      ? Math.round(
          (new Date(toDate).getTime() - new Date(fromDate).getTime()) /
            (1000 * 60 * 60 * 24),
        ) + 1
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!fromDate || !toDate) {
      const msg = "From Date and To Date are required.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    if (toDate < fromDate) {
      const msg = "To Date cannot be earlier than From Date.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      const msg = "Description is required.";
      setErrorMsg(msg);
      toast.error(msg);
      return;
    }

    setIsSaving(true);
    try {
      await createOutdoorDuty({
        fromDate,
        toDate,
        description: trimmedDesc,
      });
      toast.success("Outdoor Duty request submitted successfully.");
      onSuccess();
      onClose();
    } catch (err) {
      const msg = extractOutdoorDutyError(
        err instanceof Error ? err : String(err),
        "Failed to submit Outdoor Duty request.",
      );
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#153E63]/10 text-[#153E63]">
              <Briefcase className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#153E63]">
                New Outdoor Duty Request
              </h3>
              <p className="text-xs text-slate-500">
                Submit outdoor visit details for approval
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {errorMsg !== "" && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                From Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  const v = e.target.value;
                  setFromDate(v);
                  if (toDate < v) setToDate(v);
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                To Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
              />
            </div>
          </div>

          {totalDays > 0 && (
            <div className="rounded-xl border border-[#FF7900]/25 bg-[#FF7900]/10 px-3.5 py-2 text-xs font-semibold text-[#153E63]">
              Duration: {totalDays} Day{totalDays === 1 ? "" : "s"}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Description / Purpose <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter client visit location, purpose, or remarks..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#153E63] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#103454] disabled:opacity-60 cursor-pointer"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isSaving ? "Submitting..." : "Submit Request"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateOutdoorDutyModal;
