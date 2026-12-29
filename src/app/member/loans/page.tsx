"use client";

import React, { useState } from "react";
import { Plus, Smartphone, X } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { computeMemberBalances } from "@/lib/domain/ledger";
import { getInstalmentPaidMap } from "@/lib/store/engine";
import { formatBpsAsPercent, formatKES, parseKESToCents } from "@/lib/domain/money";
import { formatReadableDate } from "@/lib/domain/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";
import type { Loan } from "@/lib/types";

export default function MemberLoansPage() {
  const { state, user, applyForLoan, payLoan } = useChama();
  const memberId = user?.memberId ?? "m-02";
  const member = state.members.find((m) => m.id === memberId);
  const bal = computeMemberBalances(state.ledgerTransactions, memberId);
  const maxEligible = Math.floor(
    (bal.savingsCents * state.settings.maxLoanMultipleBps) / 10000
  );
  const instPaid = getInstalmentPaidMap(state);

  const myLoans = state.loans.filter((l) => l.memberId === memberId);

  const [applyOpen, setApplyOpen] = useState(false);
  const [amountStr, setAmountStr] = useState("10000");
  const [termMonths, setTermMonths] = useState("3");
  const [purpose, setPurpose] = useState("");
  const [payingLoan, setPayingLoan] = useState<Loan | null>(null);

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    applyForLoan({
      memberId,
      principalCents: parseKESToCents(amountStr),
      termMonths: Number.parseInt(termMonths, 10) || 3,
      purpose,
    });
    setPurpose("");
    setApplyOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Loans</h1>
          <p className="text-sm text-slate-500">
            Max eligible loan: <strong>{formatKES(maxEligible)}</strong> • Rate:{" "}
            {formatBpsAsPercent(state.settings.loanInterestRateBpsMonth)}/mo (
            {state.settings.loanInterestMethod})
          </p>
        </div>
        <button
          onClick={() => setApplyOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Plus className="h-4 w-4" /> Apply for Loan
        </button>
      </div>

      {myLoans.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
          You have no loans yet. You can apply for up to {formatKES(maxEligible)}.
        </div>
      ) : (
        <div className="space-y-4">
          {myLoans.map((loan) => (
            <div
              key={loan.id}
              className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden"
            >
              <div className="p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold bg-slate-100 px-2 py-0.5 rounded">
                      {loan.loanNumber}
                    </span>
                    <StatusBadge status={loan.status} />
                    <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full">
                      {loan.interestMethod}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {loan.purpose} • Principal {formatKES(loan.principalCents)} • Total payable{" "}
                    {formatKES(loan.totalPayableCents)}
                  </p>
                </div>
                {loan.status === "DISBURSED" && (
                  <button
                    onClick={() => setPayingLoan(loan)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <Smartphone className="h-3.5 w-3.5" /> Repay via M-Pesa
                  </button>
                )}
              </div>

              {loan.instalments.length > 0 && (
                <div className="border-t border-slate-100 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-4 py-2 text-left">#</th>
                        <th className="px-4 py-2 text-left">Due Date</th>
                        <th className="px-4 py-2 text-right">Principal</th>
                        <th className="px-4 py-2 text-right">Interest</th>
                        <th className="px-4 py-2 text-right">Total</th>
                        <th className="px-4 py-2 text-right">Paid</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {loan.instalments.map((inst) => {
                        const paid = instPaid.get(inst.id) ?? {
                          penalty: 0,
                          interest: 0,
                          principal: 0,
                        };
                        return (
                          <tr key={inst.id}>
                            <td className="px-4 py-2 font-semibold">#{inst.instalmentNumber}</td>
                            <td className="px-4 py-2">{formatReadableDate(inst.dueDate)}</td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {formatKES(inst.principalDueCents)}
                            </td>
                            <td className="px-4 py-2 text-right tabular-nums">
                              {formatKES(inst.interestDueCents)}
                            </td>
                            <td className="px-4 py-2 text-right font-semibold tabular-nums">
                              {formatKES(inst.totalDueCents)}
                            </td>
                            <td className="px-4 py-2 text-right font-semibold text-emerald-700 tabular-nums">
                              {formatKES(paid.interest + paid.principal)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {applyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">Apply for a Loan</h3>
              <button
                onClick={() => setApplyOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleApply} className="p-5 space-y-3.5">
              <p className="text-xs text-slate-500">
                Maximum eligible based on your savings: <strong>{formatKES(maxEligible)}</strong>
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (KES)
                </label>
                <input
                  required
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Repayment Term (Months)
                </label>
                <select
                  value={termMonths}
                  onChange={(e) => setTermMonths(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="3">3 months</option>
                  <option value="6">6 months</option>
                  <option value="9">9 months</option>
                  <option value="12">12 months</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Purpose</label>
                <input
                  required
                  placeholder="e.g. Business stock expansion"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
              >
                Submit Application
              </button>
            </form>
          </div>
        </div>
      )}

      {payingLoan && (
        <PayModal
          open={true}
          title={`Repay ${payingLoan.loanNumber}`}
          subtitle="Allocates penalty → interest → principal (oldest instalment first)"
          defaultAmountCents={payingLoan.instalments[0]?.totalDueCents ?? 1_150_000}
          phone={member?.phone ?? "0712000000"}
          allowManual={false}
          onClose={() => setPayingLoan(null)}
          onSubmit={async (amountCents, provider, phone) => {
            return payLoan({ loanId: payingLoan.id, amountCents, provider, phone });
          }}
        />
      )}
    </div>
  );
}
