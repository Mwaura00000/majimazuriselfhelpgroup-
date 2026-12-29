"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { parseKESToCents } from "@/lib/domain/money";
import type { InterestMethod } from "@/lib/types";

export default function AdminSettingsPage() {
  const { state, updateSettings } = useChama();
  const s = state.settings;

  const [chamaName, setChamaName] = useState(s.chamaName);
  const [monthlyKES, setMonthlyKES] = useState((s.monthlyContributionCents / 100).toString());
  const [dueDay, setDueDay] = useState(s.contributionDueDay.toString());
  const [graceDays, setGraceDays] = useState(s.contributionGraceDays.toString());
  const [fineKES, setFineKES] = useState((s.lateContributionFineCents / 100).toString());
  const [ratePct, setRatePct] = useState((s.loanInterestRateBpsMonth / 100).toString());
  const [method, setMethod] = useState<InterestMethod>(s.loanInterestMethod);
  const [penaltyPct, setPenaltyPct] = useState((s.lateInstalmentPenaltyBps / 100).toString());
  const [maxMultiple, setMaxMultiple] = useState((s.maxLoanMultipleBps / 10000).toString());

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      chamaName: chamaName.trim() || "Majimazuri Chama",
      monthlyContributionCents: parseKESToCents(monthlyKES),
      contributionDueDay: Math.min(31, Math.max(1, Number.parseInt(dueDay, 10) || 5)),
      contributionGraceDays: Math.max(0, Number.parseInt(graceDays, 10) || 0),
      lateContributionFineCents: parseKESToCents(fineKES),
      loanInterestRateBpsMonth: Math.round(Number.parseFloat(ratePct) * 100),
      loanInterestMethod: method,
      lateInstalmentPenaltyBps: Math.round(Number.parseFloat(penaltyPct) * 100),
      maxLoanMultipleBps: Math.round(Number.parseFloat(maxMultiple) * 10000),
    });
  };

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Chama Settings</h1>
        <p className="text-sm text-slate-500">
          Changes apply to new dues and loan applications. Existing loans retain their approved rate
          and method snapshot.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white border border-slate-200/80 shadow-sm p-6 space-y-5"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Chama Name</label>
          <input
            value={chamaName}
            onChange={(e) => setChamaName(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Monthly Contribution (KES)
            </label>
            <input
              value={monthlyKES}
              onChange={(e) => setMonthlyKES(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Late Contribution Fine (KES)
            </label>
            <input
              value={fineKES}
              onChange={(e) => setFineKES(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Due Day of Month (1–31)
            </label>
            <input
              type="number"
              min={1}
              max={31}
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Grace Days</label>
            <input
              type="number"
              min={0}
              max={30}
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Loan Interest Rate (% per month)
            </label>
            <input
              type="number"
              step="0.1"
              min={0}
              value={ratePct}
              onChange={(e) => setRatePct(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Interest Method
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as InterestMethod)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            >
              <option value="REDUCING">REDUCING (Equal Principal)</option>
              <option value="FLAT">FLAT</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Late Instalment Penalty (% charged once)
            </label>
            <input
              type="number"
              step="0.5"
              min={0}
              value={penaltyPct}
              onChange={(e) => setPenaltyPct(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Max Loan Multiple (× total savings)
            </label>
            <input
              type="number"
              step="0.5"
              min={0.5}
              value={maxMultiple}
              onChange={(e) => setMaxMultiple(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
        >
          <Save className="h-4 w-4" /> Save Settings
        </button>
      </form>
    </div>
  );
}
