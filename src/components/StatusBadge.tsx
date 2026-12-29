import React from "react";

const STYLES: Record<string, { badge: string; dot: string }> = {
  PAID: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  PAID_OFF: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  ACTIVE: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  CONFIRMED: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
  },
  APPROVED: {
    badge: "bg-sky-50 text-sky-800 ring-sky-600/20",
    dot: "bg-sky-500",
  },
  DISBURSED: {
    badge: "bg-brand-50 text-brand-800 ring-brand-600/20",
    dot: "bg-brand-600",
  },
  PARTIAL: {
    badge: "bg-amber-50 text-amber-800 ring-amber-600/25",
    dot: "bg-amber-500",
  },
  PENDING: {
    badge: "bg-slate-100 text-slate-700 ring-slate-500/20",
    dot: "bg-slate-400",
  },
  OVERDUE: {
    badge: "bg-red-50 text-red-700 ring-red-600/20",
    dot: "bg-red-500",
  },
  UNPAID: {
    badge: "bg-red-50 text-red-700 ring-red-600/20",
    dot: "bg-red-500",
  },
  REJECTED: {
    badge: "bg-red-50 text-red-700 ring-red-600/20",
    dot: "bg-red-500",
  },
  REVERSED: {
    badge: "bg-slate-100 text-slate-500 ring-slate-400/25 line-through",
    dot: "bg-slate-400",
  },
  WAIVED: {
    badge: "bg-purple-50 text-purple-700 ring-purple-600/20",
    dot: "bg-purple-500",
  },
  INACTIVE: {
    badge: "bg-slate-100 text-slate-500 ring-slate-400/20",
    dot: "bg-slate-400",
  },
};

export function StatusBadge({ status }: { status: string }) {
  const style = STYLES[status] ?? {
    badge: "bg-slate-100 text-slate-700 ring-slate-500/20",
    dot: "bg-slate-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset whitespace-nowrap ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${style.dot}`} />
      {status.replace("_", " ")}
    </span>
  );
}
