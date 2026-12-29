"use client";

import React, { useState } from "react";
import { Smartphone } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { getContributionPaidMap, getContributionStatus } from "@/lib/store/engine";
import { formatKES } from "@/lib/domain/money";
import { formatReadableDate, monthLabel } from "@/lib/domain/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";

export default function MemberContributionsPage() {
  const { state, user, payContribution } = useChama();
  const memberId = user?.memberId ?? "m-02";
  const member = state.members.find((m) => m.id === memberId);
  const paidMap = getContributionPaidMap(state);
  const [payOpen, setPayOpen] = useState(false);

  const myDues = state.contributionDues
    .filter((d) => d.memberId === memberId)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Contributions</h1>
          <p className="text-sm text-slate-500">
            Strictly scoped to your account ({member?.memberNumber})
          </p>
        </div>
        <button
          onClick={() => setPayOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Smartphone className="h-4 w-4" /> Pay via M-Pesa
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Period</th>
                <th className="px-4 py-3 text-left">Due Date</th>
                <th className="px-4 py-3 text-right">Due</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {myDues.map((d) => {
                const paid = paidMap.get(d.id) ?? 0;
                const status = getContributionStatus(d, paid, state.settings);
                return (
                  <tr key={d.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {monthLabel(d.periodYear, d.periodMonth)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                      {formatReadableDate(d.dueDate)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatKES(d.amountDueCents)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700">
                      {formatKES(paid)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <PayModal
        open={payOpen}
        title="Contribute via M-Pesa"
        subtitle="Supports partial and advance contributions"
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
