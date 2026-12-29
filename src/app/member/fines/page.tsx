"use client";

import React, { useState } from "react";
import { Smartphone } from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { getFinePaidMap, getFineStatus } from "@/lib/store/engine";
import { formatKES } from "@/lib/domain/money";
import { formatReadableDate } from "@/lib/domain/dates";
import { StatusBadge } from "@/components/StatusBadge";
import { PayModal } from "@/components/PayModal";
import type { Fine } from "@/lib/types";

export default function MemberFinesPage() {
  const { state, user, payFine } = useChama();
  const memberId = user?.memberId ?? "m-02";
  const member = state.members.find((m) => m.id === memberId);
  const paidMap = getFinePaidMap(state);
  const myFines = state.fines
    .filter((f) => f.memberId === memberId)
    .sort((a, b) => b.assessedDate.localeCompare(a.assessedDate));

  const [payingFine, setPayingFine] = useState<Fine | null>(null);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Fines</h1>
        <p className="text-sm text-slate-500">Late contribution &amp; instalment penalties</p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden">
        {myFines.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Great job! You have no fines on record.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {myFines.map((f) => {
              const paid = paidMap.get(f.id) ?? 0;
              const status = getFineStatus(f, paid);
              const remaining = Math.max(0, f.amountCents - paid);
              return (
                <div
                  key={f.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div>
                    <div className="font-semibold text-sm text-slate-900">{f.reason}</div>
                    <div className="text-xs text-slate-500">
                      Assessed {formatReadableDate(f.assessedDate)}
                      {f.waivedReason ? ` • Waived: ${f.waivedReason}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatKES(f.amountCents)}
                    </span>
                    <StatusBadge status={status} />
                    {(status === "UNPAID" || status === "PARTIAL") && (
                      <button
                        onClick={() => setPayingFine(f)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Smartphone className="h-3.5 w-3.5" /> Pay {formatKES(remaining)}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {payingFine && (
        <PayModal
          open={true}
          title="Pay Fine via M-Pesa"
          subtitle={payingFine.reason}
          defaultAmountCents={Math.max(0, payingFine.amountCents - (paidMap.get(payingFine.id) ?? 0))}
          phone={member?.phone ?? "0712000000"}
          allowManual={false}
          onClose={() => setPayingFine(null)}
          onSubmit={async (amountCents, provider, phone) => {
            return payFine({ fineId: payingFine.id, amountCents, provider, phone });
          }}
        />
      )}
    </div>
  );
}
