"use client";

import React, { useState } from "react";
import { FileDown } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { buildMemberStatement } from "@/lib/domain/ledger";
import { formatKES } from "@/lib/domain/money";
import { formatReadableDate } from "@/lib/domain/dates";
import { downloadStatementPdf } from "@/lib/pdf";

export default function MemberStatementPage() {
  const { state, user } = useChama();
  const memberId = user?.memberId ?? "m-02";
  const member = state.members.find((m) => m.id === memberId)!;

  const [fromDate, setFromDate] = useState("2026-07-01");
  const [toDate, setToDate] = useState(state.settings.asOfDate);

  const statement = buildMemberStatement({
    transactions: state.ledgerTransactions,
    memberId,
    fromDate,
    toDate,
  });

  const handleDownload = () => {
    downloadStatementPdf({
      chamaName: state.settings.chamaName,
      member,
      statement,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Member Statement</h1>
          <p className="text-sm text-slate-500">
            {member?.fullName} ({member?.memberNumber}) • Calculated from append-only ledger
          </p>
        </div>
        <button
          onClick={handleDownload}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <FileDown className="h-4 w-4" /> Download PDF
        </button>
      </div>

      {/* Date Range */}
      <div className="rounded-2xl bg-white border border-slate-200/80 p-4 flex flex-col sm:flex-row sm:items-end gap-3 sm:gap-4">
        <div className="w-full sm:w-auto">
          <label className="block text-xs font-semibold text-slate-600 mb-1">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="w-full sm:w-auto rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="w-full sm:w-auto">
          <label className="block text-xs font-semibold text-slate-600 mb-1">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="w-full sm:w-auto rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Separate Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] text-slate-500">Opening Balance</div>
          <div className="text-base font-bold tabular-nums text-slate-900 mt-0.5">
            {formatKES(statement.openingBalanceCents)}
          </div>
        </div>
        <div className="rounded-xl bg-emerald-50 p-3.5 border border-emerald-200">
          <div className="text-[11px] text-emerald-700">Total Savings</div>
          <div className="text-base font-bold tabular-nums text-emerald-900 mt-0.5">
            {formatKES(statement.totals.savingsCents)}
          </div>
        </div>
        <div className="rounded-xl bg-blue-50 p-3.5 border border-blue-200">
          <div className="text-[11px] text-blue-700">Loan Balance</div>
          <div className="text-base font-bold tabular-nums text-blue-900 mt-0.5">
            {formatKES(statement.totals.loanBalanceCents)}
          </div>
        </div>
        <div className="rounded-xl bg-red-50 p-3.5 border border-red-200">
          <div className="text-[11px] text-red-700">Unpaid Fines</div>
          <div className="text-base font-bold tabular-nums text-red-900 mt-0.5">
            {formatKES(statement.totals.unpaidFinesCents)}
          </div>
        </div>
        <div className="rounded-xl bg-brand-900 p-3.5 text-white">
          <div className="text-[11px] text-emerald-300">Closing Balance</div>
          <div className="text-base font-bold tabular-nums mt-0.5">
            {formatKES(statement.closingBalanceCents)}
          </div>
        </div>
      </div>

      {/* Transaction Table */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left">Ref</th>
                <th className="px-4 py-3 text-left">Description</th>
                <th className="px-4 py-3 text-right">Debit</th>
                <th className="px-4 py-3 text-right">Credit</th>
                <th className="px-4 py-3 text-right">Running Bal.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {statement.lines.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No transactions found in this date range.
                  </td>
                </tr>
              ) : (
                statement.lines.map((line) => (
                  <tr key={line.transactionId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                      {formatReadableDate(line.date)}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {line.reference}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-800">{line.description}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-xs text-red-600 whitespace-nowrap">
                      {line.debitCents > 0 ? formatKES(line.debitCents) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-xs text-emerald-700 font-semibold whitespace-nowrap">
                      {line.creditCents > 0 ? formatKES(line.creditCents) : "—"}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-xs font-bold text-slate-900 whitespace-nowrap">
                      {formatKES(line.runningBalanceCents)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
