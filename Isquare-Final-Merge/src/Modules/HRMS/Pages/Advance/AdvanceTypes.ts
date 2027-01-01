export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdvanceFilter {
  search?: string;
  status?: string;
  departmentId?: number;
  employeeId?: number;
  fromDate?: string;
  toDate?: string;
  month?: number;
  year?: number;
  page?: number;
  pageSize?: number;
}

export interface AdvanceListItem {
  id: number;
  advanceCode: string;
  employeeID: number;
  employeeCode: string;
  employeeName: string;
  departmentName: string;
  requestDate: string;
  requestedAmount: number;
  approvedAmount: number | null;
  disbursedAmount: number;
  repaidAmount: number;
  outstandingAmount: number;
  requestedRepaymentType: string;
  requestedInstallments: number;
  preferredRepaymentMethod: string;
  approvedRepaymentType: string | null;
  approvedInstallments: number | null;
  approvedRepaymentMethod: string | null;
  reason: string;
  employeeRemarks: string | null;
  hrRemarks: string | null;
  status: string;
  reviewedByName: string | null;
  reviewedDate: string | null;
  employeeAcceptedDate: string | null;
  employeeAcceptanceRemarks: string | null;
  closedDate: string | null;
  rowVersionBase64: string | null;
}

export interface AdvanceInstallment {
  id: number;
  advanceID: number;
  installmentNumber: number;
  dueMonth: number;
  dueYear: number;
  dueDate: string;
  scheduledAmount: number;
  paidAmount: number;
  reservedPayrollAmount: number;
  isActive: boolean;
  status: string;
}

export interface AdvanceDisbursement {
  id: number;
  advanceID: number;
  amount: number;
  paymentDate: string;
  paymentMode: string;
  transactionReference: string | null;
  remarks: string | null;
  paymentProofPath: string | null;
  paidByName: string | null;
  recordedDate: string;
  isReversal: boolean;
  reversedDisbursementID: number | null;
  isReversed: boolean;
  reversalReason: string | null;
}

export interface AdvanceRepayment {
  id: number;
  advanceID: number;
  advanceCode: string;
  employeeID: number;
  employeeName: string;
  amount: number;
  repaymentDate: string;
  repaymentSource: string;
  paymentMode: string | null;
  transactionReference: string | null;
  remarks: string | null;
  paymentProofPath: string | null;
  status: string;
  receivedByName: string | null;
  createdDate: string;
  isReversal: boolean;
  reversedRepaymentID: number | null;
  isReversed: boolean;
  reversalReason: string | null;
}

export interface AdvanceAuditHistory {
  id: number;
  advanceID: number;
  action: string;
  previousStatus: string | null;
  newStatus: string | null;
  previousOutstanding: number | null;
  newOutstanding: number | null;
  remarks: string | null;
  relatedTransactionID: number | null;
  relatedTransactionType: string | null;
  performedByName: string | null;
  performedDate: string;
}

export interface AdvanceDetail extends AdvanceListItem {
  installments: AdvanceInstallment[];
  disbursements: AdvanceDisbursement[];
  repayments: AdvanceRepayment[];
  auditHistories: AdvanceAuditHistory[];
}

export interface AdvanceDashboardStats {
  totalRequests: number;
  pendingRequests: number;
  awaitingAcceptanceCount: number;
  approvedPendingDisbursement: number;
  activeAdvances: number;
  closedAdvances: number;
  totalDisbursedAmount: number;
  totalRepaidAmount: number;
  totalOutstandingAmount: number;
}

export interface CreateAdvancePayload {
  requestedAmount: number;
  reason: string;
  employeeRemarks?: string | null;
  requestedRepaymentType: string;
  requestedInstallments: number;
  preferredRepaymentMethod: string;
}

export interface UpdateAdvancePayload extends CreateAdvancePayload {
  rowVersionBase64?: string | null;
}

export interface ApproveAdvancePayload {
  approvedAmount: number;
  approvedRepaymentType: string;
  approvedInstallments: number;
  approvedRepaymentMethod: string;
  firstDueDate?: string | null;
  hrRemarks?: string | null;
  rowVersionBase64?: string | null;
}

export interface RecordDisbursementPayload {
  amount: number;
  paymentDate: string;
  paymentMode: string;
  transactionReference?: string | null;
  remarks?: string | null;
  idempotencyKey?: string;
}

export interface RecordRepaymentPayload {
  amount: number;
  repaymentDate: string;
  paymentMode: string;
  transactionReference?: string | null;
  remarks?: string | null;
  idempotencyKey?: string;
}
