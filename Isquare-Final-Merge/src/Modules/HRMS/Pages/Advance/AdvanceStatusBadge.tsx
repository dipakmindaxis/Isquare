import React from "react";

interface AdvanceStatusBadgeProps {
  status: string;
}

const getBadgeClass = (status: string): string => {
  const norm = status.trim().toLowerCase();
  if (norm === "approved" || norm === "paid" || norm === "closed") {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (norm === "disbursed" || norm === "partiallyrepaid" || norm === "partiallypaid") {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (norm === "awaitingemployeeacceptance" || norm === "upcoming" || norm === "due") {
    return "bg-indigo-50 text-indigo-700 border-indigo-200";
  }
  if (norm === "rejected" || norm === "declinedbyemployee" || norm === "cancelled" || norm === "overdue") {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  return "bg-amber-50 text-amber-700 border-amber-200";
};

const AdvanceStatusBadge: React.FC<AdvanceStatusBadgeProps> = ({ status }) => (
  <span
    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getBadgeClass(status)}`}
  >
    {status}
  </span>
);

export default AdvanceStatusBadge;
