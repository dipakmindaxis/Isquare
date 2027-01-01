
import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  CheckCircle2,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  IndianRupee,
  Loader2,
  MessageSquare,
  ReceiptText,
  User,
  Building2,
  Wallet,
  X,
  XCircle,
  Clock,
} from "lucide-react";
import { toast } from "sonner";

import {
  getExpenseClaimById,
  fetchExpenseDocumentBlob,
  formatCurrencyINR,
} from "../Service/ExpenseClaimService";

import type {
  ExpenseClaim,
  ExpenseClaimDocument,
  ExpenseClaimDetail,
} from "../Service/ExpenseClaimService";

interface ViewExpenseClaimModalProps {
  isOpen: boolean;
  onClose: () => void;
  claimId: number | null;
  canReview: boolean;
  currentEmployeeId?: number;
  onApproveClick?: (claim: ExpenseClaim) => void;
  onRejectClick?: (claim: ExpenseClaim) => void;
  onPayClick?: (claim: ExpenseClaim) => void;
}

const normalizeStatus = (status?: string) =>
  (status || "").trim().toLowerCase();

const isPending = (status?: string) =>
  normalizeStatus(status) === "pending";

const isApprovedUnpaid = (status?: string) => {
  const value = normalizeStatus(status);

  return (
    value === "approved" ||
    value === "approved (unpaid)" ||
    value === "approved unpaid" ||
    value === "approved-unpaid"
  );
};

const isRejected = (status?: string) =>
  normalizeStatus(status) === "rejected";

const isPaid = (status?: string) =>
  normalizeStatus(status) === "paid";

const formatDateOnly = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "-";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getErrorMessage = (error: any, fallback: string) =>
  error?.response?.data?.message ||
  error?.response?.data?.title ||
  error?.message ||
  fallback;

const getStatusStyle = (status?: string) => {
  if (isApprovedUnpaid(status)) {
    return {
      background: "#dbeafe",
      color: "#1d4ed8",
      icon: CheckCircle2,
    };
  }

  if (isRejected(status)) {
    return {
      background: "#fee2e2",
      color: "#b91c1c",
      icon: XCircle,
    };
  }

  if (isPaid(status)) {
    return {
      background: "#dcfce7",
      color: "#15803d",
      icon: CreditCard,
    };
  }

  return {
    background: "#fef3c7",
    color: "#92400e",
    icon: Clock,
  };
};

const getDisplayStatus = (status?: string) => {
  if (isApprovedUnpaid(status)) {
    return "Approved (Unpaid)";
  }

  return status || "Pending";
};

interface InfoItemProps {
  label: string;
  value?: React.ReactNode;
  icon?: React.ReactNode;
}

const InfoItem: React.FC<InfoItemProps> = ({
  label,
  value,
  icon,
}) => (
  <div className="bg-gray-50/80 p-3 rounded-lg border border-gray-100 transition-colors min-w-0">
    <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest mb-1">
      {label}
    </p>

    <div className="flex items-start gap-2 text-sm font-semibold text-[#154068] break-words">
      {icon && (
        <span className="text-[#FF7900] shrink-0 mt-0.5">
          {icon}
        </span>
      )}

      <span className="min-w-0">{value || "-"}</span>
    </div>
  </div>
);

interface SectionHeaderProps {
  title: string;
  icon: React.ReactNode;
}

const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  icon,
}) => (
  <div className="flex items-center gap-2 pb-2 border-b border-gray-200 mb-3 mt-4 first:mt-0">
    <div className="bg-[#FF7900] p-1.5 rounded text-white shrink-0">
      {icon}
    </div>

    <h3 className="text-sm font-extrabold uppercase tracking-widest text-[#FF7900]">
      {title}
    </h3>
  </div>
);

const ViewExpenseClaimModal: React.FC<ViewExpenseClaimModalProps> = ({
  isOpen,
  onClose,
  claimId,
  canReview,
  currentEmployeeId,
  onApproveClick,
  onRejectClick,
  onPayClick,
}) => {
  const [claim, setClaim] = useState<ExpenseClaim | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [busyDocId, setBusyDocId] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen || claimId === null) {
      setClaim(null);
      setIsLoading(false);
      return;
    }

    let active = true;

    const fetchClaim = async () => {
      setIsLoading(true);
      setClaim(null);

      try {
        const response = await getExpenseClaimById(claimId);

        if (active) {
          setClaim(response);
        }
      } catch (error) {
        if (active) {
          console.error("Error fetching expense claim:", error);

          toast.error(
            getErrorMessage(error, "Failed to load expense claim.")
          );
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    fetchClaim();

    return () => {
      active = false;
    };
  }, [isOpen, claimId]);

  if (!isOpen || claimId === null) return null;

  const isOwnClaim = Boolean(
    currentEmployeeId !== undefined &&
      claim &&
      claim.employeeID === currentEmployeeId
  );

  const showApproveReject =
    !isLoading &&
    canReview &&
    !isOwnClaim &&
    claim !== null &&
    isPending(claim.status);

  const showPay =
    !isLoading &&
    canReview &&
    !isOwnClaim &&
    claim !== null &&
    isApprovedUnpaid(claim.status);

  const statusStyle = getStatusStyle(claim?.status);
  const StatusIcon = statusStyle.icon;

  const handleOpenDoc = async (doc: ExpenseClaimDocument) => {
    if (busyDocId !== null) return;

    setBusyDocId(doc.id);

    try {
      const blob = await fetchExpenseDocumentBlob(doc.id);

      const typedBlob = new Blob([blob], {
        type:
          doc.contentType ||
          blob.type ||
          "application/octet-stream",
      });

      const url = URL.createObjectURL(typedBlob);

      window.open(url, "_blank", "noopener,noreferrer");

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 60000);
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Failed to open document.")
      );
    } finally {
      setBusyDocId(null);
    }
  };

  const handleDownloadDoc = async (doc: ExpenseClaimDocument) => {
    if (busyDocId !== null) return;

    setBusyDocId(doc.id);

    try {
      const blob = await fetchExpenseDocumentBlob(doc.id);
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download =
        doc.originalFileName || `expense-document-${doc.id}`;

      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();

      window.setTimeout(() => {
        URL.revokeObjectURL(url);
      }, 1000);
    } catch (error) {
      toast.error(
        getErrorMessage(error, "Failed to download document.")
      );
    } finally {
      setBusyDocId(null);
    }
  };

  const renderDocument = (doc: ExpenseClaimDocument) => (
    <div
      key={doc.id}
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 bg-white border border-gray-200 rounded-lg"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center shrink-0">
          <FileText size={18} className="text-[#FF7900]" />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#154068] truncate">
            {doc.originalFileName || "Document"}
          </p>

          <p className="text-xs text-gray-500 mt-1">
            {formatDateOnly(doc.uploadedDate)}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={() => handleOpenDoc(doc)}
          disabled={busyDocId !== null}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#154068] hover:text-[#FF7900] disabled:opacity-50"
        >
          {busyDocId === doc.id ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <ExternalLink size={14} />
          )}
          Open
        </button>

        <button
          type="button"
          onClick={() => handleDownloadDoc(doc)}
          disabled={busyDocId !== null}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#154068] hover:text-[#FF7900] disabled:opacity-50"
        >
          <Download size={14} />
          Download
        </button>
      </div>
    </div>
  );

  const renderExpenseDetail = (
    detail: ExpenseClaimDetail,
    index: number
  ) => (
    <div
      key={detail.id || index}
      className="border border-gray-200 rounded-lg p-3 sm:p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-[#154068]">
          Expense #{index + 1}
        </h4>

        <span className="text-sm font-bold text-[#154068]">
          {formatCurrencyINR(detail.amount)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <InfoItem
          label="Expense Type"
          value={detail.expenseTypeName || "-"}
        />

        <InfoItem
          label="Amount"
          value={formatCurrencyINR(detail.amount)}
          icon={<IndianRupee size={15} />}
        />

        <InfoItem
          label="Remarks"
          value={detail.remarks || "-"}
          icon={<MessageSquare size={15} />}
        />
      </div>

      <div>
        <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest mb-2">
          Supporting Documents
        </p>

        {detail.documents?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {detail.documents.map(renderDocument)}
          </div>
        ) : (
          <p className="text-sm text-gray-400">
            No documents attached.
          </p>
        )}
      </div>
    </div>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl sm:rounded-2xl shadow-2xl w-full max-w-5xl h-[calc(100dvh-16px)] sm:h-auto sm:max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-200 border border-gray-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#FF7900] text-white p-4 sm:p-6 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <ReceiptText size={22} />
              </div>

              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold">
                  Expense Claim Details
                </h2>

                <p className="text-sm text-white/90 mt-0.5">
                  {claim
                    ? claim.claimCode || `Claim #${claim.id}`
                    : "View expense claim information"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-white hover:bg-white/20 transition-colors shrink-0"
              title="Close"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 flex-1 min-h-0">
          {isLoading ? (
            <div className="min-h-[300px] flex flex-col items-center justify-center gap-3">
              <Loader2
                size={30}
                className="animate-spin text-[#FF7900]"
              />

              <span className="text-sm font-semibold text-[#154068]">
                Loading expense claim details...
              </span>
            </div>
          ) : !claim ? (
            <div className="min-h-[250px] flex flex-col items-center justify-center gap-3">
              <FileText size={34} className="text-gray-300" />

              <p className="text-sm font-semibold text-gray-500">
                Unable to load expense claim details.
              </p>
            </div>
          ) : (
            <>
              {/* Status */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-gray-200 bg-gray-50/80">
                <div>
                  <p className="text-[11px] font-extrabold text-gray-500 uppercase tracking-widest">
                    Claim Status
                  </p>

                  <p className="text-sm font-semibold text-[#154068] mt-1">
                    {claim.claimCode || "-"}
                  </p>
                </div>

                <span
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: statusStyle.background,
                    color: statusStyle.color,
                  }}
                >
                  <StatusIcon size={15} />
                  {getDisplayStatus(claim.status)}
                </span>
              </div>

              {/* Claim Information */}
              <section>
                <SectionHeader
                  title="Claim Information"
                  icon={<ReceiptText size={14} />}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <InfoItem
                    label="Claim Code"
                    value={claim.claimCode || "-"}
                  />

                  <InfoItem
                    label="Claim Title"
                    value={claim.claimTitle || "-"}
                  />

                  <InfoItem
                    label="Total Amount"
                    value={formatCurrencyINR(claim.totalAmount)}
                    icon={<IndianRupee size={15} />}
                  />

                  <InfoItem
                    label="Start Date"
                    value={formatDateOnly(claim.startDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="End Date"
                    value={formatDateOnly(claim.endDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="Submitted Date"
                    value={formatDateOnly(claim.submittedDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="Created Date"
                    value={formatDateTime(claim.createdDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <div className="sm:col-span-2">
                    <InfoItem
                      label="Purpose / Remarks"
                      value={claim.purpose || "-"}
                      icon={<MessageSquare size={15} />}
                    />
                  </div>
                </div>
              </section>

              {/* Employee Information */}
              <section>
                <SectionHeader
                  title="Employee Information"
                  icon={<User size={14} />}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <InfoItem
                    label="Employee Name"
                    value={claim.employeeName || "-"}
                    icon={<User size={15} />}
                  />

                  <InfoItem
                    label="Employee Code"
                    value={claim.employeeCode || "-"}
                  />

                  <InfoItem
                    label="Department"
                    value={claim.departmentName || "-"}
                    icon={<Building2 size={15} />}
                  />
                </div>
              </section>

              {/* Expense Details */}
              <section>
                <SectionHeader
                  title="Expense Details"
                  icon={<ReceiptText size={14} />}
                />

                <div className="space-y-3">
                  {claim.details?.length ? (
                    claim.details.map((detail, index) =>
                      renderExpenseDetail(detail, index)
                    )
                  ) : (
                    <p className="text-center text-sm text-gray-500 py-5">
                      No expense items found.
                    </p>
                  )}

                  <div className="flex justify-end pt-2">
                    <div className="w-full sm:w-80 p-4 rounded-lg bg-orange-50 border border-orange-100">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-bold text-gray-600">
                          Total Amount
                        </span>

                        <span className="text-lg font-extrabold text-[#154068]">
                          {formatCurrencyINR(claim.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Approval Information */}
              {(claim.approvedByName ||
                claim.approvedByRole ||
                claim.approvedDate ||
                claim.approvalRemarks) && (
                <section>
                  <SectionHeader
                    title="Approval Information"
                    icon={<CheckCircle2 size={14} />}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <InfoItem
                      label="Approved By"
                      value={
                        claim.approvedByName
                          ? `${claim.approvedByName}${
                              claim.approvedByRole
                                ? ` (${claim.approvedByRole})`
                                : ""
                            }`
                          : "-"
                      }
                      icon={<User size={15} />}
                    />

                    <InfoItem
                      label="Approved Date"
                      value={formatDateTime(claim.approvedDate)}
                      icon={<CalendarDays size={15} />}
                    />

                    <div className="sm:col-span-2 lg:col-span-3">
                      <InfoItem
                        label="Approval Remarks"
                        value={claim.approvalRemarks || "-"}
                        icon={<MessageSquare size={15} />}
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* Rejection Information */}
              {(claim.rejectedByEmployeeID ||
                claim.rejectedDate ||
                claim.rejectionReason) && (
                <section>
                  <SectionHeader
                    title="Rejection Information"
                    icon={<XCircle size={14} />}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <InfoItem
                      label="Rejected By"
                      value={claim.rejectedByName || "-"}
                    />

                    <InfoItem
                      label="Rejected Date"
                      value={formatDateTime(claim.rejectedDate)}
                      icon={<CalendarDays size={15} />}
                    />

                    <div className="sm:col-span-2 lg:col-span-3">
                      <InfoItem
                        label="Rejection Reason"
                        value={claim.rejectionReason || "-"}
                        icon={<MessageSquare size={15} />}
                      />
                    </div>
                  </div>
                </section>
              )}

              {/* Payment Information */}
              {(claim.paidByEmployeeID ||
                claim.paidDate ||
                claim.paymentReference ||
                claim.paymentRemarks) && (
                <section>
                  <SectionHeader
                    title="Payment Information"
                    icon={<CreditCard size={14} />}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <InfoItem
  label="Paid By"
  value={
    claim.paidByName
      ? `${claim.paidByName}${
          claim.paidByRole
            ? ` (${claim.paidByRole})`
            : ""
        }`
      : "-"
  }
  icon={<User size={15} />}
/>

                    <InfoItem
                      label="Payment Date"
                      value={formatDateOnly(claim.paidDate)}
                      icon={<CalendarDays size={15} />}
                    />

                    <InfoItem
                      label="Payment Reference"
                      value={claim.paymentReference || "-"}
                    />

                    <div className="sm:col-span-2 lg:col-span-3">
                      <InfoItem
                        label="Payment Remarks"
                        value={claim.paymentRemarks || "-"}
                        icon={<MessageSquare size={15} />}
                      />
                    </div>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 sm:p-4 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-end gap-2 shrink-0">
          {showApproveReject && claim && (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRejectClick?.(claim);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-200 bg-white text-red-600 text-sm font-semibold hover:bg-red-50 transition-colors"
              >
                <XCircle size={16} />
                Reject
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onApproveClick?.(claim);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF7900] text-white text-sm font-semibold hover:bg-[#e66e00] transition-colors"
              >
                <CheckCircle2 size={16} />
                Approve
              </button>
            </>
          )}

          {showPay && claim && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPayClick?.(claim);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF7900] text-white text-sm font-semibold hover:bg-[#e66e00] transition-colors"
            >
              <Wallet size={16} />
              Mark as Paid
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ViewExpenseClaimModal;