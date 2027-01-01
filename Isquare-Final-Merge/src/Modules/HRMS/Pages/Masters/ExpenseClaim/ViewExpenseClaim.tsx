
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  X,
  Pencil,
  ReceiptText,
  CalendarDays,
  User,
  Building2,
  FileText,
  Download,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  CreditCard,
  IndianRupee,
  MessageSquare,
} from "lucide-react";
import { toast } from "sonner";

import {
  getExpenseClaimById,
  type ExpenseClaim,
  type ExpenseClaimDocument,
  type ExpenseClaimDetail,
} from "./Service/ExpenseClaimService";

const LIST_ROUTE = "/hrms/expense-claims";

const formatDate = (date?: string | null) => {
  if (!date) return "-";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date?: string | null) => {
  if (!date) return "-";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return "-";

  const datePart = parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const timePart = parsedDate.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return `${datePart}, ${timePart}`;
};

const formatAmount = (amount?: number | null) => {
  return `₹ ${Number(amount ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatFileSize = (bytes?: number) => {
  const size = Number(bytes ?? 0);

  if (size < 1024) return `${size} Bytes`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;

  return `${(size / (1024 * 1024)).toFixed(2)} MB`;
};

const normalizeClaimResponse = (response: any): ExpenseClaim | null => {
  if (!response) return null;

  let result = response;

  // Handle Axios response and common API response wrappers.
  for (let i = 0; i < 3; i++) {
    if (result?.data !== undefined) {
      result = result.data;
      continue;
    }

    if (result?.result !== undefined) {
      result = result.result;
      continue;
    }

    break;
  }

  if (Array.isArray(result)) {
    result = result[0];
  }

  if (!result || typeof result !== "object") return null;

  const claim = result as any;

  if (
    claim.id === undefined &&
    claim.expenseClaimId === undefined &&
    claim.claimCode === undefined
  ) {
    return null;
  }

  return result as ExpenseClaim;
};

const getStatusStyle = (status?: string) => {
  const normalizedStatus = (status ?? "").toLowerCase();

  switch (normalizedStatus) {
    case "approved":
      return {
        background: "#dcfce7",
        color: "#15803d",
        icon: CheckCircle2,
      };

    case "rejected":
      return {
        background: "#fee2e2",
        color: "#b91c1c",
        icon: XCircle,
      };

    case "paid":
      return {
        background: "#dbeafe",
        color: "#1d4ed8",
        icon: CreditCard,
      };

    default:
      return {
        background: "#fef3c7",
        color: "#92400e",
        icon: Clock,
      };
  }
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
  icon?: React.ReactNode;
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

const ViewExpenseClaim: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const claimId = Number(id);

  const [claim, setClaim] = useState<ExpenseClaim | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;

    const fetchClaim = async () => {
      if (!id || !Number.isInteger(claimId) || claimId <= 0) {
        toast.error("Invalid expense claim ID.");
        navigate(LIST_ROUTE);
        return;
      }

      try {
        setLoading(true);
        setClaim(null);

        const response = await getExpenseClaimById(claimId);
        const claimData = normalizeClaimResponse(response);

        if (!claimData) {
          throw new Error(
            "Expense claim details were not found in the API response."
          );
        }

        if (isMounted) {
          setClaim(claimData);
        }
      } catch (error: any) {
        console.error("Error fetching expense claim:", error);

        if (isMounted) {
          toast.error(
            error?.response?.data?.message ||
              error?.message ||
              "Failed to load expense claim details."
          );

          navigate(LIST_ROUTE);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchClaim();

    return () => {
      isMounted = false;
    };
  }, [claimId, id, navigate]);

  const handleClose = () => {
    navigate(LIST_ROUTE);
  };

  const handleEdit = () => {
    if (!claim) return;

    if (claim.status?.toLowerCase() !== "pending") {
      toast.warning("Only pending expense claims can be edited.");
      return;
    }

    navigate(`/expense-claim/edit/${claim.id}`);
  };

  const renderDocument = (
    document: ExpenseClaimDocument,
    index: number
  ) => (
    <div
      key={document.id || index}
      className="flex items-center justify-between gap-3 p-3 bg-white border border-gray-200 rounded-lg"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-orange-50 flex items-center justify-center shrink-0">
          <FileText size={18} className="text-[#FF7900]" />
        </div>

        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#154068] truncate">
            {document.originalFileName || "Document"}
          </p>

          <p className="text-xs text-gray-500 mt-1">
            {formatFileSize(document.fileSizeBytes)}
            {" • "}
            {formatDate(document.uploadedDate)}
          </p>
        </div>
      </div>

      <span
        className="text-xs text-gray-400 flex items-center gap-1 shrink-0"
        title="Document download URL is not available in the current API response"
      >
        <Download size={15} />
        File info
      </span>
    </div>
  );

  const renderExpenseDetail = (
    detail: ExpenseClaimDetail,
    index: number
  ) => (
    <div
      key={detail.id || index}
      className="border-b border-gray-200 pb-4 last:border-0 last:pb-0"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
        <h4 className="text-sm font-bold text-[#154068]">
          Expense #{index + 1}
        </h4>

        <span className="text-sm font-bold text-[#154068]">
          {formatAmount(detail.amount)}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <InfoItem
          label="Expense Type"
          value={detail.expenseTypeName || "-"}
        />

        <InfoItem
          label="Amount"
          value={formatAmount(detail.amount)}
          icon={<IndianRupee size={15} />}
        />

        <InfoItem
          label="Remarks"
          value={detail.remarks || "-"}
          icon={<MessageSquare size={15} />}
        />

        <div className="sm:col-span-2 lg:col-span-3">
          <p className="text-[11px] font-extrabold uppercase tracking-widest text-gray-500 mb-2">
            Supporting Documents
          </p>

          {detail.documents && detail.documents.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {detail.documents.map((document, documentIndex) =>
                renderDocument(document, documentIndex)
              )}
            </div>
          ) : (
            <p className="text-sm text-gray-400">
              No documents attached.
            </p>
          )}
        </div>
      </div>
    </div>
  );

  const statusStyle = getStatusStyle(claim?.status);
  const StatusIcon = statusStyle.icon;
  const isPending = claim?.status?.toLowerCase() === "pending";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4"
      onClick={handleClose}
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
                  {claim?.claimCode || "View expense claim information"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClose}
              className="w-9 h-9 flex items-center justify-center rounded-lg text-white hover:bg-white/20 transition-colors shrink-0"
              title="Close"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-6 flex-1 min-h-0">
          {loading ? (
            <div className="min-h-[300px] flex items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2
                  size={32}
                  className="animate-spin text-[#FF7900]"
                />

                <span className="text-sm font-semibold text-[#154068]">
                  Loading expense claim...
                </span>
              </div>
            </div>
          ) : !claim ? (
            <div className="min-h-[250px] flex items-center justify-center">
              <p className="text-sm text-gray-500">
                Expense claim details not available.
              </p>
            </div>
          ) : (
            <>
              {/* Claim Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <InfoItem
                  label="Claim Code"
                  value={
                    <span className="font-bold text-[#154068]">
                      {claim.claimCode || "-"}
                    </span>
                  }
                />

                <InfoItem
                  label="Claim Title"
                  value={claim.claimTitle || "-"}
                />

                <InfoItem
                  label="Total Amount"
                  value={
                    <span className="font-bold text-[#154068]">
                      {formatAmount(claim.totalAmount)}
                    </span>
                  }
                  icon={<IndianRupee size={15} />}
                />
              </div>

              {/* Claim Status */}
              <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-gray-200 bg-gray-50/80">
                <span className="text-xs font-extrabold uppercase tracking-widest text-gray-500">
                  Claim Status
                </span>

                <span
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
                  style={{
                    backgroundColor: statusStyle.background,
                    color: statusStyle.color,
                  }}
                >
                  <StatusIcon size={15} />
                  {claim.status || "Pending"}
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
                    label="Claim Title"
                    value={claim.claimTitle}
                  />

                  <InfoItem
                    label="Submitted Date"
                    value={formatDateTime(claim.submittedDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="Created Date"
                    value={formatDateTime(claim.createdDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="Start Date"
                    value={formatDate(claim.startDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="End Date"
                    value={formatDate(claim.endDate)}
                    icon={<CalendarDays size={15} />}
                  />

                  <InfoItem
                    label="Total Amount"
                    value={formatAmount(claim.totalAmount)}
                    icon={<IndianRupee size={15} />}
                  />

                  <div className="sm:col-span-2 lg:col-span-3">
                    <InfoItem
                      label="Purpose"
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
                    value={claim.employeeName}
                    icon={<User size={15} />}
                  />

                  <InfoItem
                    label="Employee Code"
                    value={claim.employeeCode}
                  />

                  <InfoItem
                    label="Department"
                    value={claim.departmentName}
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

                <div className="space-y-4">
                  {claim.details && claim.details.length > 0 ? (
                    claim.details.map((detail, index) =>
                      renderExpenseDetail(detail, index)
                    )
                  ) : (
                    <p className="text-center text-sm text-gray-500 py-5">
                      No expense details available.
                    </p>
                  )}

                  <div className="flex justify-end pt-2">
                    <div className="w-full sm:w-80 p-4 rounded-lg bg-orange-50 border border-orange-100">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-bold text-gray-600">
                          Total Amount
                        </span>

                        <span className="text-lg font-extrabold text-[#154068]">
                          {formatAmount(claim.totalAmount)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

             {/* Approval Information */}
{(claim.approvedByEmployeeID ||
  claim.approvedByName ||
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
  claim.rejectedByName ||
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
        value={
          claim.rejectedByName
            ? `${claim.rejectedByName}${
                claim.rejectedByRole
                  ? ` (${claim.rejectedByRole})`
                  : ""
              }`
            : claim.rejectedByEmployeeID ?? "-"
        }
        icon={<User size={15} />}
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
  claim.paidByName ||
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
            : claim.paidByEmployeeID ?? "-"
        }
        icon={<User size={15} />}
      />

      <InfoItem
        label="Payment Date"
        value={formatDate(claim.paidDate)}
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

        {/* Fixed Footer */}
        <div className="p-3 sm:p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-end gap-2 shrink-0">
          {claim && isPending && !loading && (
            <button
              type="button"
              onClick={handleEdit}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#FF7900] text-white text-sm font-semibold hover:bg-[#e66e00] transition-colors"
            >
              <Pencil size={16} />
              Edit
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            className="px-5 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default ViewExpenseClaim;
