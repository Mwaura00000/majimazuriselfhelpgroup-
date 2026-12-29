"use client";

import React, { useState } from "react";
import { Check, X as XIcon, Send, Wallet, ChevronDown, ChevronUp } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { getInstalmentPaidMap } from "@/lib/store/engine";
import { formatBpsAsPercent, formatKES } from "@/lib/domain/money";
import { formatReadableDate } from "@/lib/domain/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";
import type { Loan } from "@/lib/types";

export default function AdminLoansPage() {
  const { state, reviewLoan, disburseLoan, payLoan } = useChama();
  const instPaid = getInstalmentPaidMap(state);

  const [expandedId, setExpandedId] = useState<string | null>(state.loans[0]?.id ?? null);
  const [payingLoan, setPayingLoan] = useState<Loan | null>(null);

  const sorted = [...state.loans].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Loans &amp; Schedules</h1>
        <p className="text-sm text-slate-500">
          Current default: {formatBpsAsPercent(state.settings.loanInterestRateBpsMonth)}/mo{" "}
          <strong>{state.settings.loanInterestMethod}</strong> • Repayments allocate oldest-first:{" "}
          <strong>penalty → interest → principal</strong>.
        </p>
      </div>

      <div className="space-y-4">
        {sorted.map((loan) => {
          const member = state.members.find((m) => m.id === loan.memberId);
          const expanded = expandedId === loan.id;
          const totalPrincipalPaid = loan.instalments.reduce(
            (s, i) => s + (instPaid.get(i.id)?.principal ?? 0),
            0
          );
          const totalInterestPaid = loan.instalments.reduce(
            (s, i) => s + (instPaid.get(i.id)?.interest ?? 0),
            0
          );
          const outstanding = Math.max(
            0,
            loan.totalPayableCents - totalPrincipalPaid - totalInterestPaid
          );

          return (
            <div
              key={loan.id}
              className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden"
            >
              <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                      {loan.loanNumber}
                    </span>
                    <span className="font-bold text-slate-900">{member?.fullName}</span>
                    <StatusBadge status={loan.status} />
                    <span className="rounded-full bg-indigo-50 text-indigo-700 px-2 py-0.5 text-[11px] font-semibold">
                      {loan.interestMethod} • {formatBpsAsPercent(loan.interestRateBpsMonth)}/mo
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {loan.purpose} • Applied {formatReadableDate(loan.appliedAt)} • {loan.termMonths}{" "}
                    months
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:gap-4 w-full lg:w-auto">
                  <div className="grid grid-cols-3 gap-2 sm:gap-4 text-xs w-full sm:w-auto">
                    <div>
                      <div className="text-slate-400">Principal</div>
                      <div className="font-bold text-slate-900 tabular-nums">
                        {formatKES(loan.principalCents)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Interest</div>
                      <div className="font-bold text-slate-900 tabular-nums">
                        {formatKES(loan.totalInterestCents)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Balance</div>
                      <div className="font-bold text-brand-700 tabular-nums">
                        {formatKES(loan.status === "DISBURSED" ? outstanding : loan.totalPayableCents)}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {loan.status === "PENDING" && (
                      <>
                        <button
                          onClick={() => reviewLoan(loan.id, "APPROVE")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => {
                            const reason = window.prompt("Rejection reason:", "Insufficient collateral");
                            if (reason) reviewLoan(loan.id, "REJECT", reason);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <XIcon className="h-3.5 w-3.5" /> Reject
                        </button>
                      </>
                    )}
                    {loan.status === "APPROVED" && (
                      <button
                        onClick={() => disburseLoan(loan.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                      >
                        <Send className="h-3.5 w-3.5" /> Disburse &amp; Generate Schedule
                      </button>
                    )}
                    {loan.status === "DISBURSED" && (
                      <button
                        onClick={() => setPayingLoan(loan)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        <Wallet className="h-3.5 w-3.5" /> Repay
                      </button>
                    )}
                    {loan.instalments.length > 0 && (
                      <button
                        onClick={() => setExpandedId(expanded ? null : loan.id)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
                      >
                        {expanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {expanded && loan.instalments.length > 0 && (
                <div className="border-t border-slate-100 bg-slate-50/50 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-100/70 font-semibold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-4 py-2 text-left">#</th>
                        <th className="px-4 py-2 text-left">Due Date</th>
                        <th className="px-4 py-2 text-right">Principal</th>
                        <th className="px-4 py-2 text-right">Interest</th>
                        <th className="px-4 py-2 text-right">Total</th>
                        <th className="px-4 py-2 text-right">Balance After</th>
                        <th className="px-4 py-2 text-right">Paid</th>
                        <th className="px-4 py-2 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loan.instalments.map((inst) => {
                        const paid = instPaid.get(inst.id) ?? {
                          penalty: 0,
                          interest: 0,
                          principal: 0,
                        };
                        const totalPaid = paid.interest + paid.principal;
                        const status =
                          totalPaid >= inst.totalDueCents
                            ? "PAID"
                            : totalPaid > 0
                            ? "PARTIAL"
                            : inst.dueDate < state.settings.asOfDate
                            ? "OVERDUE"
                            : "PENDING";
                        return (
                          <tr key={inst.id}>
                            <td className="px-4 py-2 font-semibold">#{inst.instalmentNumber}</td>
                            <td className="px-4 py-2 whitespace-nowrap">
                              {formatReadableDate(inst.dueDate)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {formatKES(inst.principalDueCents)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {formatKES(inst.interestDueCents)}
                            </td>
                            <td className="px-4 py-2 text-right font-semibold tabular-nums">
                              {formatKES(inst.totalDueCents)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums text-slate-600">
                              {formatKES(inst.closingBalanceCents)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums text-emerald-700 font-semibold">
                              {formatKES(totalPaid)}
                            </td>
                            <td className="px-4 py-2">
                              <StatusBadge status={status} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {payingLoan && (
        <PayModal
          open={true}
          title={`Loan Repayment — ${payingLoan.loanNumber}`}
          subtitle="Allocates oldest-first: Penalty → Interest → Principal (excess carried forward)"
          defaultAmountCents={payingLoan.instalments[0]?.totalDueCents ?? 1_150_000}
          phone={state.members.find((m) => m.id === payingLoan.memberId)?.phone ?? "0712000000"}
          onClose={() => setPayingLoan(null)}
          onSubmit={async (amountCents, provider, phone) => {
            return payLoan({ loanId: payingLoan.id, amountCents, provider, phone });
          }}
        />
      )}
    </div>
  );
}
