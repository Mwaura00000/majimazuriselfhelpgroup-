import type { InterestMethod, LoanInstalment } from "../types";
import { addMonthsClamped, parseDateParts } from "./dates";
import { mulBpsRound } from "./money";

export interface GeneratedInstalment {
  instalmentNumber: number;
  dueDate: string;
  openingBalanceCents: number;
  principalDueCents: number;
  interestDueCents: number;
  totalDueCents: number;
  closingBalanceCents: number;
}

export interface LoanScheduleResult {
  principalCents: number;
  totalInterestCents: number;
  totalPayableCents: number;
  instalments: GeneratedInstalment[];
}

/**
 * Pure integer-cent loan repayment schedule generator.
 * - FLAT: totalInterest = principal * rate * term. Split evenly, remainder in final instalment.
 * - REDUCING (equal principal): each month's interest = openingBalance * rate. Principal split evenly, remainder in final instalment.
 */
export function calculateLoanSchedule(params: {
  principalCents: number;
  interestRateBpsMonth: number;
  termMonths: number;
  method: InterestMethod;
  disbursedDate: string; // YYYY-MM-DD
  dueDay?: number;
}): LoanScheduleResult {
  const { principalCents, interestRateBpsMonth, termMonths, method, disbursedDate } = params;
  if (principalCents <= 0) throw new Error("Loan principal must be greater than zero");
  if (termMonths <= 0) throw new Error("Loan term must be at least 1 month");
  if (interestRateBpsMonth < 0) throw new Error("Interest rate cannot be negative");

  const targetDay = params.dueDay ?? parseDateParts(disbursedDate).day;
  const basePrincipal = Math.floor(principalCents / termMonths);
  const principalRemainder = principalCents - basePrincipal * termMonths;

  const instalments: GeneratedInstalment[] = [];
  let remainingBalance = principalCents;
  let totalInterestCents = 0;

  if (method === "FLAT") {
    const flatTotalInterest = mulBpsRound(principalCents, interestRateBpsMonth * termMonths);
    const baseInterest = Math.floor(flatTotalInterest / termMonths);
    const interestRemainder = flatTotalInterest - baseInterest * termMonths;

    for (let i = 1; i <= termMonths; i++) {
      const isLast = i === termMonths;
      const principalDueCents = basePrincipal + (isLast ? principalRemainder : 0);
      const interestDueCents = baseInterest + (isLast ? interestRemainder : 0);
      const openingBalanceCents = remainingBalance;
      remainingBalance -= principalDueCents;
      totalInterestCents += interestDueCents;

      instalments.push({
        instalmentNumber: i,
        dueDate: addMonthsClamped(disbursedDate, i, targetDay),
        openingBalanceCents,
        principalDueCents,
        interestDueCents,
        totalDueCents: principalDueCents + interestDueCents,
        closingBalanceCents: remainingBalance,
      });
    }
  } else {
    // REDUCING (equal principal)
    for (let i = 1; i <= termMonths; i++) {
      const isLast = i === termMonths;
      const principalDueCents = basePrincipal + (isLast ? principalRemainder : 0);
      const openingBalanceCents = remainingBalance;
      const interestDueCents = mulBpsRound(openingBalanceCents, interestRateBpsMonth);
      remainingBalance -= principalDueCents;
      totalInterestCents += interestDueCents;

      instalments.push({
        instalmentNumber: i,
        dueDate: addMonthsClamped(disbursedDate, i, targetDay),
        openingBalanceCents,
        principalDueCents,
        interestDueCents,
        totalDueCents: principalDueCents + interestDueCents,
        closingBalanceCents: remainingBalance,
      });
    }
  }

  return {
    principalCents,
    totalInterestCents,
    totalPayableCents: principalCents + totalInterestCents,
    instalments,
  };
}

export interface InstalmentOutstanding {
  instalment: LoanInstalment;
  penaltyRemainingCents: number;
  interestRemainingCents: number;
  principalRemainingCents: number;
}

export interface RepaymentAllocationPlan {
  allocations: Array<{
    targetType: "INSTALMENT_PENALTY" | "INSTALMENT_INTEREST" | "INSTALMENT_PRINCIPAL";
    loanInstalmentId: string;
    instalmentNumber: number;
    amountCents: number;
  }>;
  penaltyPaidCents: number;
  interestPaidCents: number;
  principalPaidCents: number;
  excessCents: number;
}

/**
 * Allocate a loan repayment to the oldest instalment first,
 * strictly in the order: PENALTY -> INTEREST -> PRINCIPAL.
 * Any excess after clearing all instalments is returned as excessCents to carry forward.
 */
export function allocateLoanRepayment(
  paymentAmountCents: number,
  instalmentsOutstanding: InstalmentOutstanding[]
): RepaymentAllocationPlan {
  if (paymentAmountCents <= 0) {
    throw new Error("Repayment amount must be positive");
  }

  let remaining = paymentAmountCents;
  const sorted = [...instalmentsOutstanding].sort(
    (a, b) => a.instalment.instalmentNumber - b.instalment.instalmentNumber
  );

  const allocations: RepaymentAllocationPlan["allocations"] = [];
  let penaltyPaidCents = 0;
  let interestPaidCents = 0;
  let principalPaidCents = 0;

  for (const item of sorted) {
    if (remaining <= 0) break;

    if (item.penaltyRemainingCents > 0) {
      const take = Math.min(remaining, item.penaltyRemainingCents);
      allocations.push({
        targetType: "INSTALMENT_PENALTY",
        loanInstalmentId: item.instalment.id,
        instalmentNumber: item.instalment.instalmentNumber,
        amountCents: take,
      });
      penaltyPaidCents += take;
      remaining -= take;
    }

    if (remaining > 0 && item.interestRemainingCents > 0) {
      const take = Math.min(remaining, item.interestRemainingCents);
      allocations.push({
        targetType: "INSTALMENT_INTEREST",
        loanInstalmentId: item.instalment.id,
        instalmentNumber: item.instalment.instalmentNumber,
        amountCents: take,
      });
      interestPaidCents += take;
      remaining -= take;
    }

    if (remaining > 0 && item.principalRemainingCents > 0) {
      const take = Math.min(remaining, item.principalRemainingCents);
      allocations.push({
        targetType: "INSTALMENT_PRINCIPAL",
        loanInstalmentId: item.instalment.id,
        instalmentNumber: item.instalment.instalmentNumber,
        amountCents: take,
      });
      principalPaidCents += take;
      remaining -= take;
    }
  }

  return {
    allocations,
    penaltyPaidCents,
    interestPaidCents,
    principalPaidCents,
    excessCents: remaining,
  };
}
