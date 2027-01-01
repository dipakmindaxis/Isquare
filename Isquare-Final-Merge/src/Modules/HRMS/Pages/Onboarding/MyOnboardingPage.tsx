import React, { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  CheckCircle2,
  CheckSquare,
  Download,
  Eye,
  FileText,
  Loader2,
  Square,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  completeMyOnboarding,
  getMyOnboarding,
  updateMyOnboardingChecklistItem,
  type EmployeeOnboardingChecklistItem,
  type OnboardingDetailItem,
} from "./Services/OnboardingService";
import {
  downloadDocument,
  getDocumentsByEmployeeId,
  uploadDocument,
  type EmployeeDocument,
} from "../Employee/Services/EmployeeDocumentService";
import DocumentPreviewModal, {
  deduplicateEmployeeDocuments,
  triggerBlobDownload,
} from "./DocumentPreviewModal";

const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".pdf"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

const findMatchingDoc = (
  docs: EmployeeDocument[],
  checklistName: string,
): EmployeeDocument | null => {
  const target = checklistName.trim().toLowerCase();
  if (!target) return null;
  for (const doc of docs) {
    const name = doc.documentName.trim().toLowerCase();
    if (
      name === target ||
      name.startsWith(`${target} `) ||
      name.startsWith(`${target} (`)
    ) {
      return doc;
    }
  }
  return null;
};

const MyOnboardingPage: React.FC = () => {
  const [record, setRecord] = useState<OnboardingDetailItem | null>(null);
  const [documents, setDocuments] = useState<EmployeeDocument[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [isCompleting, setIsCompleting] = useState<boolean>(false);

  const [extraDocName, setExtraDocName] = useState<string>("");
  const [extraDocFile, setExtraDocFile] = useState<File | null>(null);
  const [isUploadingExtra, setIsUploadingExtra] = useState<boolean>(false);

  const [previewDoc, setPreviewDoc] = useState<EmployeeDocument | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const onboarding = await getMyOnboarding();
      setRecord(onboarding);
      if (onboarding) {
        try {
          const docs = await getDocumentsByEmployeeId(onboarding.employeeID);
          setDocuments(deduplicateEmployeeDocuments(docs));
        } catch {
          setDocuments([]);
        }
      } else {
        setDocuments([]);
      }
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to load your onboarding details."
        : "Failed to load your onboarding details.";
      toast.error(msg);
      setRecord(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const validateFile = (file: File): boolean => {
    if (file.size > MAX_FILE_BYTES) {
      toast.error("File size must be 5 MB or less.");
      return false;
    }
    const lower = file.name.toLowerCase();
    const ok = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
    if (!ok) {
      toast.error("Only .jpg, .jpeg, .png, and .pdf files are allowed.");
      return false;
    }
    return true;
  };

  const handleChecklistUpload = async (
    item: EmployeeOnboardingChecklistItem,
    file: File,
  ) => {
    if (!record || !validateFile(file)) return;
    setBusyItemId(item.id);
    try {
      const formData = new FormData();
      formData.append("employeeID", String(record.employeeID));
      formData.append("documentName", item.checklistName);
      formData.append("file", file);
      await uploadDocument(formData);
      toast.success(`Uploaded document for "${item.checklistName}".`);
      await loadData();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload document.";
      toast.error(msg);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleToggleItem = async (item: EmployeeOnboardingChecklistItem) => {
    if (!record) return;
    if (!item.isCompleted && item.requiresDocument && !item.hasUploadedDocument) {
      toast.error(
        `Please upload the required document for "${item.checklistName}" first.`,
      );
      return;
    }
    setBusyItemId(item.id);
    try {
      const updated = await updateMyOnboardingChecklistItem(item.id, {
        isCompleted: !item.isCompleted,
        remarks: item.remarks,
      });
      setRecord(updated);
      toast.success(
        `"${item.checklistName}" marked as ${!item.isCompleted ? "completed" : "pending"}.`,
      );
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to update checklist item."
        : "Failed to update checklist item.";
      toast.error(msg);
    } finally {
      setBusyItemId(null);
    }
  };

  const handleDownload = async (doc: EmployeeDocument) => {
    try {
      const blob = await downloadDocument(doc.id);
      const lower = doc.filePath.toLowerCase();
      const ext = lower.includes(".") ? lower.slice(lower.lastIndexOf(".")) : "";
      const fileName = doc.documentName.endsWith(ext)
        ? doc.documentName
        : `${doc.documentName}${ext}`;
      triggerBlobDownload(blob, fileName);
    } catch {
      toast.error("Failed to download document.");
    }
  };

  const handleExtraUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;
    if (!extraDocName.trim() || !extraDocFile) {
      toast.error("Please enter document name and select a file.");
      return;
    }
    if (!validateFile(extraDocFile)) return;
    setIsUploadingExtra(true);
    try {
      const formData = new FormData();
      formData.append("employeeID", String(record.employeeID));
      formData.append("documentName", extraDocName.trim());
      formData.append("file", extraDocFile);
      await uploadDocument(formData);
      toast.success("Additional document uploaded.");
      setExtraDocName("");
      setExtraDocFile(null);
      await loadData();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to upload document.";
      toast.error(msg);
    } finally {
      setIsUploadingExtra(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    if (!record) return;
    setIsCompleting(true);
    try {
      const updated = await completeMyOnboarding();
      setRecord(updated);
      toast.success("Onboarding completed successfully!");
    } catch (err) {
      const msg = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message || "Failed to complete onboarding."
        : "Failed to complete onboarding.";
      toast.error(msg);
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Loader2 className="mr-2 h-6 w-6 animate-spin text-[#153E63]" />
        <span className="text-sm text-slate-600">Loading your onboarding...</span>
      </div>
    );
  }

  if (!record) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
          <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <h2 className="text-xl font-bold text-[#153E63]">
            No Active Onboarding
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            You currently do not have an active onboarding checklist assigned.
          </p>
        </div>
      </div>
    );
  }

  const isCompleted = record.status.toLowerCase() === "completed";

  return (
    <div className="mx-auto max-w-[1400px] space-y-5 p-4 sm:p-6">
      {/* Profile Summary Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[#153E63]">My Onboarding</h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {record.employeeName} ({record.employeeCode})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                isCompleted
                  ? "bg-emerald-100 text-emerald-700"
                  : record.status === "In Progress"
                    ? "bg-blue-100 text-[#153E63]"
                    : "bg-amber-100 text-amber-700"
              }`}
            >
              {record.status}
            </span>
            {!isCompleted && (
              <button
                type="button"
                disabled={isCompleting}
                onClick={handleCompleteOnboarding}
                className="inline-flex items-center gap-2 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-bold text-white hover:bg-[#FF7900] disabled:opacity-60 cursor-pointer"
              >
                {isCompleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                <span>Complete Onboarding</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <div>
            <span className="block text-xs font-semibold text-slate-400">
              Department
            </span>
            <span className="font-semibold text-slate-800">
              {record.departmentName || "-"}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold text-slate-400">
              Designation
            </span>
            <span className="font-semibold text-slate-800">
              {record.designationName || "-"}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold text-slate-400">
              Location
            </span>
            <span className="font-semibold text-slate-800">
              {record.workLocationName || "-"}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold text-slate-400">
              Reporting Manager
            </span>
            <span className="font-semibold text-slate-800">
              {record.reportingToName || "-"}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold text-slate-400">
              Joining Date
            </span>
            <span className="font-semibold text-slate-800">
              {record.joiningDate ? record.joiningDate.split("T")[0] : "-"}
            </span>
          </div>
          <div>
            <span className="block text-xs font-semibold text-slate-400">
              Probation End
            </span>
            <span className="font-semibold text-slate-800">
              {record.probationEndDate
                ? record.probationEndDate.split("T")[0]
                : "-"}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>
              Checklist Progress ({record.completedChecklistItems}/
              {record.totalChecklistItems})
            </span>
            <span>{record.progress}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[#FF7900] transition-all"
              style={{ width: `${record.progress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Checklist Items */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-3 text-lg font-bold text-[#153E63]">
          Assigned Checklist
        </h2>
        <div className="divide-y divide-slate-100">
          {record.checklistItems.map((item) => {
            const matchedDoc = item.requiresDocument
              ? findMatchingDoc(documents, item.checklistName)
              : null;
            const isBusy = busyItemId === item.id;

            return (
              <div
                key={item.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    disabled={isBusy || isCompleted}
                    onClick={() => handleToggleItem(item)}
                    className="mt-0.5 text-[#153E63] disabled:opacity-50 cursor-pointer"
                    title="Toggle completion"
                  >
                    {isBusy ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : item.isCompleted ? (
                      <CheckSquare className="h-5 w-5 text-emerald-600" />
                    ) : (
                      <Square className="h-5 w-5 text-slate-400" />
                    )}
                  </button>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          item.isCompleted
                            ? "text-slate-400 line-through"
                            : "text-[#153E63]"
                        }`}
                      >
                        {item.checklistName}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                        {item.category}
                      </span>
                      {item.isMandatory && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Mandatory
                        </span>
                      )}
                      {item.requiresDocument && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                          Doc Required
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                {item.requiresDocument && (
                  <div className="flex flex-wrap items-center gap-2">
                    {matchedDoc && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(matchedDoc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Preview</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(matchedDoc)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#153E63] hover:bg-slate-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Download</span>
                        </button>
                      </>
                    )}
                    {!isCompleted && (
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#153E63] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FF7900]">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{matchedDoc ? "Replace" : "Upload"}</span>
                        <input
                          type="file"
                          className="hidden"
                          accept=".jpg,.jpeg,.png,.pdf"
                          onChange={(e) => {
                            const f = e.target.files ? e.target.files[0] : null;
                            if (f) handleChecklistUpload(item, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Additional Document Upload */}
      {!isCompleted && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="mb-3 text-lg font-bold text-[#153E63]">
            Upload Additional Document
          </h2>
          <form
            onSubmit={handleExtraUpload}
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={extraDocName}
              onChange={(e) => setExtraDocName(e.target.value)}
              placeholder="Document name (e.g., Experience Letter)"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#FF7900]"
            />
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={(e) =>
                setExtraDocFile(e.target.files ? e.target.files[0] : null)
              }
              className="text-xs text-slate-600"
            />
            <button
              type="submit"
              disabled={isUploadingExtra}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#153E63] px-4 py-2 text-sm font-bold text-white hover:bg-[#FF7900] disabled:opacity-60 cursor-pointer"
            >
              {isUploadingExtra ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>Upload</span>
            </button>
          </form>
        </div>
      )}

      <DocumentPreviewModal
        isOpen={previewDoc !== null}
        document={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
};

export default MyOnboardingPage;
