import { describe, expect, it } from "vitest";
import { computeDueDate } from "./dates";
import { findNewOverdueFines } from "./fines";
import { allocateLoanRepayment, calculateLoanSchedule } from "./loans";
import { mulBpsRound, parseKESToCents } from "./money";
import type { ContributionDue, Fine } from "../types";

describe("Required Chama Accounting Tests", () => {
  it("calculates 30,000 loan, 5%/mo, 3 months, FLAT accurately", () => {
    const schedule = calculateLoanSchedule({
      principalCents: 3_000_000, // KES 30,000
      interestRateBpsMonth: 500, // 5%
      termMonths: 3,
      method: "FLAT",
      disbursedDate: "2026-01-01",
    });

    expect(schedule.totalInterestCents).toBe(450_000); // KES 4,500
    expect(schedule.totalPayableCents).toBe(3_450_000); // KES 34,500
    expect(schedule.instalments.map((i) => i.totalDueCents)).toEqual([
      1_150_000,
      1_150_000,
      1_150_000,
    ]);
    expect(schedule.instalments[2].closingBalanceCents).toBe(0);
  });

  it("calculates 30,000 loan, 5%/mo, 3 months, REDUCING accurately", () => {
    const schedule = calculateLoanSchedule({
      principalCents: 3_000_000, // KES 30,000
      interestRateBpsMonth: 500, // 5%
      termMonths: 3,
      method: "REDUCING",
      disbursedDate: "2026-01-01",
    });

    expect(schedule.instalments.map((i) => i.interestDueCents)).toEqual([
      150_000, // 1,500
      100_000, // 1,000
      50_000,  // 500
    ]);
    expect(schedule.instalments.map((i) => i.totalDueCents)).toEqual([
      1_150_000, // 11,500
      1_100_000, // 11,000
      1_050_000, // 10,500
    ]);
    expect(schedule.totalInterestCents).toBe(300_000); // 3,000
    expect(schedule.totalPayableCents).toBe(3_300_000); // 33,000
    expect(schedule.instalments[2].closingBalanceCents).toBe(0);
  });

  it("creates only ONE fine for 2,000 contribution due 5th, 0 grace, unpaid on 6th even when job re-runs", () => {
    const due: ContributionDue = {
      id: "due-1",
      memberId: "m-1",
      periodYear: 2026,
      periodMonth: 1,
      dueDate: "2026-01-05",
      amountDueCents: 200_000, // KES 2,000
      createdAt: "2026-01-01T00:00:00.000Z",
    };

    const firstRun = findNewOverdueFines({
      asOfDate: "2026-01-06",
      graceDays: 0,
      lateContributionFineCents: 20_000,
      contributionDues: [due],
      contributionPaidMap: new Map(),
      loans: [],
      instalmentPaidMap: new Map(),
      existingFines: [],
    });

    expect(firstRun).toHaveLength(1);
    expect(firstRun[0].amountCents).toBe(20_000);

    const createdFine: Fine = {
      id: "fine-1",
      memberId: firstRun[0].memberId,
      type: firstRun[0].type,
      contributionDueId: firstRun[0].contributionDueId,
      amountCents: firstRun[0].amountCents,
      reason: firstRun[0].reason,
      assessedDate: firstRun[0].assessedDate,
      createdAt: "2026-01-06T00:00:00.000Z",
    };

    const secondRun = findNewOverdueFines({
      asOfDate: "2026-01-06",
      graceDays: 0,
      lateContributionFineCents: 20_000,
      contributionDues: [due],
      contributionPaidMap: new Map(),
      loans: [],
      instalmentPaidMap: new Map(),
      existingFines: [createdFine],
    });

    expect(secondRun).toHaveLength(0);
  });
});

describe("Edge Cases", () => {
  it("clamps due day to month end (Feb non-leap, leap year, April)", () => {
    expect(computeDueDate(2026, 2, 31)).toBe("2026-02-28");
    expect(computeDueDate(2024, 2, 31)).toBe("2024-02-29");
    expect(computeDueDate(2026, 4, 31)).toBe("2026-04-30");
  });

  it("puts rounding differences in the final instalment", () => {
    const schedule = calculateLoanSchedule({
      principalCents: 1_000_000, // 10,000 / 3
      interestRateBpsMonth: 500,
      termMonths: 3,
      method: "FLAT",
      disbursedDate: "2026-01-01",
    });

    expect(schedule.instalments[0].principalDueCents).toBe(333_333);
    expect(schedule.instalments[1].principalDueCents).toBe(333_333);
    expect(schedule.instalments[2].principalDueCents).toBe(333_334);
    expect(schedule.instalments[2].closingBalanceCents).toBe(0);
  });

  it("allocates repayments oldest-first: penalty -> interest -> principal, carrying excess forward", () => {
    const plan = allocateLoanRepayment(1_400_000, [
      {
        instalment: {
          id: "inst-1",
          loanId: "l-1",
          instalmentNumber: 1,
          dueDate: "2026-02-01",
          openingBalanceCents: 1_000_000,
          principalDueCents: 500_000,
          interestDueCents: 100_000,
          totalDueCents: 600_000,
          closingBalanceCents: 500_000,
        },
        penaltyRemainingCents: 50_000,
        interestRemainingCents: 100_000,
        principalRemainingCents: 500_000,
      },
      {
        instalment: {
          id: "inst-2",
          loanId: "l-1",
          instalmentNumber: 2,
          dueDate: "2026-03-01",
          openingBalanceCents: 500_000,
          principalDueCents: 500_000,
          interestDueCents: 50_000,
          totalDueCents: 550_000,
          closingBalanceCents: 0,
        },
        penaltyRemainingCents: 0,
        interestRemainingCents: 50_000,
        principalRemainingCents: 500_000,
      },
    ]);

    expect(plan.penaltyPaidCents).toBe(50_000);
    expect(plan.interestPaidCents).toBe(150_000);
    expect(plan.principalPaidCents).toBe(1_000_000);
    expect(plan.excessCents).toBe(200_000);
  });

  it("parses KES strings to integer cents accurately", () => {
    expect(parseKESToCents("2,500.50")).toBe(250_050);
    expect(parseKESToCents("KES 30,000")).toBe(3_000_000);
    expect(mulBpsRound(100_000, 1250)).toBe(12_500);
  });
});
