"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Wallet, Landmark, AlertTriangle, FileText, ArrowUpRight, Smartphone } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { computeMemberBalances } from "@/lib/domain/ledger";
import { formatKES, formatMultipleBps } from "@/lib/domain/money";
import { formatReadableDate, monthLabel } from "@/lib/domain/dates";
import { getContributionPaidMap, getContributionStatus } from "@/lib/store/engine";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";

export default function MemberOverviewPage() {
  const { state, user, payContribution } = useChama();
  const memberId = user?.memberId ?? "m-02";
  const member = state.members.find((m) => m.id === memberId);
  const bal = computeMemberBalances(state.ledgerTransactions, memberId);
  const maxEligibleLoan = Math.floor(
    (bal.savingsCents * state.settings.maxLoanMultipleBps) / 10000
  );

  const [payOpen, setPayOpen] = useState(false);

  const paidMap = getContributionPaidMap(state);
  const myDues = state.contributionDues
    .filter((d) => d.memberId === memberId)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
    .slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Executive Member Card */}
      <div className="relative overflow-hidden rounded-2xl bg-brand-900 p-6 sm:p-7 text-white shadow-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <svg
          aria-hidden="true"
          viewBox="0 0 500 200"
          fill="none"
          className="pointer-events-none absolute -right-12 -bottom-12 w-80 opacity-10"
        >
          <path
            d="M0 100C80 50 160 150 250 100C340 50 420 150 500 90"
            stroke="#D4AB48"
            strokeWidth="2.5"
          />
          <path
            d="M0 135C80 85 160 185 250 135C340 85 420 185 500 125"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
        </svg>

        <div className="relative z-10 space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-gold-200">
            <span>{member?.memberNumber}</span>
            <span className="opacity-50">•</span>
            <span>{state.settings.chamaName}</span>
          </div>
          <h1 className="text-2xl sm:text-[1.7rem] font-semibold tracking-tight">
            Welcome back, {member?.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-brand-100/80">
            Loan borrowing limit:{" "}
            <strong className="font-semibold text-white tabular-nums">
              {formatKES(maxEligibleLoan)}
            </strong>{" "}
            ({formatMultipleBps(state.settings.maxLoanMultipleBps)} of savings)
          </p>
        </div>

        <button
          onClick={() => setPayOpen(true)}
          className="relative z-10 inline-flex items-center justify-center gap-2 rounded-xl bg-gold-400 px-5 py-3 text-sm font-semibold text-brand-950 hover:bg-gold-500 transition shadow-sm shrink-0"
        >
          <Smartphone className="h-4 w-4" /> Contribute via M-Pesa
        </button>
      </div>

      {/* Member KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="card-surface p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="section-label">My Savings</span>
            <div className="p-1.5 rounded-lg bg-brand-50 text-brand-700">
              <Wallet className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl font-semibold text-slate-900 tabular-nums">
            {formatKES(bal.savingsCents)}
          </div>
        </div>
        <div className="card-surface p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="section-label">Loan Balance</span>
            <div className="p-1.5 rounded-lg bg-sky-50 text-sky-700">
              <Landmark className="h-4 w-4" />
            </div>
          </div>
          <div className="text-xl font-semibold text-slate-900 tabular-nums">
            {formatKES(bal.loanBalanceCents)}
          </div>
        </div>
        <div className="card-surface p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="section-label">Unpaid Fines</span>
            <div
              className={`p-1.5 rounded-lg ${
                bal.unpaidFinesCents > 0
                  ? "bg-red-50 text-red-600"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              <AlertTriangle className="h-4 w-4" />
            </div>
          </div>
          <div
            className={`text-xl font-semibold tabular-nums ${
              bal.unpaidFinesCents > 0 ? "text-red-600" : "text-slate-900"
            }`}
          >
            {formatKES(bal.unpaidFinesCents)}
          </div>
        </div>
        <Link
          href="/member/statement"
          className="card-surface p-4 border-brand-200/80 hover:border-brand-400 hover:bg-brand-50/30 transition flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="section-label text-brand-800">Account Statement</span>
            <div className="p-1.5 rounded-lg bg-brand-50 text-brand-700">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <div className="inline-flex items-center gap-1 text-sm font-semibold text-brand-800 mt-2">
            Download PDF <ArrowUpRight className="h-4 w-4" />
          </div>
        </Link>
      </div>

      {/* Recent Contributions */}
      <section className="card-surface overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">Recent Monthly Contributions</h2>
          <Link
            href="/member/contributions"
            className="text-xs font-semibold text-brand-700 hover:underline"
          >
            View all
          </Link>
        </div>
        <div className="divide-y divide-slate-100">
          {myDues.map((d) => {
            const paid = paidMap.get(d.id) ?? 0;
            const status = getContributionStatus(d, paid, state.settings);
            return (
              <div
                key={d.id}
                className="flex items-center justify-between px-5 py-3.5 text-sm hover:bg-slate-50/60"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {monthLabel(d.periodYear, d.periodMonth)}
                  </div>
                  <div className="text-xs text-slate-500">
                    Due {formatReadableDate(d.dueDate)} · Paid {formatKES(paid)} of{" "}
                    {formatKES(d.amountDueCents)}
                  </div>
                </div>
                <StatusBadge status={status} />
              </div>
            );
          })}
        </div>
      </section>

      <PayModal
        open={payOpen}
        title="Make a Contribution"
        subtitle="Partial and advance payments are automatically allocated"
        defaultAmountCents={state.settings.monthlyContributionCents}
        phone={member?.phone ?? "0712000000"}
        allowManual={false}
        onClose={() => setPayOpen(false)}
        onSubmit={async (amountCents, provider, phone) => {
          return payContribution({ memberId, amountCents, provider, phone });
        }}
      />
    </div>
  );
}
