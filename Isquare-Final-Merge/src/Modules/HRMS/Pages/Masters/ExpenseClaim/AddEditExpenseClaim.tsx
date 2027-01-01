
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Plus,
  Trash2,
  Upload,
  X,
  FileText,
  Loader2,
  Save,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";

import {
  createExpenseClaim,
  getExpenseClaimById,
  updateExpenseClaim,
  type ExpenseClaimPayload,
  type ExpenseClaimDetailPayload,
} from "./Service/ExpenseClaimService";

import {
  getAllExpenseTypes,
  type ExpenseTypeItem,
} from "../ExpenseType/Services/ExpenseTypeService";

interface ExistingDocument {
  id: number;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
}

interface ExpenseDetailForm {
  id?: number;
  expenseTypeID: number;
  amount: string;
  remarks: string;
  existingDocuments: ExistingDocument[];
  removedDocumentIds: number[];
  files: File[];
}

interface ClaimForm {
  claimTitle: string;
  startDate: string;
  endDate: string;
  purpose: string;
  details: ExpenseDetailForm[];
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

const emptyDetail = (): ExpenseDetailForm => ({
  expenseTypeID: 0,
  amount: "",
  remarks: "",
  existingDocuments: [],
  removedDocumentIds: [],
  files: [],
});

const initialForm: ClaimForm = {
  claimTitle: "",
  startDate: "",
  endDate: "",
  purpose: "",
  details: [emptyDetail()],
};

const inputClass =
  "w-full border border-gray-300 rounded-lg px-4 py-2.5 outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-orange-200 transition bg-white text-sm text-gray-700 placeholder:text-gray-400 min-h-[44px]";

const labelClass =
  "text-[11px] font-extrabold text-gray-500 uppercase mb-1.5 tracking-widest block";

const formatDateForInput = (date?: string | null) => {
  if (!date) return "";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "";

  const year = parsedDate.getFullYear();
  const month = String(parsedDate.getMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} Bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const AddEditExpenseClaim: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const isEditMode = Boolean(id);
  const claimId = Number(id);

  const [form, setForm] = useState<ClaimForm>(initialForm);
  const [expenseTypes, setExpenseTypes] = useState<ExpenseTypeItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rowVersionBase64, setRowVersionBase64] = useState("");

  const totalAmount = useMemo(() => {
    return form.details.reduce((total, detail) => {
      const amount = Number(detail.amount);

      return total + (Number.isFinite(amount) ? amount : 0);
    }, 0);
  }, [form.details]);

  useEffect(() => {
    const initializeForm = async () => {
      try {
        setLoading(true);

        const expenseTypeResponse = await getAllExpenseTypes();

        const activeExpenseTypes = Array.isArray(expenseTypeResponse)
          ? expenseTypeResponse.filter((item) => !item.isDeleted)
          : [];

        setExpenseTypes(activeExpenseTypes);

        if (isEditMode) {
          if (!claimId || Number.isNaN(claimId)) {
            toast.error("Invalid expense claim ID.");
            navigate("/hrms/expense-claims");
            return;
          }

          const claim = await getExpenseClaimById(claimId);

          console.log("Edit API Response:", claim);
          console.log("Edit API Status:", JSON.stringify(claim.status));
          console.log(
            "Edit API Normalized Status:",
            JSON.stringify(claim.status?.trim().toLowerCase())
          );

          if (claim.status?.toLowerCase() !== "pending") {
            toast.error("Only pending expense claims can be edited.");
            navigate("/hrms/expense-claims");
            return;
          }

          setRowVersionBase64(claim.rowVersionBase64 ?? "");

          setForm({
            claimTitle: claim.claimTitle ?? "",
            startDate: formatDateForInput(claim.startDate),
            endDate: formatDateForInput(claim.endDate),
            purpose: claim.purpose ?? "",
            details:
              claim.details && claim.details.length > 0
                ? claim.details.map((detail) => ({
                  id: detail.id,
                  expenseTypeID: detail.expenseTypeID,
                  amount: String(detail.amount ?? ""),
                  remarks: detail.remarks ?? "",
                  existingDocuments: (detail.documents ?? []).map(
                    (document) => ({
                      id: document.id,
                      originalFileName: document.originalFileName,
                      contentType: document.contentType,
                      fileSizeBytes: document.fileSizeBytes,
                    })
                  ),
                  removedDocumentIds: [],
                  files: [],
                }))
                : [emptyDetail()],
          });
        }
      } catch (error: any) {
        console.error("Error initializing expense claim form:", error);

        toast.error(
          error?.response?.data?.message ||
          "Failed to load expense claim details."
        );

        if (isEditMode) {
          navigate("/hrms/expense-claims");

        }
      } finally {
        setLoading(false);
      }
    };

    initializeForm();
  }, [claimId, isEditMode, navigate]);

  const updateFormField = (
    field: keyof ClaimForm,
    value: string
  ) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const updateDetail = (
    index: number,
    field: keyof ExpenseDetailForm,
    value: any
  ) => {
    setForm((previous) => {
      const updatedDetails = [...previous.details];

      updatedDetails[index] = {
        ...updatedDetails[index],
        [field]: value,
      };

      return {
        ...previous,
        details: updatedDetails,
      };
    });
  };

  const handleAddDetail = () => {
    setForm((previous) => ({
      ...previous,
      details: [...previous.details, emptyDetail()],
    }));
  };

  const handleRemoveDetail = (index: number) => {
    if (form.details.length === 1) {
      toast.warning("At least one expense detail is required.");
      return;
    }

    setForm((previous) => ({
      ...previous,
      details: previous.details.filter((_, i) => i !== index),
    }));
  };

  const handleFileChange = (
    index: number,
    selectedFiles: FileList | null
  ) => {
    if (!selectedFiles || selectedFiles.length === 0) return;

    const validFiles: File[] = [];
    const currentFiles = form.details[index].files;

    Array.from(selectedFiles).forEach((file) => {
      const extension = file.name.split(".").pop()?.toLowerCase();

      const isAllowed =
        ALLOWED_FILE_TYPES.includes(file.type) ||
        ["pdf", "jpg", "jpeg", "png"].includes(extension ?? "");

      if (!isAllowed) {
        toast.error(`${file.name}: Only PDF, JPG and PNG files are allowed.`);
        return;
      }

      if (file.size > MAX_FILE_SIZE) {
        toast.error(`${file.name}: File size must not exceed 10 MB.`);
        return;
      }

      const alreadySelected = [...currentFiles, ...validFiles].some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified
      );

      if (!alreadySelected) {
        validFiles.push(file);
      }
    });

    if (validFiles.length > 0) {
      updateDetail(index, "files", [...currentFiles, ...validFiles]);
    }
  };

  const removeNewFile = (detailIndex: number, fileIndex: number) => {
    const updatedFiles = form.details[detailIndex].files.filter(
      (_, index) => index !== fileIndex
    );

    updateDetail(detailIndex, "files", updatedFiles);
  };

  const removeExistingDocument = (
    detailIndex: number,
    documentId: number
  ) => {
    const detail = form.details[detailIndex];

    updateDetail(
      detailIndex,
      "existingDocuments",
      detail.existingDocuments.filter(
        (document) => document.id !== documentId
      )
    );

    updateDetail(detailIndex, "removedDocumentIds", [
      ...detail.removedDocumentIds,
      documentId,
    ]);
  };

  const validateForm = () => {
    if (!form.claimTitle.trim()) {
      toast.error("Please enter claim title.");
      return false;
    }

    if (!form.startDate) {
      toast.error("Please select start date.");
      return false;
    }

    if (!form.endDate) {
      toast.error("Please select end date.");
      return false;
    }

    if (new Date(form.endDate) < new Date(form.startDate)) {
      toast.error("End date cannot be earlier than start date.");
      return false;
    }

    if (!form.purpose.trim()) {
      toast.error("Please enter claim purpose.");
      return false;
    }

    if (form.details.length === 0) {
      toast.error("Please add at least one expense detail.");
      return false;
    }

    for (let index = 0; index < form.details.length; index++) {
      const detail = form.details[index];

      if (!detail.expenseTypeID) {
        toast.error(`Please select expense type in row ${index + 1}.`);
        return false;
      }

      const amount = Number(detail.amount);

      if (!detail.amount || !Number.isFinite(amount) || amount <= 0) {
        toast.error(`Please enter a valid amount in row ${index + 1}.`);
        return false;
      }

      if (amount > 999999999) {
        toast.error(`Amount is too large in row ${index + 1}.`);
        return false;
      }
    }

    if (totalAmount <= 0) {
      toast.error("Total amount must be greater than zero.");
      return false;
    }

    return true;
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!validateForm()) return;

    try {
      setSaving(true);

      const details: ExpenseClaimDetailPayload[] = form.details.map(
        (detail) => ({
          id: detail.id,
          expenseTypeID: detail.expenseTypeID,
          amount: Number(detail.amount),
          remarks: detail.remarks.trim(),
          keepDocumentIds: detail.existingDocuments.map(
            (document) => document.id
          ),
          files: detail.files,
        })
      );

      const payload: ExpenseClaimPayload = {
        claimTitle: form.claimTitle.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        purpose: form.purpose.trim(),
        rowVersionBase64: isEditMode ? rowVersionBase64 : undefined,
        details,
      };

      if (isEditMode) {
        await updateExpenseClaim(claimId, payload);
        toast.success("Expense claim updated successfully.");
      } else {
        await createExpenseClaim(payload);
        toast.success("Expense claim submitted successfully.");
      }

      navigate("/hrms/expense-claims");
    } catch (error: any) {
      console.error("Error saving expense claim:", error);

      const message =
        error?.response?.data?.message ||
        error?.response?.data?.title ||
        error?.message;

      toast.error(message || "Failed to save expense claim.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex items-center gap-2 text-[#FF7900]">
          <Loader2 size={22} className="animate-spin" />
          <span className="text-sm font-medium text-gray-600">
            Loading expense claim...
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden mb-8"
        >
          {/* Header */}
          <div className="flex justify-between items-center bg-[#FF7900] text-white px-5 sm:px-6 py-4 border-b border-[#e06800]">
            <div className="flex items-center gap-3 min-w-0">


              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Receipt size={21} className="shrink-0" />
                  <h2 className="text-lg sm:text-xl font-bold truncate">
                    {isEditMode ? "Edit Expense Claim" : "Add Expense Claim"}
                  </h2>
                </div>

                <p className="text-xs sm:text-sm text-white/85 mt-1">
                  {isEditMode
                    ? "Update your expense claim details."
                    : "Enter your expense details and submit your claim."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/hrms/expense-claims")}
              className="text-white/80 hover:text-white p-1.5 hover:bg-white/10 rounded-lg transition shrink-0"
              title="Close"
            >
              <X size={21} />
            </button>
          </div>

          {/* Single Form Body */}
          <div className="p-5 sm:p-8 bg-gray-50/60 space-y-8">

            {/* Claim Information */}
            <section className="space-y-5">
              <h3 className="flex items-center gap-2.5 text-[#FF7900] font-bold text-base border-b border-orange-100 pb-3">
                <FileText size={19} />
                Claim Information
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
                <div>
                  <label className={labelClass}>
                    Claim Title <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={form.claimTitle}
                    onChange={(e) =>
                      updateFormField("claimTitle", e.target.value)
                    }
                    maxLength={200}
                    placeholder="Enter claim title"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Start Date <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) =>
                      updateFormField("startDate", e.target.value)
                    }
                    max={form.endDate || undefined}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    End Date <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) =>
                      updateFormField("endDate", e.target.value)
                    }
                    min={form.startDate || undefined}
                    className={inputClass}
                  />
                </div>

                <div className="md:col-span-1">
                  <label className={labelClass}>
                    Purpose <span className="text-red-500">*</span>
                  </label>

                  <textarea
                    rows={3}
                    value={form.purpose}
                    onChange={(e) =>
                      updateFormField("purpose", e.target.value)
                    }
                    maxLength={1000}
                    placeholder="Enter purpose of expense claim"
                    className={`${inputClass} min-h-[90px] max-w-sm resize-y`}
                  />
                </div>
              </div>
            </section>

            {/* Expense Details */}
            <section className="space-y-5">
              <div className="border-b border-orange-100 pb-3">
                <h3 className="flex items-center gap-2.5 text-[#FF7900] font-bold text-base">
                  <Receipt size={19} />
                  Expense Details
                </h3>
              </div>

             <div className="space-y-6">
  {form.details.map((detail, index) => (
    <div
      key={detail.id ?? `new-${index}`}
      className="space-y-3"
    >
      <div className="border border-gray-200 rounded-xl overflow-hidden bg-white">
        {/* Expense Detail Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-gray-50 border-b border-gray-200">
          <h4 className="text-sm font-bold text-[#153E63]">
            Expense #{index + 1}
          </h4>

          <button
            type="button"
            onClick={() => handleRemoveDetail(index)}
            className="flex items-center gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition"
            title="Remove expense detail"
          >
            <Trash2 size={15} />
            Remove
          </button>
        </div>

        {/* Three Fields Per Row */}
        <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5">
          {/* Expense Type */}
          <div>
            <label className={labelClass}>
              Expense Type <span className="text-red-500">*</span>
            </label>

            <select
              value={detail.expenseTypeID || ""}
              onChange={(e) =>
                updateDetail(index, "expenseTypeID", Number(e.target.value))
              }
              className={inputClass}
            >
              <option value="">Select Expense Type</option>
              {expenseTypes.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.expenseTypeName}
                </option>
              ))}
            </select>

            {expenseTypes.length === 0 && (
              <p className="text-xs text-amber-600 mt-1.5">
                No active expense types available.
              </p>
            )}
          </div>

          {/* Amount */}
          <div>
            <label className={labelClass}>
              Amount (₹) <span className="text-red-500">*</span>
            </label>

            <input
              type="number"
              min="1"
              max="999999999"
              step="1"
              value={detail.amount}
              onChange={(e) =>
                updateDetail(index, "amount", e.target.value)
              }
              placeholder="Enter amount"
              className={inputClass}
            />
          </div>

          {/* Remarks */}
          <div>
            <label className={labelClass}>Remarks</label>

            <input
              type="text"
              value={detail.remarks}
              onChange={(e) =>
                updateDetail(index, "remarks", e.target.value)
              }
              maxLength={500}
              placeholder="Enter remarks (optional)"
              className={inputClass}
            />
          </div>

          {/* Existing Documents */}
          {detail.existingDocuments.length > 0 && (
            <div className="md:col-span-2 lg:col-span-3 space-y-3">
              <label className={labelClass}>
                Existing Documents
              </label>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {detail.existingDocuments.map((document) => (
                  <div
                    key={document.id}
                    className="flex items-center justify-between gap-3 p-3 bg-orange-50/50 border border-orange-100 rounded-lg"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        size={18}
                        className="text-[#FF7900] shrink-0"
                      />

                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-700 truncate">
                          {document.originalFileName}
                        </p>

                        <p className="text-xs text-gray-500 mt-0.5">
                          {formatFileSize(document.fileSizeBytes)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        removeExistingDocument(index, document.id)
                      }
                      title="Remove existing document"
                      className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg bg-white text-red-600 border border-red-100 hover:bg-red-50 transition"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Upload Documents */}
          <div className="md:col-span-1 space-y-3">
            <label className={labelClass}>
              Attach Bills / Documents
            </label>

            <label className="flex max-w-sm flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-orange-200 rounded-xl bg-orange-50/30 cursor-pointer hover:bg-orange-50 hover:border-[#FF7900] transition">
              <div className="w-11 h-11 rounded-full bg-orange-100 flex items-center justify-center">
                <Upload size={22} className="text-[#FF7900]" />
              </div>

              <span className="text-sm font-bold text-gray-700">
                Click to upload documents
              </span>

              <span className="text-xs text-gray-500 text-center">
                PDF, JPG, JPEG, PNG (Maximum 10 MB per file)
              </span>

              <input
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  handleFileChange(index, e.target.files);
                  e.target.value = "";
                }}
              />
            </label>

            {detail.files.length > 0 && (
              <div className="grid grid-cols-1 gap-3 max-w-sm">
                {detail.files.map((file, fileIndex) => (
                  <div
                    key={`${file.name}-${file.lastModified}-${fileIndex}`}
                    className="flex items-center justify-between gap-3 p-3 border border-gray-200 rounded-lg bg-white"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText
                        size={18}
                        className="text-[#FF7900] shrink-0"
                      />

                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-700 truncate">
                          {file.name}
                        </p>

                        <p className="text-xs text-gray-500 mt-0.5">
                          {formatFileSize(file.size)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeNewFile(index, fileIndex)}
                      title="Remove file"
                      className="w-8 h-8 shrink-0 flex items-center justify-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  ))}

  {/* Only One Add Expense Button - Outside map */}
  <div className="flex justify-start">
    <button
      type="button"
      onClick={handleAddDetail}
      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#FF7900] text-white text-sm font-semibold hover:bg-[#e96f00] transition shadow-sm"
    >
      <Plus size={16} />
      Add Expense
    </button>
  </div>
</div>
              
            </section>

            {/* Total Amount */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-gray-200 pt-5">
              <span className="text-sm font-bold text-gray-600 uppercase tracking-wide">
                Total Claim Amount
              </span>

              <span className="text-2xl font-extrabold text-[#FF7900]">
                ₹{" "}
                {totalAmount.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="p-5 bg-gray-50 flex flex-col-reverse sm:flex-row justify-end gap-3 border-t border-gray-200">
            <button
              type="button"
              disabled={saving}
              onClick={() => navigate("/hrms/expense-claims")}
              className="px-5 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-100 transition disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || expenseTypes.length === 0}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#FF7900] text-white text-sm font-bold hover:bg-[#e96f00] transition shadow-sm disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}

              {saving
                ? "Saving..."
                : isEditMode
                  ? "Update Claim"
                  : "Submit Claim"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddEditExpenseClaim;
