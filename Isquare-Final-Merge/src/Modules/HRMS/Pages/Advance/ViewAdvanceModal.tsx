import React from "react";
import { X } from "lucide-react";
import type { AdvanceListItem } from "./AdvanceTypes";
import { formatAdvanceDate, formatInr } from "./Services/AdvanceService";
import AdvanceStatusBadge from "./AdvanceStatusBadge";

interface Props {
  isOpen: boolean;
  item: AdvanceListItem | null;
  onClose: () => void;
}

const ViewAdvanceModal: React.FC<Props> = ({ isOpen, item, onClose }) => {
  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-bold text-[#153E63]">{item.advanceCode}</h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 p-6 text-sm">
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Employee</span><p className="font-semibold text-slate-800">{item.employeeName}</p></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Status</span><AdvanceStatusBadge status={item.status} /></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Requested</span><p>{formatInr(item.requestedAmount)}</p></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Approved</span><p>{item.approvedAmount != null ? formatInr(item.approvedAmount) : "-"}</p></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Disbursed</span><p>{formatInr(item.disbursedAmount)}</p></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Outstanding</span><p className="font-bold text-[#153E63]">{formatInr(item.outstandingAmount)}</p></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Request Date</span><p>{formatAdvanceDate(item.requestDate)}</p></div>
          <div><span className="block text-xs font-semibold uppercase text-slate-400">Installments</span><p>{item.approvedInstallments ?? item.requestedInstallments}</p></div>
          <div className="col-span-2"><span className="block text-xs font-semibold uppercase text-slate-400">Reason</span><p className="rounded-xl bg-slate-50 p-3 text-slate-700">{item.reason}</p></div>
          {item.hrRemarks && (
            <div className="col-span-2"><span className="block text-xs font-semibold uppercase text-slate-400">HR Remarks</span><p className="rounded-xl bg-slate-50 p-3 text-slate-700">{item.hrRemarks}</p></div>
          )}
        </div>
        <div className="flex justify-end border-t border-slate-200 px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600">Close</button>
        </div>
      </div>
    </div>
  );
};

export default ViewAdvanceModal;
