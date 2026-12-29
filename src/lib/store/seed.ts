import type { ChamaState, Member, SessionUser } from "../types";
import {
  applyForLoan,
  disburseLoan,
  generateMonthlyDues,
  recordContributionPayment,
  recordLoanRepayment,
  reviewLoan,
  runOverdueFinesJob,
  waiveFine,
} from "./engine";

export const DEMO_ADMIN: SessionUser = {
  id: "u-admin",
  name: "Grace Wanjiku",
  email: "admin@majimazurichama.co.ke",
  role: "ADMIN",
  memberId: "m-01",
};

const SEED_MEMBERS: Member[] = [
  { id: "m-01", memberNumber: "MM-001", fullName: "Grace Wanjiku", phone: "0712 345 001", email: "admin@majimazurichama.co.ke", nationalId: "24811201", status: "ACTIVE", joinedAt: "2026-06-01", role: "ADMIN" },
  { id: "m-02", memberNumber: "MM-002", fullName: "Brian Kamau", phone: "0722 345 002", email: "brian@majimazurichama.co.ke", nationalId: "28123402", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-03", memberNumber: "MM-003", fullName: "Amina Hassan", phone: "0733 345 003", email: "amina@majimazurichama.co.ke", nationalId: "29456103", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-04", memberNumber: "MM-004", fullName: "David Ochieng", phone: "0701 345 004", email: "david@majimazurichama.co.ke", nationalId: "27345204", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-05", memberNumber: "MM-005", fullName: "Faith Mutua", phone: "0715 345 005", email: "faith@majimazurichama.co.ke", nationalId: "30112905", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-06", memberNumber: "MM-006", fullName: "Peter Kiprop", phone: "0728 345 006", email: "peter@majimazurichama.co.ke", nationalId: "26789006", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-07", memberNumber: "MM-007", fullName: "Esther Nyambura", phone: "0790 345 007", email: "esther@majimazurichama.co.ke", nationalId: "31234507", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-08", memberNumber: "MM-008", fullName: "Samuel Mwangi", phone: "0718 345 008", email: "samuel@majimazurichama.co.ke", nationalId: "25678108", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-09", memberNumber: "MM-009", fullName: "Lucy Akinyi", phone: "0720 345 009", email: "lucy@majimazurichama.co.ke", nationalId: "32098409", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
  { id: "m-10", memberNumber: "MM-010", fullName: "John Njoroge", phone: "0741 345 010", email: "john@majimazurichama.co.ke", nationalId: "28901210", status: "ACTIVE", joinedAt: "2026-06-01", role: "MEMBER" },
];

export function createSeedState(): ChamaState {
  // Demo starts on Dec 10, 2026 — right after the Dec 5 due date so overdue/fine mechanics shine immediately!
  let state: ChamaState = {
    version: 2,
    settings: {
      chamaName: "Majimazuri Chama",
      currency: "KES",
      timezone: "Africa/Nairobi",
      monthlyContributionCents: 200_000, // KES 2,000
      contributionDueDay: 5,
      contributionGraceDays: 0,
      lateContributionFineCents: 20_000, // KES 200
      loanInterestRateBpsMonth: 500, // 5% per month
      loanInterestMethod: "REDUCING",
      lateInstalmentPenaltyBps: 1000, // 10% once
      maxLoanMultipleBps: 30000, // 3.0× total contributions
      asOfDate: "2026-12-10",
    },
    members: SEED_MEMBERS,
    contributionDues: [],
    loans: [],
    fines: [],
    payments: [],
    allocations: [],
    ledgerTransactions: [],
    nextSeq: 1,
  };

  // Generate 6 months of monthly dues: Jul 2026 -> Dec 2026
  const months: Array<[number, number]> = [
    [2026, 7],
    [2026, 8],
    [2026, 9],
    [2026, 10],
    [2026, 11],
    [2026, 12],
  ];

  for (const [y, m] of months) {
    state = generateMonthlyDues(state, DEMO_ADMIN, y, m).state;
  }

  // Record realistic contributions across the 6 months
  for (let i = 0; i < months.length; i++) {
    const [y, m] = months[i];
    const payDate = `${y}-${m.toString().padStart(2, "0")}-04`;

    for (const member of SEED_MEMBERS) {
      // Simulate realistic mix in recent months
      if (member.id === "m-04" && m === 12) continue; // Overdue Dec
      if (member.id === "m-06" && m >= 11) continue; // Overdue Nov & Dec
      if (member.id === "m-08" && m === 12) {
        // Partial payment in Dec (KES 1,000 of 2,000)
        state = recordContributionPayment(state, DEMO_ADMIN, {
          memberId: member.id,
          amountCents: 100_000,
          provider: "MOCK_MPESA",
          providerRef: `SIM${y}${m}${member.id.slice(-2)}P`,
          effectiveDate: payDate,
        });
        continue;
      }
      if (member.id === "m-09" && m === 11) {
        // Partial in Nov
        state = recordContributionPayment(state, DEMO_ADMIN, {
          memberId: member.id,
          amountCents: 120_000,
          provider: "MANUAL_CASH",
          providerRef: `CSH${y}${m}${member.id.slice(-2)}`,
          effectiveDate: payDate,
        });
        continue;
      }
      if (member.id === "m-10" && m === 12) continue; // Overdue Dec

      // Brian paid an advance extra KES 2,000 in Dec!
      const amount = member.id === "m-02" && m === 12 ? 400_000 : 200_000;
      state = recordContributionPayment(state, DEMO_ADMIN, {
        memberId: member.id,
        amountCents: amount,
        provider: i % 3 === 0 ? "MANUAL_CASH" : "MOCK_MPESA",
        providerRef: `SIM${y}${m.toString().padStart(2, "0")}${member.id.slice(-2)}`,
        effectiveDate: payDate,
      });
    }
  }

  // Run overdue fines job as of Dec 10, 2026 so unpaid Nov/Dec dues accrue realistic fines
  state = runOverdueFinesJob(state, DEMO_ADMIN).state;

  // Waive one fine (e.g. John's Dec fine) with a documented reason to demo auditability
  const johnFine = state.fines.find((f) => f.memberId === "m-10");
  if (johnFine) {
    state = waiveFine(state, DEMO_ADMIN, johnFine.id, "Medical emergency approved by committee");
  }

  // Loan 1: Brian Kamau — KES 30,000 REDUCING, 5%/mo, 3 months (disbursed Oct 15, 2026)
  state = {
    ...state,
    settings: { ...state.settings, loanInterestMethod: "REDUCING", asOfDate: "2026-10-15" },
  };
  state = applyForLoan(state, DEMO_ADMIN, {
    memberId: "m-02",
    principalCents: 3_000_000,
    termMonths: 3,
    purpose: "Expanding grocery stall inventory",
  });
  const loan1Id = state.loans[0].id;
  state = reviewLoan(state, DEMO_ADMIN, loan1Id, "APPROVE");
  state = disburseLoan(state, DEMO_ADMIN, loan1Id, "2026-10-15");

  // Brian paid instalment #1 (KES 11,500) on time
  state = recordLoanRepayment(state, DEMO_ADMIN, {
    loanId: loan1Id,
    amountCents: 1_150_000,
    provider: "MOCK_MPESA",
    providerRef: "SIMLN001INST1",
    effectiveDate: "2026-11-15",
  });

  // Loan 2: Amina Hassan — KES 30,000 FLAT, 5%/mo, 3 months (disbursed Nov 1, 2026)
  state = {
    ...state,
    settings: { ...state.settings, loanInterestMethod: "FLAT", asOfDate: "2026-11-01" },
  };
  state = applyForLoan(state, DEMO_ADMIN, {
    memberId: "m-03",
    principalCents: 3_000_000,
    termMonths: 3,
    purpose: "School fees & uniform supplies",
  });
  const loan2Id = state.loans[1].id;
  state = reviewLoan(state, DEMO_ADMIN, loan2Id, "APPROVE");
  state = disburseLoan(state, DEMO_ADMIN, loan2Id, "2026-11-01");

  // One pending loan application for Admin approval demo!
  state = {
    ...state,
    settings: { ...state.settings, loanInterestMethod: "REDUCING", asOfDate: "2026-12-08" },
  };
  state = applyForLoan(state, DEMO_ADMIN, {
    memberId: "m-05",
    principalCents: 1_500_000,
    termMonths: 3,
    purpose: "Sewing machine upgrade",
  });

  // Restore demo date to Dec 10, 2026
  state = {
    ...state,
    settings: { ...state.settings, asOfDate: "2026-12-10" },
  };

  // Run overdue job again so Amina's Dec 1 instalment penalty shows up cleanly
  state = runOverdueFinesJob(state, DEMO_ADMIN).state;

  return state;
}
