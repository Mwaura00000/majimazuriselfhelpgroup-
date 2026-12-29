export type UserRole = "ADMIN" | "MEMBER";

export type MemberStatus = "ACTIVE" | "INACTIVE";

export type InterestMethod = "FLAT" | "REDUCING";

export type DueStatus = "PENDING" | "PARTIAL" | "PAID" | "OVERDUE";

export type LoanStatus = "PENDING" | "APPROVED" | "REJECTED" | "DISBURSED" | "PAID_OFF";

export type FineType = "LATE_CONTRIBUTION" | "LATE_INSTALMENT" | "MANUAL";

export type FineStatus = "UNPAID" | "PARTIAL" | "PAID" | "WAIVED";

export type PaymentPurpose = "CONTRIBUTION" | "LOAN_REPAYMENT" | "FINE" | "ADVANCE_CREDIT";

export type PaymentProviderType = "MOCK_MPESA" | "MANUAL_CASH" | "MANUAL_BANK";

export type PaymentStatus = "PENDING" | "CONFIRMED" | "FAILED" | "REVERSED";

export type AllocationTarget =
  | "CONTRIBUTION_DUE"
  | "FINE"
  | "INSTALMENT_PENALTY"
  | "INSTALMENT_INTEREST"
  | "INSTALMENT_PRINCIPAL"
  | "ADVANCE_CREDIT";

export type LedgerAccount =
  | "CASH"
  | "LOANS_RECEIVABLE"
  | "FINE_RECEIVABLE"
  | "MEMBER_SAVINGS"
  | "MEMBER_ADVANCE"
  | "INTEREST_INCOME"
  | "FINE_INCOME";

export type LedgerTxType =
  | "CONTRIBUTION_PAYMENT"
  | "CONTRIBUTION_FROM_ADVANCE"
  | "LOAN_DISBURSEMENT"
  | "LOAN_REPAYMENT"
  | "LOAN_REPAYMENT_FROM_ADVANCE"
  | "FINE_ASSESSED"
  | "FINE_PAYMENT"
  | "FINE_WAIVED"
  | "ADVANCE_DEPOSIT"
  | "REVERSAL";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  memberId?: string;
}

export interface Member {
  id: string;
  memberNumber: string;
  fullName: string;
  phone: string;
  email: string;
  nationalId: string;
  status: MemberStatus;
  joinedAt: string; // YYYY-MM-DD
  deactivatedAt?: string;
  role: UserRole;
}

export interface ChamaSettings {
  chamaName: string;
  currency: "KES";
  timezone: "Africa/Nairobi";
  monthlyContributionCents: number;
  contributionDueDay: number; // 1..31
  contributionGraceDays: number;
  lateContributionFineCents: number;
  loanInterestRateBpsMonth: number; // 500 = 5.00%
  loanInterestMethod: InterestMethod;
  lateInstalmentPenaltyBps: number; // 1000 = 10.00%
  maxLoanMultipleBps: number; // 30000 = 3.00x
  asOfDate: string; // YYYY-MM-DD (admin time-travel control)
}

export interface ContributionDue {
  id: string;
  memberId: string;
  periodYear: number;
  periodMonth: number; // 1..12
  dueDate: string; // YYYY-MM-DD
  amountDueCents: number;
  createdAt: string;
}

export interface LoanInstalment {
  id: string;
  loanId: string;
  instalmentNumber: number;
  dueDate: string; // YYYY-MM-DD
  openingBalanceCents: number;
  principalDueCents: number;
  interestDueCents: number;
  totalDueCents: number;
  closingBalanceCents: number;
}

export interface Loan {
  id: string;
  loanNumber: string;
  memberId: string;
  principalCents: number;
  termMonths: number;
  interestRateBpsMonth: number;
  interestMethod: InterestMethod;
  latePenaltyBps: number;
  totalInterestCents: number;
  totalPayableCents: number;
  purpose: string;
  status: LoanStatus;
  rejectionReason?: string;
  appliedAt: string; // YYYY-MM-DD
  reviewedAt?: string;
  reviewedBy?: string;
  disbursedAt?: string; // YYYY-MM-DD
  paidOffAt?: string;
  instalments: LoanInstalment[];
}

export interface Fine {
  id: string;
  memberId: string;
  type: FineType;
  contributionDueId?: string;
  loanInstalmentId?: string;
  amountCents: number;
  reason: string;
  assessedDate: string; // YYYY-MM-DD
  waivedReason?: string;
  waivedAt?: string;
  waivedBy?: string;
  createdAt: string;
}

export interface PaymentAllocation {
  id: string;
  paymentId: string;
  targetType: AllocationTarget;
  amountCents: number; // Negative only on reversal allocations
  contributionDueId?: string;
  loanInstalmentId?: string;
  fineId?: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  memberId: string;
  purpose: PaymentPurpose;
  amountCents: number;
  provider: PaymentProviderType;
  providerRef: string;
  status: PaymentStatus;
  effectiveDate: string; // YYYY-MM-DD
  paidAt: string; // ISO string
  notes?: string;
  recordedBy: string;
  reversesPaymentId?: string;
}

export interface LedgerEntry {
  id: string;
  transactionId: string;
  account: LedgerAccount;
  memberId?: string;
  debitCents: number;
  creditCents: number;
}

export interface LedgerTransaction {
  id: string;
  sequence: number;
  type: LedgerTxType;
  effectiveDate: string; // YYYY-MM-DD
  occurredAt: string; // ISO string
  description: string;
  reference?: string;
  memberId?: string;
  paymentId?: string;
  loanId?: string;
  fineId?: string;
  reversesTransactionId?: string;
  createdBy: string;
  entries: LedgerEntry[];
}

export interface ChamaState {
  version: number;
  settings: ChamaSettings;
  members: Member[];
  contributionDues: ContributionDue[];
  loans: Loan[];
  fines: Fine[];
  payments: Payment[];
  allocations: PaymentAllocation[];
  ledgerTransactions: LedgerTransaction[];
  nextSeq: number;
}
