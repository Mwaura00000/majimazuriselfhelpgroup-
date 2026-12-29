import type { LedgerAccount, LedgerTransaction } from "../types";

/**
 * Derive account net balance from append-only ledger transactions.
 * - Asset accounts (CASH, LOANS_RECEIVABLE, FINE_RECEIVABLE): debit - credit
 * - Liability/Equity/Revenue accounts: credit - debit
 */
export function getAccountBalance(
  transactions: LedgerTransaction[],
  account: LedgerAccount,
  memberId?: string
): number {
  const isAsset =
    account === "CASH" || account === "LOANS_RECEIVABLE" || account === "FINE_RECEIVABLE";

  let debits = 0;
  let credits = 0;

  for (const tx of transactions) {
    for (const entry of tx.entries) {
      if (entry.account !== account) continue;
      if (memberId && entry.memberId !== memberId) continue;
      debits += entry.debitCents;
      credits += entry.creditCents;
    }
  }

  return isAsset ? debits - credits : credits - debits;
}

export interface DashboardBalances {
  totalContributionsCents: number;
  cashAvailableCents: number;
  loansOutstandingCents: number;
  interestEarnedCents: number;
  finesUnpaidCents: number;
  memberAdvancesCents: number;
}

export function computeChamaBalances(transactions: LedgerTransaction[]): DashboardBalances {
  return {
    totalContributionsCents: getAccountBalance(transactions, "MEMBER_SAVINGS"),
    cashAvailableCents: getAccountBalance(transactions, "CASH"),
    loansOutstandingCents: getAccountBalance(transactions, "LOANS_RECEIVABLE"),
    interestEarnedCents: getAccountBalance(transactions, "INTEREST_INCOME"),
    finesUnpaidCents: getAccountBalance(transactions, "FINE_RECEIVABLE"),
    memberAdvancesCents: getAccountBalance(transactions, "MEMBER_ADVANCE"),
  };
}

export interface MemberBalances {
  savingsCents: number;
  loanBalanceCents: number;
  unpaidFinesCents: number;
  advanceCreditCents: number;
  netPositionCents: number; // savings + advance - loanBalance - unpaidFines
}

export function computeMemberBalances(
  transactions: LedgerTransaction[],
  memberId: string
): MemberBalances {
  const savingsCents = getAccountBalance(transactions, "MEMBER_SAVINGS", memberId);
  const loanBalanceCents = getAccountBalance(transactions, "LOANS_RECEIVABLE", memberId);
  const unpaidFinesCents = getAccountBalance(transactions, "FINE_RECEIVABLE", memberId);
  const advanceCreditCents = getAccountBalance(transactions, "MEMBER_ADVANCE", memberId);
  return {
    savingsCents,
    loanBalanceCents,
    unpaidFinesCents,
    advanceCreditCents,
    netPositionCents: savingsCents + advanceCreditCents - loanBalanceCents - unpaidFinesCents,
  };
}

export interface StatementLine {
  transactionId: string;
  sequence: number;
  date: string;
  type: string;
  reference: string;
  description: string;
  debitCents: number; // decreases member net position (loan disbursed, fine assessed, reversal)
  creditCents: number; // increases member net position (contribution, repayment, waiver)
  runningBalanceCents: number;
}

export interface MemberStatement {
  memberId: string;
  fromDate: string;
  toDate: string;
  openingBalanceCents: number;
  closingBalanceCents: number;
  lines: StatementLine[];
  totals: MemberBalances;
}

/**
 * Compute how a single ledger transaction affects a member's net standing:
 *   Net = Savings + Advance - Loans Receivable - Unpaid Fines
 */
function memberNetDelta(tx: LedgerTransaction, memberId: string): {
  debitCents: number;
  creditCents: number;
  deltaCents: number;
} {
  let delta = 0;
  for (const e of tx.entries) {
    if (e.memberId !== memberId) continue;
    if (e.account === "MEMBER_SAVINGS" || e.account === "MEMBER_ADVANCE") {
      delta += e.creditCents - e.debitCents;
    } else if (e.account === "LOANS_RECEIVABLE" || e.account === "FINE_RECEIVABLE") {
      delta -= e.debitCents - e.creditCents;
    }
  }
  return {
    debitCents: delta < 0 ? -delta : 0,
    creditCents: delta > 0 ? delta : 0,
    deltaCents: delta,
  };
}

export function buildMemberStatement(params: {
  transactions: LedgerTransaction[];
  memberId: string;
  fromDate: string;
  toDate: string;
}): MemberStatement {
  const { transactions, memberId, fromDate, toDate } = params;

  const sorted = [...transactions]
    .filter((tx) => tx.entries.some((e) => e.memberId === memberId))
    .sort((a, b) =>
      a.effectiveDate === b.effectiveDate
        ? a.sequence - b.sequence
        : a.effectiveDate.localeCompare(b.effectiveDate)
    );

  let openingBalanceCents = 0;
  const lines: StatementLine[] = [];
  let running = 0;

  for (const tx of sorted) {
    const impact = memberNetDelta(tx, memberId);
    if (impact.deltaCents === 0) continue;

    if (tx.effectiveDate < fromDate) {
      openingBalanceCents += impact.deltaCents;
      running = openingBalanceCents;
    } else if (tx.effectiveDate <= toDate) {
      running += impact.deltaCents;
      lines.push({
        transactionId: tx.id,
        sequence: tx.sequence,
        date: tx.effectiveDate,
        type: tx.type,
        reference: tx.reference ?? tx.id.slice(-8).toUpperCase(),
        description: tx.description,
        debitCents: impact.debitCents,
        creditCents: impact.creditCents,
        runningBalanceCents: running,
      });
    }
  }

  return {
    memberId,
    fromDate,
    toDate,
    openingBalanceCents,
    closingBalanceCents: running,
    lines,
    totals: computeMemberBalances(
      sorted.filter((tx) => tx.effectiveDate <= toDate),
      memberId
    ),
  };
}

export function isTransactionBalanced(tx: LedgerTransaction): boolean {
  const totalDebit = tx.entries.reduce((sum, e) => sum + e.debitCents, 0);
  const totalCredit = tx.entries.reduce((sum, e) => sum + e.creditCents, 0);
  return totalDebit === totalCredit && totalDebit > 0;
}
