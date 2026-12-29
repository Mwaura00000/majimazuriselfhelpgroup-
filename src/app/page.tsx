"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  ArrowRight,
  Landmark,
  BookOpenCheck,
  CalendarClock,
  Smartphone,
  FileText,
} from "lucide-react";
import { useChama } from "@/components/ChamaProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { MemberAvatar } from "@/components/MemberAvatar";
import { formatKES } from "@/lib/domain/money";
import { computeChamaBalances } from "@/lib/domain/ledger";
import { formatReadableDate } from "@/lib/domain/dates";

export default function HomePage() {
  const { hydrated, state, loginAs } = useChama();
  const router = useRouter();

  const balances = computeChamaBalances(state.ledgerTransactions);

  const handleEnter = (memberId: string, role: "ADMIN" | "MEMBER") => {
    const member = state.members.find((m) => m.id === memberId) ?? state.members[0];
    loginAs({
      id: role === "ADMIN" ? "u-admin" : `u-${member.id}`,
      name: member.fullName,
      email: member.email,
      role,
      memberId: member.id,
    });
    router.push(role === "ADMIN" ? "/admin" : "/member");
  };

  const quickMembers = [
    { id: "m-02", note: "Reducing balance loan · Advance credit" },
    { id: "m-03", note: "Flat rate loan · Overdue instalment" },
    { id: "m-04", note: "Late contribution · Active fine" },
  ];

  const capabilities = [
    { icon: BookOpenCheck, label: "Double-entry append-only ledger" },
    { icon: Landmark, label: "Flat & reducing loan schedules" },
    { icon: Smartphone, label: "Simulated M-Pesa collections" },
    { icon: CalendarClock, label: "Live simulation date controls" },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-surface flex flex-col lg:grid lg:grid-cols-12">
      {/* Left Institutional Brand Column */}
      <div className="lg:col-span-6 xl:col-span-7 bg-brand-900 text-white relative overflow-hidden flex flex-col justify-between px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12">
        {/* Subtle water-wave architectural geometry */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 400"
          fill="none"
          className="pointer-events-none absolute -bottom-16 -right-24 w-[620px] opacity-[0.06]"
        >
          <path
            d="M0 180C110 110 220 250 340 180C460 110 580 250 800 160"
            stroke="#D4AB48"
            strokeWidth="2"
          />
          <path
            d="M0 240C120 170 240 310 360 240C480 170 600 310 800 220"
            stroke="#FFFFFF"
            strokeWidth="1.5"
          />
          <path
            d="M0 300C130 230 250 370 380 300C510 230 620 370 800 280"
            stroke="#D4AB48"
            strokeWidth="1.5"
          />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-4">
          <BrandLogo variant="dark" size="lg" subtitle="Savings & Credit Society" />
          <span className="hidden sm:inline-flex items-center rounded-full border border-gold-400/30 bg-gold-500/10 px-3 py-1 text-[11px] font-medium tracking-wide text-gold-200">
            Client Demo
          </span>
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-xl space-y-6">
          <div className="h-[2px] w-12 bg-gold-400 rounded-full" />
          <h1 className="text-3xl sm:text-4xl xl:text-[2.75rem] font-semibold tracking-tight leading-[1.15] text-white">
            Transparent treasury management for{" "}
            <span className="text-gold-200">Majimazuri Chama</span>.
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-brand-100/80 max-w-lg">
            A modern member and treasurer workspace engineered for KES integer-cent accuracy,
            automated overdue policies, loan amortization schedules, and audit-ready PDF
            statements.
          </p>

          {/* Live Treasury Strip */}
          <div className="grid grid-cols-3 border border-white/10 rounded-2xl bg-brand-950/35 divide-x divide-white/10 overflow-hidden max-w-lg w-full">
            <div className="p-3 sm:p-4 min-w-0">
              <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.06em] text-brand-200/75 font-medium truncate">
                Members
              </div>
              <div className="text-base sm:text-xl font-semibold tabular-nums mt-1 text-white">
                {hydrated ? state.members.length : 10}
              </div>
            </div>
            <div className="p-3 sm:p-4 min-w-0">
              <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.06em] text-brand-200/75 font-medium truncate">
                Savings Pool
              </div>
              <div className="text-[13px] sm:text-base font-semibold tabular-nums mt-1 sm:mt-1.5 text-white leading-tight break-words">
                {hydrated ? formatKES(balances.totalContributionsCents) : "—"}
              </div>
            </div>
            <div className="p-3 sm:p-4 min-w-0">
              <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.06em] text-brand-200/75 font-medium truncate">
                Active Loans
              </div>
              <div className="text-base sm:text-xl font-semibold tabular-nums mt-1 text-white">
                {hydrated
                  ? state.loans.filter((l) => l.status === "DISBURSED").length
                  : 2}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            {capabilities.map((cap) => {
              const Icon = cap.icon;
              return (
                <div
                  key={cap.label}
                  className="flex items-center gap-2.5 text-xs sm:text-[13px] text-brand-100/85"
                >
                  <Icon className="h-4 w-4 text-gold-400 shrink-0" />
                  <span>{cap.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-200/65 pt-4 border-t border-white/10">
          <span>Currency: KES · Timezone: Africa/Nairobi (EAT)</span>
          <span>
            Seeded as of {hydrated ? formatReadableDate(state.settings.asOfDate) : "10 Dec 2026"}
          </span>
        </div>
      </div>

      {/* Right Portal Access Column */}
      <div className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md space-y-6">
          <div>
            <div className="section-label text-brand-700">Portal Access</div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">
              Select a workspace to preview
            </h2>
            <p className="text-sm text-slate-500 mt-1.5">
              Choose Treasurer for full treasury controls, or enter as a member to inspect a
              scoped personal account.
            </p>
          </div>

          {/* Admin / Treasurer Card */}
          <button
            onClick={() => handleEnter("m-01", "ADMIN")}
            className="group w-full flex items-center justify-between rounded-2xl border border-brand-200 bg-white p-4 sm:p-5 text-left shadow-card hover:border-brand-600 hover:shadow-elevated transition-all"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-800 text-gold-200 shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[15px] font-semibold text-slate-900">
                    Treasurer Console
                  </span>
                  <span className="rounded-full bg-brand-50 border border-brand-200/70 px-2 py-0.5 text-[10px] font-semibold text-brand-800">
                    Admin
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5 truncate">
                  Grace Wanjiku · Approvals, ledger &amp; settings
                </div>
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-brand-700 shrink-0 group-hover:translate-x-1 transition-transform" />
          </button>

          {/* Divider */}
          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-surface px-3 text-[11px] font-medium uppercase tracking-[0.08em] text-slate-400">
                Member Perspectives
              </span>
            </div>
          </div>

          {/* Member Cards */}
          <div className="space-y-2.5">
            {quickMembers.map((qm) => {
              const m = state.members.find((x) => x.id === qm.id);
              if (!m) return null;
              return (
                <button
                  key={m.id}
                  onClick={() => handleEnter(m.id, "MEMBER")}
                  className="group w-full flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3.5 text-left hover:border-brand-300 hover:bg-brand-50/20 shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MemberAvatar name={m.fullName} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {m.fullName}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {m.memberNumber}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">{qm.note}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-brand-700 group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/70 bg-white/70 px-3.5 py-2.5 text-xs text-slate-500">
            <FileText className="h-4 w-4 text-brand-700 shrink-0" />
            <span>
              Interactive browser sandbox with 6 months of seeded history. Switch roles or reset
              data anytime from the sidebar.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
