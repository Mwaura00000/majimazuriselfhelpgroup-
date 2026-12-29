import type {
  ChamaState,
  ChamaSettings,
  ContributionDue,
  DueStatus,
  Fine,
  FineStatus,
  LedgerAccount,
  LedgerTransaction,
  LedgerTxType,
  Loan,
  Member,
  Payment,
  PaymentAllocation,
  PaymentProviderType,
  SessionUser,
} from "../types";
import { computeDueDate, parseDateParts } from "../domain/dates";
import { findNewOverdueFines, isPastGracePeriod } from "../domain/fines";
import { allocateLoanRepayment, calculateLoanSchedule } from "../domain/loans";
import { computeMemberBalances } from "../domain/ledger";
import { formatKES } from "../domain/money";

let idCounter = 1000;
export function uid(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function assertAdmin(actor: SessionUser): void {
  if (actor.role !== "ADMIN") {
    throw new Error("Forbidden: Admin/Treasurer permission required.");
  }
}

export function assertMemberAccess(actor: SessionUser, targetMemberId: string): void {
  if (actor.role === "ADMIN") return;
  if (actor.memberId !== targetMemberId) {
    throw new Error("Forbidden: Members can only view their own records.");
  }
}

export function postLedgerTx(
  state: ChamaState,
  params: {
    type: LedgerTxType;
    effectiveDate: string;
    description: string;
    reference?: string;
    memberId?: string;
    paymentId?: string;
    loanId?: string;
    fineId?: string;
    reversesTransactionId?: string;
    createdBy: string;
    entries: Array<{
      account: LedgerAccount;
      memberId?: string;
      debitCents?: number;
      creditCents?: number;
    }>;
  }
): LedgerTransaction {
  const totalDebit = params.entries.reduce((s, e) => s + (e.debitCents ?? 0), 0);
  const totalCredit = params.entries.reduce((s, e) => s + (e.creditCents ?? 0), 0);
  if (totalDebit !== totalCredit || totalDebit <= 0) {
    throw new Error(`Unbalanced ledger transaction: debit=${totalDebit}, credit=${totalCredit}`);
  }

  const txId = uid("tx");
  const tx: LedgerTransaction = {
    id: txId,
    sequence: state.nextSeq,
    type: params.type,
    effectiveDate: params.effectiveDate,
    occurredAt: new Date().toISOString(),
    description: params.description,
    reference: params.reference,
    memberId: params.memberId,
    paymentId: params.paymentId,
    loanId: params.loanId,
    fineId: params.fineId,
    reversesTransactionId: params.reversesTransactionId,
    createdBy: params.createdBy,
    entries: params.entries.map((e, idx) => ({
      id: `${txId}-e${idx + 1}`,
      transactionId: txId,
      account: e.account,
      memberId: e.memberId ?? params.memberId,
      debitCents: e.debitCents ?? 0,
      creditCents: e.creditCents ?? 0,
    })),
  };

  state.nextSeq += 1;
  state.ledgerTransactions.push(tx);
  return tx;
}

// ─── Derived Status Helpers (from Allocations + Ledger) ──────

export function getContributionPaidMap(state: ChamaState): Map<string, number> {
  const map = new Map<string, number>();
  for (const a of state.allocations) {
    if (a.targetType === "CONTRIBUTION_DUE" && a.contributionDueId) {
      map.set(a.contributionDueId, (map.get(a.contributionDueId) ?? 0) + a.amountCents);
    }
  }
  return map;
}

export function getContributionStatus(
  due: ContributionDue,
  paidCents: number,
  settings: ChamaSettings
): DueStatus {
  if (paidCents >= due.amountDueCents) return "PAID";
  if (paidCents > 0) {
    return isPastGracePeriod(due.dueDate, settings.contributionGraceDays, settings.asOfDate)
      ? "OVERDUE"
      : "PARTIAL";
  }
  return isPastGracePeriod(due.dueDate, settings.contributionGraceDays, settings.asOfDate)
    ? "OVERDUE"
    : "PENDING";
}

export function getFinePaidMap(state: ChamaState): Map<string, number> {
  const map = new Map<string, number>();
  for (const a of state.allocations) {
    if (a.fineId && (a.targetType === "FINE" || a.targetType === "INSTALMENT_PENALTY")) {
      map.set(a.fineId, (map.get(a.fineId) ?? 0) + a.amountCents);
    }
  }
  return map;
}

export function getFineStatus(fine: Fine, paidCents: number): FineStatus {
  if (fine.waivedAt) return "WAIVED";
  if (paidCents >= fine.amountCents) return "PAID";
  if (paidCents > 0) return "PARTIAL";
  return "UNPAID";
}

export function getInstalmentPaidMap(
  state: ChamaState
): Map<string, { penalty: number; interest: number; principal: number }> {
  const map = new Map<string, { penalty: number; interest: number; principal: number }>();
  for (const a of state.allocations) {
    if (!a.loanInstalmentId) continue;
    const cur = map.get(a.loanInstalmentId) ?? { penalty: 0, interest: 0, principal: 0 };
    if (a.targetType === "INSTALMENT_PENALTY") cur.penalty += a.amountCents;
    if (a.targetType === "INSTALMENT_INTEREST") cur.interest += a.amountCents;
    if (a.targetType === "INSTALMENT_PRINCIPAL") cur.principal += a.amountCents;
    map.set(a.loanInstalmentId, cur);
  }
  return map;
}

// ─── State Mutations (Return Cloned State) ───────────────────

export function cloneState(state: ChamaState): ChamaState {
  return JSON.parse(JSON.stringify(state)) as ChamaState;
}

export function generateMonthlyDues(
  state: ChamaState,
  actor: SessionUser,
  year: number,
  month: number
): { state: ChamaState; createdCount: number } {
  assertAdmin(actor);
  const next = cloneState(state);
  const existing = new Set(
    next.contributionDues
      .filter((d) => d.periodYear === year && d.periodMonth === month)
      .map((d) => d.memberId)
  );

  const dueDate = computeDueDate(year, month, next.settings.contributionDueDay);
  let createdCount = 0;

  for (const member of next.members) {
    if (member.status !== "ACTIVE") continue;
    if (existing.has(member.id)) continue;

    next.contributionDues.push({
      id: uid("due"),
      memberId: member.id,
      periodYear: year,
      periodMonth: month,
      dueDate,
      amountDueCents: next.settings.monthlyContributionCents,
      createdAt: new Date().toISOString(),
    });
    createdCount += 1;
  }

  return { state: next, createdCount };
}

export function runOverdueFinesJob(
  state: ChamaState,
  actor: SessionUser
): { state: ChamaState; assessedCount: number } {
  assertAdmin(actor);
  const next = cloneState(state);
  const contribPaid = getContributionPaidMap(next);
  const instPaid = getInstalmentPaidMap(next);

  const candidates = findNewOverdueFines({
    asOfDate: next.settings.asOfDate,
    graceDays: next.settings.contributionGraceDays,
    lateContributionFineCents: next.settings.lateContributionFineCents,
    contributionDues: next.contributionDues,
    contributionPaidMap: contribPaid,
    loans: next.loans,
    instalmentPaidMap: instPaid,
    existingFines: next.fines,
  });

  for (const c of candidates) {
    const fine: Fine = {
      id: uid("fine"),
      memberId: c.memberId,
      type: c.type,
      contributionDueId: c.contributionDueId,
      loanInstalmentId: c.loanInstalmentId,
      amountCents: c.amountCents,
      reason: c.reason,
      assessedDate: c.assessedDate,
      createdAt: new Date().toISOString(),
    };
    next.fines.push(fine);

    postLedgerTx(next, {
      type: "FINE_ASSESSED",
      effectiveDate: c.assessedDate,
      description: c.reason,
      reference: fine.id.slice(-8).toUpperCase(),
      memberId: c.memberId,
      fineId: fine.id,
      createdBy: actor.name,
      entries: [
        { account: "FINE_RECEIVABLE", debitCents: c.amountCents },
        { account: "FINE_INCOME", creditCents: c.amountCents },
      ],
    });
  }

  return { state: next, assessedCount: candidates.length };
}

export function issueManualFine(
  state: ChamaState,
  actor: SessionUser,
  params: { memberId: string; amountCents: number; reason: string }
): ChamaState {
  assertAdmin(actor);
  if (params.amountCents <= 0) throw new Error("Fine amount must be positive.");
  if (!params.reason.trim()) throw new Error("A reason is required for a manual fine.");

  const next = cloneState(state);
  const fine: Fine = {
    id: uid("fine"),
    memberId: params.memberId,
    type: "MANUAL",
    amountCents: params.amountCents,
    reason: params.reason.trim(),
    assessedDate: next.settings.asOfDate,
    createdAt: new Date().toISOString(),
  };
  next.fines.push(fine);

  postLedgerTx(next, {
    type: "FINE_ASSESSED",
    effectiveDate: fine.assessedDate,
    description: `Manual fine: ${fine.reason}`,
    reference: fine.id.slice(-8).toUpperCase(),
    memberId: fine.memberId,
    fineId: fine.id,
    createdBy: actor.name,
    entries: [
      { account: "FINE_RECEIVABLE", debitCents: fine.amountCents },
      { account: "FINE_INCOME", creditCents: fine.amountCents },
    ],
  });

  return next;
}

export function waiveFine(
  state: ChamaState,
  actor: SessionUser,
  fineId: string,
  reason: string
): ChamaState {
  assertAdmin(actor);
  if (!reason.trim()) throw new Error("A reason is required to waive a fine.");

  const next = cloneState(state);
  const fine = next.fines.find((f) => f.id === fineId);
  if (!fine) throw new Error("Fine not found.");
  if (fine.waivedAt) throw new Error("Fine is already waived.");

  const paidCents = getFinePaidMap(next).get(fine.id) ?? 0;
  const remainingCents = fine.amountCents - paidCents;
  if (remainingCents <= 0) throw new Error("Cannot waive a fully paid fine.");

  fine.waivedReason = reason.trim();
  fine.waivedAt = new Date().toISOString();
  fine.waivedBy = actor.name;

  postLedgerTx(next, {
    type: "FINE_WAIVED",
    effectiveDate: next.settings.asOfDate,
    description: `Fine waived: ${fine.reason} (${reason.trim()})`,
    reference: fine.id.slice(-8).toUpperCase(),
    memberId: fine.memberId,
    fineId: fine.id,
    createdBy: actor.name,
    entries: [
      { account: "FINE_INCOME", debitCents: remainingCents },
      { account: "FINE_RECEIVABLE", creditCents: remainingCents },
    ],
  });

  return next;
}

export function recordContributionPayment(
  state: ChamaState,
  actor: SessionUser,
  params: {
    memberId: string;
    amountCents: number;
    provider: PaymentProviderType;
    providerRef: string;
    effectiveDate?: string;
    notes?: string;
  }
): ChamaState {
  assertMemberAccess(actor, params.memberId);
  if (params.amountCents <= 0) throw new Error("Payment amount must be positive.");

  const next = cloneState(state);
  const effDate = params.effectiveDate ?? next.settings.asOfDate;

  const payment: Payment = {
    id: uid("pay"),
    memberId: params.memberId,
    purpose: "CONTRIBUTION",
    amountCents: params.amountCents,
    provider: params.provider,
    providerRef: params.providerRef,
    status: "CONFIRMED",
    effectiveDate: effDate,
    paidAt: new Date().toISOString(),
    notes: params.notes,
    recordedBy: actor.name,
  };
  next.payments.push(payment);

  const paidMap = getContributionPaidMap(next);
  const unpaidDues = next.contributionDues
    .filter((d) => d.memberId === params.memberId)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  let remaining = params.amountCents;
  let appliedToDues = 0;

  for (const due of unpaidDues) {
    if (remaining <= 0) break;
    const alreadyPaid = paidMap.get(due.id) ?? 0;
    const owed = Math.max(0, due.amountDueCents - alreadyPaid);
    if (owed <= 0) continue;

    const take = Math.min(remaining, owed);
    next.allocations.push({
      id: uid("alloc"),
      paymentId: payment.id,
      targetType: "CONTRIBUTION_DUE",
      contributionDueId: due.id,
      amountCents: take,
      createdAt: new Date().toISOString(),
    });
    appliedToDues += take;
    remaining -= take;
  }

  if (remaining > 0) {
    next.allocations.push({
      id: uid("alloc"),
      paymentId: payment.id,
      targetType: "ADVANCE_CREDIT",
      amountCents: remaining,
      createdAt: new Date().toISOString(),
    });
  }

  const entries: Array<{
    account: LedgerAccount;
    debitCents?: number;
    creditCents?: number;
  }> = [{ account: "CASH", debitCents: params.amountCents }];

  // All contributions (including advance contribution payments) grow MEMBER_SAVINGS
  if (appliedToDues > 0) {
    entries.push({ account: "MEMBER_SAVINGS", creditCents: appliedToDues });
  }
  if (remaining > 0) {
    entries.push({ account: "MEMBER_SAVINGS", creditCents: remaining });
  }

  postLedgerTx(next, {
    type: "CONTRIBUTION_PAYMENT",
    effectiveDate: effDate,
    description:
      remaining > 0
        ? `Contribution payment (${params.providerRef}) incl. ${formatKES(remaining)} advance`
        : `Contribution payment (${params.providerRef})`,
    reference: params.providerRef,
    memberId: params.memberId,
    paymentId: payment.id,
    createdBy: actor.name,
    entries,
  });

  return next;
}

export function recordFinePayment(
  state: ChamaState,
  actor: SessionUser,
  params: {
    fineId: string;
    amountCents: number;
    provider: PaymentProviderType;
    providerRef: string;
    effectiveDate?: string;
  }
): ChamaState {
  const next = cloneState(state);
  const fine = next.fines.find((f) => f.id === params.fineId);
  if (!fine) throw new Error("Fine not found.");
  assertMemberAccess(actor, fine.memberId);
  if (fine.waivedAt) throw new Error("Cannot pay a waived fine.");
  if (params.amountCents <= 0) throw new Error("Amount must be positive.");

  const paid = getFinePaidMap(next).get(fine.id) ?? 0;
  const remaining = fine.amountCents - paid;
  const apply = Math.min(params.amountCents, remaining);
  if (apply <= 0) throw new Error("Fine is already paid.");

  const effDate = params.effectiveDate ?? next.settings.asOfDate;
  const payment: Payment = {
    id: uid("pay"),
    memberId: fine.memberId,
    purpose: "FINE",
    amountCents: apply,
    provider: params.provider,
    providerRef: params.providerRef,
    status: "CONFIRMED",
    effectiveDate: effDate,
    paidAt: new Date().toISOString(),
    recordedBy: actor.name,
  };
  next.payments.push(payment);

  next.allocations.push({
    id: uid("alloc"),
    paymentId: payment.id,
    targetType: fine.loanInstalmentId ? "INSTALMENT_PENALTY" : "FINE",
    fineId: fine.id,
    loanInstalmentId: fine.loanInstalmentId,
    amountCents: apply,
    createdAt: new Date().toISOString(),
  });

  postLedgerTx(next, {
    type: "FINE_PAYMENT",
    effectiveDate: effDate,
    description: `Fine payment: ${fine.reason}`,
    reference: params.providerRef,
    memberId: fine.memberId,
    paymentId: payment.id,
    fineId: fine.id,
    createdBy: actor.name,
    entries: [
      { account: "CASH", debitCents: apply },
      { account: "FINE_RECEIVABLE", creditCents: apply },
    ],
  });

  return next;
}

export function applyForLoan(
  state: ChamaState,
  actor: SessionUser,
  params: {
    memberId: string;
    principalCents: number;
    termMonths: number;
    purpose: string;
  }
): ChamaState {
  assertMemberAccess(actor, params.memberId);
  const next = cloneState(state);
  const balances = computeMemberBalances(next.ledgerTransactions, params.memberId);
  const maxLoanCents = Math.floor(
    (balances.savingsCents * next.settings.maxLoanMultipleBps) / 10000
  );

  if (params.principalCents <= 0) throw new Error("Loan amount must be positive.");
  if (params.principalCents > maxLoanCents) {
    throw new Error(
      `Exceeds maximum eligible loan of ${formatKES(maxLoanCents)} based on your contributions.`
    );
  }

  const preview = calculateLoanSchedule({
    principalCents: params.principalCents,
    interestRateBpsMonth: next.settings.loanInterestRateBpsMonth,
    termMonths: params.termMonths,
    method: next.settings.loanInterestMethod,
    disbursedDate: next.settings.asOfDate,
  });

  const loanNumber = `LN-${(next.loans.length + 1).toString().padStart(3, "0")}`;
  const loan: Loan = {
    id: uid("loan"),
    loanNumber,
    memberId: params.memberId,
    principalCents: params.principalCents,
    termMonths: params.termMonths,
    interestRateBpsMonth: next.settings.loanInterestRateBpsMonth,
    interestMethod: next.settings.loanInterestMethod,
    latePenaltyBps: next.settings.lateInstalmentPenaltyBps,
    totalInterestCents: preview.totalInterestCents,
    totalPayableCents: preview.totalPayableCents,
    purpose: params.purpose.trim() || "Personal development",
    status: "PENDING",
    appliedAt: next.settings.asOfDate,
    instalments: [],
  };
  next.loans.push(loan);
  return next;
}

export function reviewLoan(
  state: ChamaState,
  actor: SessionUser,
  loanId: string,
  decision: "APPROVE" | "REJECT",
  rejectionReason?: string
): ChamaState {
  assertAdmin(actor);
  const next = cloneState(state);
  const loan = next.loans.find((l) => l.id === loanId);
  if (!loan) throw new Error("Loan not found.");
  if (loan.status !== "PENDING") throw new Error("Only pending loans can be reviewed.");

  loan.status = decision === "APPROVE" ? "APPROVED" : "REJECTED";
  loan.reviewedAt = next.settings.asOfDate;
  loan.reviewedBy = actor.name;
  if (decision === "REJECT") {
    loan.rejectionReason = rejectionReason?.trim() || "Not approved by committee.";
  }
  return next;
}

export function disburseLoan(
  state: ChamaState,
  actor: SessionUser,
  loanId: string,
  disbursedDate?: string
): ChamaState {
  assertAdmin(actor);
  const next = cloneState(state);
  const loan = next.loans.find((l) => l.id === loanId);
  if (!loan) throw new Error("Loan not found.");
  if (loan.status !== "APPROVED") throw new Error("Only approved loans can be disbursed.");

  const date = disbursedDate ?? next.settings.asOfDate;
  const schedule = calculateLoanSchedule({
    principalCents: loan.principalCents,
    interestRateBpsMonth: loan.interestRateBpsMonth,
    termMonths: loan.termMonths,
    method: loan.interestMethod,
    disbursedDate: date,
    dueDay: parseDateParts(date).day,
  });

  loan.status = "DISBURSED";
  loan.disbursedAt = date;
  loan.totalInterestCents = schedule.totalInterestCents;
  loan.totalPayableCents = schedule.totalPayableCents;
  loan.instalments = schedule.instalments.map((inst) => ({
    ...inst,
    id: uid("inst"),
    loanId: loan.id,
  }));

  postLedgerTx(next, {
    type: "LOAN_DISBURSEMENT",
    effectiveDate: date,
    description: `Loan disbursed: ${loan.loanNumber} (${loan.interestMethod})`,
    reference: loan.loanNumber,
    memberId: loan.memberId,
    loanId: loan.id,
    createdBy: actor.name,
    entries: [
      { account: "LOANS_RECEIVABLE", debitCents: loan.principalCents },
      { account: "CASH", creditCents: loan.principalCents },
    ],
  });

  return next;
}

export function recordLoanRepayment(
  state: ChamaState,
  actor: SessionUser,
  params: {
    loanId: string;
    amountCents: number;
    provider: PaymentProviderType;
    providerRef: string;
    effectiveDate?: string;
  }
): ChamaState {
  const next = cloneState(state);
  const loan = next.loans.find((l) => l.id === params.loanId);
  if (!loan) throw new Error("Loan not found.");
  assertMemberAccess(actor, loan.memberId);
  if (loan.status !== "DISBURSED") throw new Error("Only active disbursed loans accept repayments.");
  if (params.amountCents <= 0) throw new Error("Repayment amount must be positive.");

  const effDate = params.effectiveDate ?? next.settings.asOfDate;
  const instPaid = getInstalmentPaidMap(next);
  const finePaid = getFinePaidMap(next);

  const outstandingList = loan.instalments.map((inst) => {
    const paid = instPaid.get(inst.id) ?? { penalty: 0, interest: 0, principal: 0 };
    const finesForInst = next.fines.filter(
      (f) => f.loanInstalmentId === inst.id && !f.waivedAt
    );
    const totalPenaltyAssessed = finesForInst.reduce((s, f) => s + f.amountCents, 0);
    const totalPenaltyPaid = finesForInst.reduce((s, f) => s + (finePaid.get(f.id) ?? 0), 0);
    return {
      instalment: inst,
      penaltyRemainingCents: Math.max(0, totalPenaltyAssessed - totalPenaltyPaid),
      interestRemainingCents: Math.max(0, inst.interestDueCents - paid.interest),
      principalRemainingCents: Math.max(0, inst.principalDueCents - paid.principal),
    };
  });

  const plan = allocateLoanRepayment(params.amountCents, outstandingList);

  const payment: Payment = {
    id: uid("pay"),
    memberId: loan.memberId,
    purpose: "LOAN_REPAYMENT",
    amountCents: params.amountCents,
    provider: params.provider,
    providerRef: params.providerRef,
    status: "CONFIRMED",
    effectiveDate: effDate,
    paidAt: new Date().toISOString(),
    recordedBy: actor.name,
  };
  next.payments.push(payment);

  for (const alloc of plan.allocations) {
    let fineId: string | undefined;
    if (alloc.targetType === "INSTALMENT_PENALTY") {
      const f = next.fines.find(
        (fn) => fn.loanInstalmentId === alloc.loanInstalmentId && !fn.waivedAt
      );
      fineId = f?.id;
    }
    next.allocations.push({
      id: uid("alloc"),
      paymentId: payment.id,
      targetType: alloc.targetType,
      loanInstalmentId: alloc.loanInstalmentId,
      fineId,
      amountCents: alloc.amountCents,
      createdAt: new Date().toISOString(),
    });
  }

  if (plan.excessCents > 0) {
    next.allocations.push({
      id: uid("alloc"),
      paymentId: payment.id,
      targetType: "ADVANCE_CREDIT",
      amountCents: plan.excessCents,
      createdAt: new Date().toISOString(),
    });
  }

  const entries: Array<{
    account: LedgerAccount;
    debitCents?: number;
    creditCents?: number;
  }> = [{ account: "CASH", debitCents: params.amountCents }];

  if (plan.penaltyPaidCents > 0) {
    entries.push({ account: "FINE_RECEIVABLE", creditCents: plan.penaltyPaidCents });
  }
  if (plan.interestPaidCents > 0) {
    entries.push({ account: "INTEREST_INCOME", creditCents: plan.interestPaidCents });
  }
  if (plan.principalPaidCents > 0) {
    entries.push({ account: "LOANS_RECEIVABLE", creditCents: plan.principalPaidCents });
  }
  if (plan.excessCents > 0) {
    entries.push({ account: "MEMBER_ADVANCE", creditCents: plan.excessCents });
  }

  postLedgerTx(next, {
    type: "LOAN_REPAYMENT",
    effectiveDate: effDate,
    description: `Loan repayment ${loan.loanNumber} (${params.providerRef})`,
    reference: params.providerRef,
    memberId: loan.memberId,
    paymentId: payment.id,
    loanId: loan.id,
    createdBy: actor.name,
    entries,
  });

  // Check if loan is fully paid off
  const newInstPaid = getInstalmentPaidMap(next);
  const allCleared = loan.instalments.every((inst) => {
    const p = newInstPaid.get(inst.id) ?? { penalty: 0, interest: 0, principal: 0 };
    return p.principal >= inst.principalDueCents && p.interest >= inst.interestDueCents;
  });
  if (allCleared) {
    loan.status = "PAID_OFF";
    loan.paidOffAt = effDate;
  }

  return next;
}

export function reversePayment(
  state: ChamaState,
  actor: SessionUser,
  paymentId: string,
  reason: string
): ChamaState {
  assertAdmin(actor);
  if (!reason.trim()) throw new Error("A reason is required to reverse a payment.");

  const next = cloneState(state);
  const original = next.payments.find((p) => p.id === paymentId);
  if (!original) throw new Error("Payment not found.");
  if (original.status === "REVERSED") throw new Error("Payment is already reversed.");

  original.status = "REVERSED";

  const reversalPay: Payment = {
    id: uid("pay"),
    memberId: original.memberId,
    purpose: original.purpose,
    amountCents: -original.amountCents,
    provider: original.provider,
    providerRef: `REV-${original.providerRef}`,
    status: "CONFIRMED",
    effectiveDate: next.settings.asOfDate,
    paidAt: new Date().toISOString(),
    notes: `Reversal: ${reason.trim()}`,
    recordedBy: actor.name,
    reversesPaymentId: original.id,
  };
  next.payments.push(reversalPay);

  // Mirror negative allocations so contribution/fine/loan statuses update accurately
  const origAllocs = next.allocations.filter((a) => a.paymentId === original.id);
  for (const a of origAllocs) {
    next.allocations.push({
      id: uid("alloc"),
      paymentId: reversalPay.id,
      targetType: a.targetType,
      contributionDueId: a.contributionDueId,
      loanInstalmentId: a.loanInstalmentId,
      fineId: a.fineId,
      amountCents: -a.amountCents,
      createdAt: new Date().toISOString(),
    });
  }

  // Post exact mirror-image ledger transaction (append-only!)
  const origTx = next.ledgerTransactions.find((tx) => tx.paymentId === original.id);
  if (origTx) {
    postLedgerTx(next, {
      type: "REVERSAL",
      effectiveDate: next.settings.asOfDate,
      description: `REVERSAL of ${origTx.description}: ${reason.trim()}`,
      reference: `REV-${original.providerRef}`,
      memberId: original.memberId,
      paymentId: reversalPay.id,
      loanId: origTx.loanId,
      fineId: origTx.fineId,
      reversesTransactionId: origTx.id,
      createdBy: actor.name,
      entries: origTx.entries.map((e) => ({
        account: e.account,
        memberId: e.memberId,
        debitCents: e.creditCents,
        creditCents: e.debitCents,
      })),
    });
  }

  return next;
}

export function addMember(
  state: ChamaState,
  actor: SessionUser,
  params: { fullName: string; phone: string; email: string; nationalId: string }
): ChamaState {
  assertAdmin(actor);
  const next = cloneState(state);
  const num = `MM-${(next.members.length + 1).toString().padStart(3, "0")}`;
  const member: Member = {
    id: uid("mem"),
    memberNumber: num,
    fullName: params.fullName.trim(),
    phone: params.phone.trim(),
    email: params.email.trim(),
    nationalId: params.nationalId.trim(),
    status: "ACTIVE",
    joinedAt: next.settings.asOfDate,
    role: "MEMBER",
  };
  next.members.push(member);
  return next;
}

export function updateMember(
  state: ChamaState,
  actor: SessionUser,
  memberId: string,
  updates: Partial<Pick<Member, "fullName" | "phone" | "email" | "nationalId" | "status">>
): ChamaState {
  assertAdmin(actor);
  const next = cloneState(state);
  const m = next.members.find((x) => x.id === memberId);
  if (!m) throw new Error("Member not found.");
  Object.assign(m, updates);
  if (updates.status === "INACTIVE") {
    m.deactivatedAt = next.settings.asOfDate;
  } else if (updates.status === "ACTIVE") {
    m.deactivatedAt = undefined;
  }
  return next;
}

export function updateSettings(
  state: ChamaState,
  actor: SessionUser,
  updates: Partial<ChamaSettings>
): ChamaState {
  assertAdmin(actor);
  const next = cloneState(state);
  next.settings = { ...next.settings, ...updates };
  return next;
}
