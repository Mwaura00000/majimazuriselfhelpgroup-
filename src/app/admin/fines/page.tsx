"use client";

import React, { useState } from "react";
import { Play, Plus, Ban, Wallet, X } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { getFinePaidMap, getFineStatus } from "@/lib/store/engine";
import { formatKES, parseKESToCents } from "@/lib/domain/money";
import { formatReadableDate } from "@/lib/domain/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";
import type { Fine } from "@/lib/types";

export default function AdminFinesPage() {
  const { state, runOverdueFines, issueManualFine, waiveFine, payFine } = useChama();
  const paidMap = getFinePaidMap(state);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualMemberId, setManualMemberId] = useState(state.members[1]?.id ?? state.members[0].id);
  const [manualAmount, setManualAmount] = useState("500");
  const [manualReason, setManualReason] = useState("");
  const [payingFine, setPayingFine] = useState<Fine | null>(null);

  const sorted = [...state.fines].sort((a, b) => b.assessedDate.localeCompare(a.assessedDate));

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    issueManualFine({
      memberId: manualMemberId,
      amountCents: parseKESToCents(manualAmount),
      reason: manualReason,
    });
    setManualReason("");
    setManualOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fines &amp; Penalties</h1>
          <p className="text-sm text-slate-500">
            Late contribution fine: {formatKES(state.settings.lateContributionFineCents)} •
            Idempotent — never double-charged.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={runOverdueFines}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
          >
            <Play className="h-3.5 w-3.5" /> Run Overdue Check
          </button>
          <button
            onClick={() => setManualOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800"
          >
            <Plus className="h-3.5 w-3.5" /> Manual Fine
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <tr>
                <th className="px-4 py-3 text-left">Member</th>
                <th className="px-4 py-3 text-left">Type / Reason</th>
                <th className="px-4 py-3 text-left">Assessed</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No fines assessed yet.
                  </td>
                </tr>
              ) : (
                sorted.map((f) => {
                  const m = state.members.find((x) => x.id === f.memberId);
                  const paid = paidMap.get(f.id) ?? 0;
                  const status = getFineStatus(f, paid);
                  const remaining = Math.max(0, f.amountCents - paid);
                  return (
                    <tr key={f.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                        {m?.fullName}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-xs font-semibold text-slate-800">{f.reason}</div>
                        <div className="text-[11px] text-slate-500">
                          {f.type.replace("_", " ")}
                          {f.waivedReason ? ` • Waived: ${f.waivedReason}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatReadableDate(f.assessedDate)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatKES(f.amountCents)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          {(status === "UNPAID" || status === "PARTIAL") && (
                            <>
                              <button
                                onClick={() => setPayingFine(f)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                              >
                                <Wallet className="h-3 w-3" /> Pay ({formatKES(remaining)})
                              </button>
                              <button
                                onClick={() => {
                                  const reason = window.prompt(
                                    `Required reason to waive fine for ${m?.fullName}:`
                                  );
                                  if (reason && reason.trim()) {
                                    waiveFine(f.id, reason);
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-100"
                              >
                                <Ban className="h-3 w-3" /> Waive
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Manual Fine Modal */}
      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-bold text-slate-900">Issue Manual Fine</h3>
              <button
                onClick={() => setManualOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleManualSubmit} className="p-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Member</label>
                <select
                  value={manualMemberId}
                  onChange={(e) => setManualMemberId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  {state.members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName} ({m.memberNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Amount (KES)
                </label>
                <input
                  required
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason</label>
                <input
                  required
                  placeholder="e.g. Missed monthly meeting"
                  value={manualReason}
                  onChange={(e) => setManualReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
              >
                Assess Manual Fine
              </button>
            </form>
          </div>
        </div>
      )}

      {payingFine && (
        <PayModal
          open={true}
          title="Settle Fine"
          subtitle={payingFine.reason}
          defaultAmountCents={Math.max(0, payingFine.amountCents - (paidMap.get(payingFine.id) ?? 0))}
          phone={state.members.find((m) => m.id === payingFine.memberId)?.phone ?? "0712000000"}
          onClose={() => setPayingFine(null)}
          onSubmit={async (amountCents, provider, phone) => {
            return payFine({ fineId: payingFine.id, amountCents, provider, phone });
          }}
        />
      )}
    </div>
  );
}
