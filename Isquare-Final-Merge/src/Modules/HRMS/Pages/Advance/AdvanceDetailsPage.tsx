import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { AdvanceDetail } from "./AdvanceTypes";
import {
  extractAdvanceError,
  formatAdvanceDate,
  formatInr,
  getAdvanceById,
} from "./Services/AdvanceService";
import AdvanceStatusBadge from "./AdvanceStatusBadge";
import AdvanceInstallmentSchedule from "./AdvanceInstallmentSchedule";
import AdvanceDisbursementModal from "./AdvanceDisbursementModal";
import AdvanceRepaymentModal from "./AdvanceRepaymentModal";
import AdvanceReversalModal from "./AdvanceReversalModal";
import { useAuth } from "../../../../hooks/useAuth";
import { usePermissions } from "../../../../hooks/usePermissions";

const AdvanceDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const advanceId = Number(id || 0);
  const { user } = useAuth();
  const { hasPermission } = usePermissions();
  const roleNorm = (user?.role || "").trim().toLowerCase();
  const isAdminOrHr =
    roleNorm === "admin" ||
    roleNorm === "administrator" ||
    roleNorm === "superadmin" ||
    roleNorm === "hr" ||
    roleNorm.includes("human resource");
  const canReverse = isAdminOrHr && hasPermission("AdvanceReversal", "CanEdit");

  const [detail, setDetail] = useState<AdvanceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDisburse, setShowDisburse] = useState(false);
  const [showRepay, setShowRepay] = useState(false);
  const [showSettle, setShowSettle] = useState(false);
  const [reversal, setReversal] = useState<{ txId: number; type: "repayment" | "disbursement" } | null>(null);

  const load = useCallback(async () => {
    if (!advanceId) return;
    setLoading(true);
    try {
      setDetail(await getAdvanceById(advanceId));
    } catch (err) {
      toast.error(extractAdvanceError(err, "Failed to load advance details."));
    } finally {
      setLoading(false);
    }
  }, [advanceId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8f9fa]">
        <Loader2 className="h-7 w-7 animate-spin text-[#153E63]" />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] p-6">
        <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 text-center">
          Advance not found.
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa] p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/advances" className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h2 className="text-2xl font-bold text-[#153E63]">{detail.advanceCode}</h2>
              <p className="text-xs text-slate-500">{detail.employeeName} ({detail.departmentName})</p>
            </div>
            <AdvanceStatusBadge status={detail.status} />
          </div>
          {isAdminOrHr && (
            <div className="flex flex-wrap gap-2">
              {detail.status === "Approved" && (
                <button type="button" onClick={() => setShowDisburse(true)} className="rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white">
                  Disburse
                </button>
              )}
              {(detail.status === "Disbursed" || detail.status === "PartiallyRepaid") && (
                <>
                  <button type="button" onClick={() => setShowRepay(true)} className="rounded-xl bg-[#153E63] px-4 py-2 text-sm font-semibold text-white">
                    Record Repayment
                  </button>
                  <button type="button" onClick={() => setShowSettle(true)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">
                    Early Settle
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs uppercase text-slate-400">Requested</p><p className="text-lg font-bold">{formatInr(detail.requestedAmount)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs uppercase text-slate-400">Approved</p><p className="text-lg font-bold">{detail.approvedAmount != null ? formatInr(detail.approvedAmount) : "-"}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs uppercase text-slate-400">Disbursed</p><p className="text-lg font-bold text-emerald-700">{formatInr(detail.disbursedAmount)}</p></div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs uppercase text-slate-400">Outstanding</p><p className="text-lg font-bold text-rose-600">{formatInr(detail.outstandingAmount)}</p></div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold text-[#153E63]">Installment Schedule</h3>
          <AdvanceInstallmentSchedule installments={detail.installments} />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-base font-bold text-[#153E63]">Disbursements</h3>
            <div className="space-y-2 text-sm">
              {detail.disbursements.length === 0 ? (
                <p className="text-slate-500">No disbursements recorded.</p>
              ) : (
                detail.disbursements.map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div>
                      <p className="font-semibold text-slate-800">{formatInr(d.amount)} • {d.paymentMode}</p>
                      <p className="text-xs text-slate-500">{formatAdvanceDate(d.paymentDate)} {d.isReversal ? "(Reversal)" : d.isReversed ? "(Reversed)" : ""}</p>
                    </div>
                    {canReverse && !d.isReversal && !d.isReversed && (
                      <button type="button" onClick={() => setReversal({ txId: d.id, type: "disbursement" })} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700">
                        <RotateCcw className="h-3.5 w-3.5" /> Reverse
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-base font-bold text-[#153E63]">Repayments</h3>
            <div className="space-y-2 text-sm">
              {detail.repayments.length === 0 ? (
                <p className="text-slate-500">No repayments recorded.</p>
              ) : (
                detail.repayments.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <div>
                      <p className="font-semibold text-slate-800">{formatInr(r.amount)} • {r.paymentMode || r.repaymentSource}</p>
                      <p className="text-xs text-slate-500">{formatAdvanceDate(r.repaymentDate)} {r.isReversal ? "(Reversal)" : r.isReversed ? "(Reversed)" : ""}</p>
                    </div>
                    {canReverse && !r.isReversal && !r.isReversed && (
                      <button type="button" onClick={() => setReversal({ txId: r.id, type: "repayment" })} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700">
                        <RotateCcw className="h-3.5 w-3.5" /> Reverse
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-base font-bold text-[#153E63]">Audit History</h3>
          <div className="space-y-2 text-sm">
            {detail.auditHistories.map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2">
                <div>
                  <span className="font-semibold text-slate-800">{h.action}</span>
                  {h.previousStatus || h.newStatus ? (
                    <span className="ml-2 text-xs text-slate-500">{h.previousStatus || "-"} → {h.newStatus || "-"}</span>
                  ) : null}
                  {h.remarks && <p className="text-xs text-slate-500">{h.remarks}</p>}
                </div>
                <span className="text-xs text-slate-400">{h.performedByName || "System"} • {formatAdvanceDate(h.performedDate)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <AdvanceDisbursementModal isOpen={showDisburse} item={detail} onClose={() => setShowDisburse(false)} onSuccess={load} />
      <AdvanceRepaymentModal isOpen={showRepay} item={detail} onClose={() => setShowRepay(false)} onSuccess={load} />
      <AdvanceRepaymentModal isOpen={showSettle} item={detail} earlySettlement onClose={() => setShowSettle(false)} onSuccess={load} />
      {reversal && (
        <AdvanceReversalModal
          isOpen
          advanceId={detail.id}
          transactionId={reversal.txId}
          transactionType={reversal.type}
          onClose={() => setReversal(null)}
          onSuccess={load}
        />
      )}
    </div>
  );
};

export default AdvanceDetailsPage;
