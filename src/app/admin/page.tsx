"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Wallet,
  Banknote,
  Landmark,
  TrendingUp,
  AlertTriangle,
  Users,
  CalendarDays,
  ArrowUpRight,
  Play,
  BookOpenCheck,
} from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { computeChamaBalances } from "@/lib/domain/ledger";
import { formatKES } from "@/lib/domain/money";
import { formatReadableDate, monthLabel } from "@/lib/domain/dates";
import {
  getContributionPaidMap,
  getContributionStatus,
  getInstalmentPaidMap,
} from "@/lib/store/engine";
import { StatusBadge } from "@/components/StatusBadge";
import { MemberAvatar } from "@/components/MemberAvatar";

export default function AdminDashboardPage() {
  const { state, runOverdueFines } = useChama();
  const balances = computeChamaBalances(state.ledgerTransactions);
  const contribPaid = getContributionPaidMap(state);
  const instPaid = getInstalmentPaidMap(state);

  // Overdue members
  const overdueMemberIds = new Set<string>();
  const overdueDues = state.contributionDues.filter((d) => {
    const status = getContributionStatus(d, contribPaid.get(d.id) ?? 0, state.settings);
    if (status === "OVERDUE") {
      overdueMemberIds.add(d.memberId);
      return true;
    }
    return false;
  });

  // Collection rate across all generated dues
  const totalDueCents = state.contributionDues.reduce((s, d) => s + d.amountDueCents, 0);
  const totalCollectedForDuesCents = state.contributionDues.reduce(
    (s, d) => s + Math.min(d.amountDueCents, contribPaid.get(d.id) ?? 0),
    0
  );
  const collectionRatePct =
    totalDueCents > 0 ? Math.round((totalCollectedForDuesCents / totalDueCents) * 100) : 100;

  // Monthly cashflow chart (computed straight from ledger transactions)
  const monthlySeries = useMemo(() => {
    const buckets = new Map<
      string,
      { label: string; inflowsCents: number; loansOutCents: number }
    >();

    for (const due of state.contributionDues) {
      const key = `${due.periodYear}-${due.periodMonth.toString().padStart(2, "0")}`;
      if (!buckets.has(key)) {
        buckets.set(key, {
          label: monthLabel(due.periodYear, due.periodMonth).split(" ")[0],
          inflowsCents: 0,
          loansOutCents: 0,
        });
      }
    }

    for (const tx of state.ledgerTransactions) {
      const key = tx.effectiveDate.slice(0, 7);
      if (!buckets.has(key)) {
        const [y, m] = key.split("-").map((n) => Number.parseInt(n, 10));
        buckets.set(key, {
          label: monthLabel(y, m).split(" ")[0],
          inflowsCents: 0,
          loansOutCents: 0,
        });
      }
      const bucket = buckets.get(key)!;
      if (tx.type === "CONTRIBUTION_PAYMENT" || tx.type === "LOAN_REPAYMENT" || tx.type === "FINE_PAYMENT") {
        bucket.inflowsCents += tx.entries
          .filter((e) => e.account === "CASH")
          .reduce((s, e) => s + e.debitCents, 0);
      } else if (tx.type === "LOAN_DISBURSEMENT") {
        bucket.loansOutCents += tx.entries
          .filter((e) => e.account === "CASH")
          .reduce((s, e) => s + e.creditCents, 0);
      } else if (tx.type === "REVERSAL") {
        const cashDebit = tx.entries
          .filter((e) => e.account === "CASH")
          .reduce((s, e) => s + e.debitCents, 0);
        const cashCredit = tx.entries
          .filter((e) => e.account === "CASH")
          .reduce((s, e) => s + e.creditCents, 0);
        bucket.inflowsCents += cashDebit - cashCredit;
      }
    }

    return [...buckets.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, val]) => val);
  }, [state.contributionDues, state.ledgerTransactions]);

  const maxBarCents = Math.max(
    100_000,
    ...monthlySeries.map((m) => Math.max(m.inflowsCents, m.loansOutCents))
  );

  // Upcoming loan instalments
  const upcomingItems: Array<{
    key: string;
    date: string;
    label: string;
    memberName: string;
    amountCents: number;
  }> = [];

  for (const loan of state.loans) {
    if (loan.status !== "DISBURSED") continue;
    const member = state.members.find((m) => m.id === loan.memberId);
    for (const inst of loan.instalments) {
      const paid = instPaid.get(inst.id) ?? { penalty: 0, interest: 0, principal: 0 };
      const remaining = inst.totalDueCents - paid.principal - paid.interest;
      if (remaining > 0) {
        upcomingItems.push({
          key: inst.id,
          date: inst.dueDate,
          label: `${loan.loanNumber} · Instalment #${inst.instalmentNumber}`,
          memberName: member?.fullName ?? "Member",
          amountCents: remaining,
        });
      }
    }
  }
  upcomingItems.sort((a, b) => a.date.localeCompare(b.date));

  const pendingLoansCount = state.loans.filter((l) => l.status === "PENDING").length;

  const recentTxs = [...state.ledgerTransactions]
    .sort((a, b) => b.sequence - a.sequence)
    .slice(0, 7);

  // Treasury mix bar
  const totalAssetsCents = Math.max(
    1,
    Math.max(0, balances.cashAvailableCents) +
      Math.max(0, balances.loansOutstandingCents) +
      Math.max(0, balances.finesUnpaidCents)
  );
  const cashPct = Math.round((Math.max(0, balances.cashAvailableCents) / totalAssetsCents) * 100);
  const loansPct = Math.round((Math.max(0, balances.loansOutstandingCents) / totalAssetsCents) * 100);
  const finesPct = Math.max(0, 100 - cashPct - loansPct);

  const kpis = [
    {
      label: "Total Contributions",
      value: formatKES(balances.totalContributionsCents),
      icon: Wallet,
      iconBg: "bg-brand-50 text-brand-700",
      sub: `${state.members.filter((m) => m.status === "ACTIVE").length} active members`,
    },
    {
      label: "Cash Available",
      value: formatKES(balances.cashAvailableCents),
      icon: Banknote,
      iconBg: "bg-emerald-50 text-emerald-700",
      sub: "Liquid treasury balance",
    },
    {
      label: "Loans Outstanding",
      value: formatKES(balances.loansOutstandingCents),
      icon: Landmark,
      iconBg: "bg-sky-50 text-sky-700",
      sub: `${state.loans.filter((l) => l.status === "DISBURSED").length} active loan(s)`,
    },
    {
      label: "Interest Earned",
      value: formatKES(balances.interestEarnedCents),
      icon: TrendingUp,
      iconBg: "bg-gold-50 text-gold-700",
      sub: "Realized from repayments",
    },
    {
      label: "Unpaid Fines",
      value: formatKES(balances.finesUnpaidCents),
      icon: AlertTriangle,
      iconBg:
        balances.finesUnpaidCents > 0
          ? "bg-red-50 text-red-600"
          : "bg-slate-100 text-slate-500",
      sub: `${overdueMemberIds.size} overdue member(s)`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="section-label text-brand-700">Executive Summary</div>
          <h1 className="text-2xl sm:text-[1.7rem] font-semibold tracking-tight text-slate-900 mt-1">
            Treasury Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Balances computed live from{" "}
            <strong className="font-semibold text-slate-700">
              {state.ledgerTransactions.length}
            </strong>{" "}
            append-only ledger entries · As of {formatReadableDate(state.settings.asOfDate)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={runOverdueFines}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:border-brand-300 hover:text-brand-800 transition"
          >
            <Play className="h-3.5 w-3.5 text-gold-600" /> Run Overdue Check
          </button>
          <Link
            href="/admin/loans"
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-800 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-brand-900 transition"
          >
            Loan Queue
            {pendingLoansCount > 0 && (
              <span className="rounded-full bg-gold-400 px-1.5 py-0.5 text-[10px] font-bold text-brand-950 leading-none">
                {pendingLoansCount}
              </span>
            )}
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className="card-surface p-4 flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-500 leading-snug">
                  {kpi.label}
                </span>
                <div className={`p-1.5 rounded-lg shrink-0 ${kpi.iconBg}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div>
                <div className="text-[15px] sm:text-lg xl:text-[1.2rem] font-semibold tracking-tight text-slate-900 tabular-nums break-words">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Cashflow Chart + Treasury Mix */}
      <div className="grid lg:grid-cols-12 gap-5 min-w-0">
        <section className="lg:col-span-8 card-surface p-4 sm:p-6 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Monthly Treasury Cashflow</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cash inflows (contributions, repayments, fines) vs. loan disbursements
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand-700" />
                Inflows
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-gold-400" />
                Loans Disbursed
              </span>
            </div>
          </div>

          <div className="h-48 flex items-end justify-between gap-2 sm:gap-4 pt-4 border-b border-slate-200/80 pb-2">
            {monthlySeries.map((bucket) => {
              const inH = Math.max(
                bucket.inflowsCents > 0 ? 6 : 0,
                Math.round((bucket.inflowsCents / maxBarCents) * 100)
              );
              const outH = Math.max(
                bucket.loansOutCents > 0 ? 6 : 0,
                Math.round((bucket.loansOutCents / maxBarCents) * 100)
              );
              return (
                <div
                  key={bucket.label}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                >
                  <div className="w-full max-w-[56px] flex items-end justify-center gap-1.5 h-full">
                    <div
                      title={`Inflows: ${formatKES(bucket.inflowsCents)}`}
                      style={{ height: `${inH}%` }}
                      className="flex-1 rounded-t-md bg-brand-700 group-hover:bg-brand-600 transition-all"
                    />
                    <div
                      title={`Loans Disbursed: ${formatKES(bucket.loansOutCents)}`}
                      style={{ height: `${outH}%` }}
                      className="flex-1 rounded-t-md bg-gold-400 group-hover:bg-gold-500 transition-all"
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 sm:gap-4 pt-2">
            {monthlySeries.map((bucket) => (
              <div
                key={`${bucket.label}-lbl`}
                className="flex-1 text-center text-[11px] font-medium text-slate-500"
              >
                <div>{bucket.label}</div>
                <div className="text-[10px] text-slate-400 tabular-nums hidden sm:block">
                  {formatKES(bucket.inflowsCents).replace("KES ", "")}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Treasury Composition & Health */}
        <section className="lg:col-span-4 card-surface p-4 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Treasury Composition</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of Majimazuri Chama assets
            </p>

            {/* Stacked Composition Bar */}
            <div className="mt-5 h-3 w-full rounded-full overflow-hidden flex bg-slate-100">
              <div
                style={{ width: `${cashPct}%` }}
                className="bg-brand-700"
                title={`Cash ${cashPct}%`}
              />
              <div
                style={{ width: `${loansPct}%` }}
                className="bg-gold-400"
                title={`Loans ${loansPct}%`}
              />
              <div
                style={{ width: `${finesPct}%` }}
                className="bg-red-400"
                title={`Fines Receivable ${finesPct}%`}
              />
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-brand-700" />
                  Cash Available ({cashPct}%)
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatKES(balances.cashAvailableCents)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-gold-400" />
                  Loans Receivable ({loansPct}%)
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatKES(balances.loansOutstandingCents)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
                  Fines Receivable ({finesPct}%)
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatKES(balances.finesUnpaidCents)}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-brand-50/70 border border-brand-100 p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-brand-900">Contribution Collection Rate</span>
              <span className="font-bold text-brand-800 tabular-nums">{collectionRatePct}%</span>
            </div>
            <div className="mt-2 h-2 w-full rounded-full bg-white overflow-hidden">
              <div
                style={{ width: `${collectionRatePct}%` }}
                className="h-full rounded-full bg-brand-700"
              />
            </div>
            <div className="mt-1.5 text-[11px] text-brand-800/75 tabular-nums">
              {formatKES(totalCollectedForDuesCents)} collected of {formatKES(totalDueCents)} billed
            </div>
          </div>
        </section>
      </div>

      {/* Overdue Members + Upcoming Instalments */}
      <div className="grid lg:grid-cols-2 gap-5">
        <section className="card-surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-red-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Overdue Contributions ({overdueMemberIds.size} members)
              </h2>
            </div>
            <Link
              href="/admin/contributions"
              className="text-xs font-semibold text-brand-700 hover:text-brand-900 hover:underline"
            >
              Manage
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {overdueDues.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                All member contributions are up to date as of{" "}
                {formatReadableDate(state.settings.asOfDate)}.
              </div>
            ) : (
              overdueDues.slice(0, 6).map((due) => {
                const m = state.members.find((x) => x.id === due.memberId);
                const paid = contribPaid.get(due.id) ?? 0;
                const remaining = due.amountDueCents - paid;
                return (
                  <div
                    key={due.id}
                    className="flex items-center justify-between px-5 py-3.5 text-sm hover:bg-slate-50/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar name={m?.fullName ?? "Member"} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{m?.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {monthLabel(due.periodYear, due.periodMonth)} · Due{" "}
                          {formatReadableDate(due.dueDate)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <div className="font-semibold text-red-700 tabular-nums">
                        {formatKES(remaining)}
                      </div>
                      <StatusBadge status="OVERDUE" />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="card-surface overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-brand-700" />
              <h2 className="text-sm font-semibold text-slate-900">Upcoming Loan Instalments</h2>
            </div>
            <Link
              href="/admin/loans"
              className="text-xs font-semibold text-brand-700 hover:text-brand-900 hover:underline"
            >
              View loans
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {upcomingItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No outstanding loan instalments.
              </div>
            ) : (
              upcomingItems.slice(0, 5).map((item) => {
                const isLate = item.date < state.settings.asOfDate;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between px-5 py-3.5 text-sm hover:bg-slate-50/60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar name={item.memberName} size="sm" />
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">
                          {item.memberName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.label} · Due {formatReadableDate(item.date)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <div className="font-semibold text-slate-900 tabular-nums">
                        {formatKES(item.amountCents)}
                      </div>
                      <StatusBadge status={isLate ? "OVERDUE" : "PENDING"} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Recent Ledger Entries */}
      <section className="card-surface overflow-hidden min-w-0 w-full">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpenCheck className="h-4 w-4 text-brand-700" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Append-Only Ledger Activity
              </h2>
              <p className="text-xs text-slate-500">
                Immutable double-entry journal — corrections post as linked reversals
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-mono font-medium text-slate-600">
            {state.ledgerTransactions.length} entries
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50/80 text-[11px] font-semibold text-slate-500 uppercase tracking-[0.06em]">
              <tr>
                <th className="px-5 py-3 text-left">Seq</th>
                <th className="px-5 py-3 text-left">Date</th>
                <th className="px-5 py-3 text-left">Type</th>
                <th className="px-5 py-3 text-left">Description</th>
                <th className="px-5 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentTxs.map((tx) => {
                const total = tx.entries.reduce((s, e) => s + e.debitCents, 0);
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3 font-mono text-xs text-slate-400">#{tx.sequence}</td>
                    <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatReadableDate(tx.effectiveDate)}
                    </td>
                    <td className="px-5 py-3">
                      <span className="rounded-md bg-slate-100 border border-slate-200/70 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-700 whitespace-nowrap">
                        {tx.type.replaceAll("_", " ")}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{tx.description}</td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {formatKES(total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
