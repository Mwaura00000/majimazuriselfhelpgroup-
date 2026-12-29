import type { ContributionDue, Fine, Loan, LoanInstalment } from "../types";
import { addDays } from "./dates";
import { mulBpsRound } from "./money";

export interface FineCandidate {
  memberId: string;
  type: "LATE_CONTRIBUTION" | "LATE_INSTALMENT";
  contributionDueId?: string;
  loanInstalmentId?: string;
  amountCents: number;
  reason: string;
  assessedDate: string;
}

/**
 * Check if a due date + grace days has strictly passed as of `asOfDate`.
 * Example: due on the 5th, 0 grace days -> overdue on the 6th ("2026-01-06" > "2026-01-05").
 */
export function isPastGracePeriod(dueDate: string, graceDays: number, asOfDate: string): boolean {
  const cutoff = addDays(dueDate, graceDays);
  return asOfDate > cutoff;
}

/**
 * Pure idempotent calculator for new late contribution fines & late instalment penalties.
 * Guarantees each contribution due or loan instalment gets at most ONE automatic fine.
 */
export function findNewOverdueFines(params: {
  asOfDate: string;
  graceDays: number;
  lateContributionFineCents: number;
  contributionDues: ContributionDue[];
  contributionPaidMap: Map<string, number>;
  loans: Loan[];
  instalmentPaidMap: Map<string, { interest: number; principal: number }>;
  existingFines: Fine[];
}): FineCandidate[] {
  const {
    asOfDate,
    graceDays,
    lateContributionFineCents,
    contributionDues,
    contributionPaidMap,
    loans,
    instalmentPaidMap,
    existingFines,
  } = params;

  const existingContribFineIds = new Set(
    existingFines
      .filter((f) => f.type === "LATE_CONTRIBUTION" && f.contributionDueId)
      .map((f) => f.contributionDueId!)
  );

  const existingInstFineIds = new Set(
    existingFines
      .filter((f) => f.type === "LATE_INSTALMENT" && f.loanInstalmentId)
      .map((f) => f.loanInstalmentId!)
  );

  const candidates: FineCandidate[] = [];

  for (const due of contributionDues) {
    if (existingContribFineIds.has(due.id)) continue;
    const paid = contributionPaidMap.get(due.id) ?? 0;
    const unpaid = due.amountDueCents - paid;
    if (unpaid <= 0) continue;
    if (!isPastGracePeriod(due.dueDate, graceDays, asOfDate)) continue;

    candidates.push({
      memberId: due.memberId,
      type: "LATE_CONTRIBUTION",
      contributionDueId: due.id,
      amountCents: lateContributionFineCents,
      reason: `Late contribution fine (${due.periodYear}-${due.periodMonth.toString().padStart(2, "0")})`,
      assessedDate: asOfDate,
    });
  }

  for (const loan of loans) {
    if (loan.status !== "DISBURSED") continue;
    for (const inst of loan.instalments as LoanInstalment[]) {
      if (existingInstFineIds.has(inst.id)) continue;
      const paid = instalmentPaidMap.get(inst.id) ?? { interest: 0, principal: 0 };
      const overduePrincipal = Math.max(0, inst.principalDueCents - paid.principal);
      const overdueInterest = Math.max(0, inst.interestDueCents - paid.interest);
      const overdueTotal = overduePrincipal + overdueInterest;
      if (overdueTotal <= 0) continue;
      if (!isPastGracePeriod(inst.dueDate, graceDays, asOfDate)) continue;

      const penaltyCents = mulBpsRound(overdueTotal, loan.latePenaltyBps);
      if (penaltyCents <= 0) continue;

      candidates.push({
        memberId: loan.memberId,
        type: "LATE_INSTALMENT",
        loanInstalmentId: inst.id,
        amountCents: penaltyCents,
        reason: `Late instalment #${inst.instalmentNumber} penalty (${loan.loanNumber})`,
        assessedDate: asOfDate,
      });
    }
  }

  return candidates;
}
