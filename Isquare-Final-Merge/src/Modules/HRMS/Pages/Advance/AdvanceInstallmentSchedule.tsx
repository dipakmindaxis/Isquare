import React from "react";
import type { AdvanceInstallment } from "./AdvanceTypes";
import { formatAdvanceDate, formatInr } from "./Services/AdvanceService";
import AdvanceStatusBadge from "./AdvanceStatusBadge";

interface Props {
  installments: AdvanceInstallment[];
}

const AdvanceInstallmentSchedule: React.FC<Props> = ({ installments }) => (
  <div className="overflow-x-auto rounded-xl border border-slate-200">
    <table className="min-w-full divide-y divide-slate-200 text-sm">
      <thead className="bg-[#FF7900] text-white">
        <tr>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase">#</th>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Due Date</th>
          <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Scheduled</th>
          <th className="px-4 py-3 text-right text-xs font-semibold uppercase">Paid</th>
          <th className="px-4 py-3 text-center text-xs font-semibold uppercase">Active</th>
          <th className="px-4 py-3 text-left text-xs font-semibold uppercase">Status</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 bg-white">
        {installments.length === 0 ? (
          <tr>
            <td colSpan={6} className="py-8 text-center text-slate-500">
              No installment schedule generated yet.
            </td>
          </tr>
        ) : (
          installments.map((inst) => (
            <tr key={inst.id} className="hover:bg-slate-50/80">
              <td className="px-4 py-3 font-medium text-slate-700">{inst.installmentNumber}</td>
              <td className="px-4 py-3 text-slate-600">{formatAdvanceDate(inst.dueDate)}</td>
              <td className="px-4 py-3 text-right font-semibold text-slate-800">{formatInr(inst.scheduledAmount)}</td>
              <td className="px-4 py-3 text-right text-emerald-700">{formatInr(inst.paidAmount)}</td>
              <td className="px-4 py-3 text-center text-xs text-slate-600">{inst.isActive ? "Yes" : "No"}</td>
              <td className="px-4 py-3"><AdvanceStatusBadge status={inst.status} /></td>
            </tr>
          ))
        )}
      </tbody>
    </table>
  </div>
);

export default AdvanceInstallmentSchedule;
