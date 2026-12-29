"use client";

import React, { useState } from "react";
import { Plus, RotateCcw, Wallet } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import {
  getContributionPaidMap,
  getContributionStatus,
} from "@/lib/store/engine";
import { formatKES } from "@/lib/domain/money";
import { formatReadableDate, monthLabel, parseDateParts } from "@/lib/domain/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";
import type { ContributionDue, DueStatus } from "@/lib/types";

export default function AdminContributionsPage() {
  const { state, generateDues, payContribution, reversePayment } = useChama();
  const [statusFilter, setStatusFilter] = useState<"ALL" | DueStatus>("ALL");
  const [payingDue, setPayingDue] = useState<ContributionDue | null>(null);

  const paidMap = getContributionPaidMap(state);
  const { year: curYear, month: curMonth } = parseDateParts(state.settings.asOfDate);

  const enriched = state.contributionDues
    .map((d) => {
      const paidCents = paidMap.get(d.id) ?? 0;
      const status = getContributionStatus(d, paidCents, state.settings);
      const member = state.members.find((m) => m.id === d.memberId);
      return { ...d, paidCents, status, member };
    })
    .filter((d) => (statusFilter === "ALL" ? true : d.status === statusFilter))
    .sort((a, b) =>
      b.dueDate === a.dueDate
        ? (a.member?.fullName ?? "").localeCompare(b.member?.fullName ?? "")
        : b.dueDate.localeCompare(a.dueDate)
    );

  const recentPayments = state.payments
    .filter((p) => p.purpose === "CONTRIBUTION" && !p.reversesPaymentId)
    .slice(-8)
    .reverse();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contributions</h1>
          <p className="text-sm text-slate-500">
            Monthly target: {formatKES(state.settings.monthlyContributionCents)} • Due day{" "}
            {state.settings.contributionDueDay} • Grace: {state.settings.contributionGraceDays} day(s)
          </p>
        </div>
        <button
          onClick={() => generateDues(curYear, curMonth)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Plus className="h-4 w-4" /> Generate {monthLabel(curYear, curMonth)} Dues
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {(["ALL", "OVERDUE", "PARTIAL", "PENDING", "PAID"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition ${
              statusFilter === s
                ? "bg-brand-700 text-white border-brand-700"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Dues Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Period</th>
                <th className="px-4 py-3 text-left">Member</th>
                <th className="px-4 py-3 text-left">Due Date</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {enriched.slice(0, 30).map((d) => {
                const remaining = Math.max(0, d.amountDueCents - d.paidCents);
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {monthLabel(d.periodYear, d.periodMonth)}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                      {d.member?.fullName}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {formatReadableDate(d.dueDate)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-slate-700 whitespace-nowrap">
                      {formatKES(d.amountDueCents)}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums font-semibold text-emerald-700 whitespace-nowrap">
                      {formatKES(d.paidCents)}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusBadge status={d.status} />
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      {remaining > 0 ? (
                        <button
                          onClick={() => setPayingDue(d)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <Wallet className="h-3 w-3" /> Record
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Settled</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Payments with Append-Only Reversal */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900">Recent Payments (Reversible)</h2>
          <p className="text-xs text-slate-500">
            Payments are never deleted — reversing posts a counter-entry to the ledger.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {recentPayments.map((p) => {
            const m = state.members.find((x) => x.id === p.memberId);
            return (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {m?.fullName}{" "}
                    <span className="font-mono text-xs text-slate-500 font-normal">
                      {p.providerRef}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {formatReadableDate(p.effectiveDate)} • {p.provider.replace("_", " ")}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums text-slate-900">
                    {formatKES(p.amountCents)}
                  </span>
                  <StatusBadge status={p.status} />
                  {p.status !== "REVERSED" && (
                    <button
                      onClick={() => {
                        const reason = window.prompt(
                          `Reason for reversing ${p.providerRef}?`,
                          "Duplicate entry"
                        );
                        if (reason) reversePayment(p.id, reason);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200"
                    >
                      <RotateCcw className="h-3 w-3" /> Reverse
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {payingDue && (
        <PayModal
          open={true}
          title={`Record Contribution — ${
            state.members.find((m) => m.id === payingDue.memberId)?.fullName ?? ""
          }`}
          subtitle={`${monthLabel(payingDue.periodYear, payingDue.periodMonth)} • Supports partial & advance payments`}
          defaultAmountCents={Math.max(
            0,
            payingDue.amountDueCents - (paidMap.get(payingDue.id) ?? 0)
          )}
          phone={state.members.find((m) => m.id === payingDue.memberId)?.phone ?? "0712000000"}
          onClose={() => setPayingDue(null)}
          onSubmit={async (amountCents, provider, phone) => {
            return payContribution({
              memberId: payingDue.memberId,
              amountCents,
              provider,
              phone,
            });
          }}
        />
      )}
    </div>
  );
}
