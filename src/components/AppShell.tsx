"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Wallet,
  AlertTriangle,
  Landmark,
  Settings,
  FileText,
  CalendarClock,
  RotateCcw,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { useChama } from "./ChamaProvider";
import { BrandLogo } from "./BrandLogo";
import { MemberAvatar } from "./MemberAvatar";
import { addDays, addMonthsClamped, formatReadableDate } from "@/lib/domain/dates";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/members", label: "Members", icon: Users },
  { href: "/admin/contributions", label: "Contributions", icon: Wallet },
  { href: "/admin/fines", label: "Fines & Penalties", icon: AlertTriangle },
  { href: "/admin/loans", label: "Loans", icon: Landmark },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

const MEMBER_NAV = [
  { href: "/member", label: "Overview", icon: LayoutDashboard },
  { href: "/member/contributions", label: "Savings", icon: Wallet },
  { href: "/member/loans", label: "Loans", icon: Landmark },
  { href: "/member/fines", label: "Fines", icon: AlertTriangle },
  { href: "/member/statement", label: "Statement", icon: FileText },
];

export function AppShell({
  role,
  children,
}: {
  role: "ADMIN" | "MEMBER";
  children: React.ReactNode;
}) {
  const { hydrated, state, user, loginAs, logout, resetDemo, setAsOfDate } = useChama();
  const pathname = usePathname();
  const router = useRouter();

  const nav = role === "ADMIN" ? ADMIN_NAV : MEMBER_NAV;

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div className="text-sm font-medium text-slate-500">Loading Majimazuri Chama...</div>
      </div>
    );
  }

  if (!user) {
    router.replace("/");
    return null;
  }

  if (role === "ADMIN" && user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface p-6">
        <div className="max-w-sm card-surface p-6 text-center space-y-3">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">Treasurer Access Required</h2>
          <p className="text-sm text-slate-500">
            Member accounts are strictly scoped to personal records.
          </p>
          <button
            onClick={() => router.push("/member")}
            className="w-full rounded-xl bg-brand-800 py-2.5 text-sm font-semibold text-white hover:bg-brand-900"
          >
            Return to Member Portal
          </button>
        </div>
      </div>
    );
  }

  const switchRole = (target: "ADMIN" | "MEMBER") => {
    if (target === "ADMIN") {
      const admin = state.members.find((m) => m.role === "ADMIN") ?? state.members[0];
      loginAs({
        id: "u-admin",
        name: admin.fullName,
        email: admin.email,
        role: "ADMIN",
        memberId: admin.id,
      });
      router.push("/admin");
    } else {
      const brian = state.members.find((m) => m.id === "m-02") ?? state.members[1];
      loginAs({
        id: `u-${brian.id}`,
        name: brian.fullName,
        email: brian.email,
        role: "MEMBER",
        memberId: brian.id,
      });
      router.push("/member");
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-surface flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-brand-900 text-white border-r border-brand-950/50">
        <div className="px-5 py-5 border-b border-white/10">
          <BrandLogo
            variant="dark"
            subtitle={role === "ADMIN" ? "Treasurer Console" : "Member Portal"}
          />
        </div>

        <div className="px-4 pt-5 pb-2">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-brand-200/60">
            Navigation
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {nav.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === `/${role.toLowerCase()}`
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all ${
                  active
                    ? "bg-white/12 text-white"
                    : "text-brand-100/75 hover:bg-white/8 hover:text-white"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-gold-400" />
                )}
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-gold-400" : "opacity-80"}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Profile & Demo Controls */}
        <div className="p-4 border-t border-white/10 space-y-3 bg-brand-950/25">
          <div className="flex items-center gap-3 rounded-xl bg-white/8 px-3 py-2.5 border border-white/10">
            <MemberAvatar name={user.name} size="sm" dark />
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-gold-200/85 font-medium">
                {user.role === "ADMIN" ? "Treasurer" : "Member"}
              </div>
            </div>
          </div>

          <button
            onClick={() => switchRole(role === "ADMIN" ? "MEMBER" : "ADMIN")}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-gold-400/30 bg-gold-500/10 px-3 py-2 text-xs font-semibold text-gold-100 hover:bg-gold-500/20 transition"
          >
            {role === "ADMIN" ? (
              <>
                <UserIcon className="h-3.5 w-3.5" /> View as Member
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" /> View as Treasurer
              </>
            )}
          </button>

          <div className="flex gap-2">
            <button
              onClick={resetDemo}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/5 px-2 py-2 text-xs text-brand-100/80 hover:bg-white/12 hover:text-white"
              title="Reset seeded demo data"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
            <button
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/5 px-2 py-2 text-xs text-brand-100/80 hover:bg-white/12 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Exit
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 w-full lg:pl-64 flex flex-col min-h-screen">
        {/* Refined Top Header */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
          <div className="px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
            {/* Mobile Brand */}
            <div className="lg:hidden">
              <BrandLogo variant="light" size="sm" subtitle={role === "ADMIN" ? "Treasurer" : "Member"} />
            </div>

            {/* Desktop subtle context */}
            <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-brand-900">{state.settings.chamaName}</span>
              <span className="text-slate-300">/</span>
              <span>{role === "ADMIN" ? "Treasury Management" : "Personal Account"}</span>
              <span className="ml-2 inline-flex items-center rounded-full bg-gold-50 border border-gold-200/80 px-2 py-0.5 text-[10px] font-semibold text-gold-700">
                KES · EAT
              </span>
            </div>

            {/* Right Controls: Simulation Date (Admin) or As-of Date (Member) */}
            <div className="flex items-center gap-2">
              {role === "ADMIN" ? (
                <div className="hidden sm:flex items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200 p-1">
                  <div className="flex items-center gap-1.5 px-2 text-xs">
                    <CalendarClock className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                    <span className="font-medium text-slate-500">As of</span>
                    <input
                      type="date"
                      value={state.settings.asOfDate}
                      onChange={(e) => {
                        if (e.target.value) setAsOfDate(e.target.value, true);
                      }}
                      className="bg-transparent font-semibold text-slate-900 focus:outline-none text-xs tabular-nums"
                    />
                  </div>
                  <div className="h-4 w-px bg-slate-200" />
                  <button
                    onClick={() => setAsOfDate(addDays(state.settings.asOfDate, 1), true)}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-brand-800 hover:shadow-sm"
                  >
                    +1d
                  </button>
                  <button
                    onClick={() => setAsOfDate(addDays(state.settings.asOfDate, 7), true)}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-white hover:text-brand-800 hover:shadow-sm"
                  >
                    +7d
                  </button>
                  <button
                    onClick={() =>
                      setAsOfDate(addMonthsClamped(state.settings.asOfDate, 1), true)
                    }
                    className="rounded-lg bg-brand-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-brand-900"
                  >
                    +1mo
                  </button>
                </div>
              ) : (
                <div className="hidden sm:flex items-center gap-1.5 rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-1.5 text-xs text-slate-600">
                  <CalendarClock className="h-3.5 w-3.5 text-brand-700" />
                  <span>As of</span>
                  <strong className="text-slate-900 tabular-nums">
                    {formatReadableDate(state.settings.asOfDate)}
                  </strong>
                </div>
              )}

              {/* Mobile role & exit */}
              <div className="flex lg:hidden items-center gap-1.5">
                <button
                  onClick={() => switchRole(role === "ADMIN" ? "MEMBER" : "ADMIN")}
                  className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800"
                >
                  {role === "ADMIN" ? "Member" : "Admin"}
                </button>
                <button
                  onClick={() => {
                    logout();
                    router.push("/");
                  }}
                  aria-label="Sign out"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile compact simulation bar for Admin */}
          {role === "ADMIN" && (
            <div className="sm:hidden flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-50 border-t border-slate-100 text-xs">
              <div className="flex items-center gap-1.5 min-w-0">
                <CalendarClock className="h-3.5 w-3.5 text-brand-700 shrink-0" />
                <input
                  type="date"
                  value={state.settings.asOfDate}
                  onChange={(e) => {
                    if (e.target.value) setAsOfDate(e.target.value, true);
                  }}
                  className="bg-transparent font-semibold text-slate-900 focus:outline-none text-xs tabular-nums max-w-[126px]"
                />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => setAsOfDate(addDays(state.settings.asOfDate, 1), true)}
                  className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700"
                >
                  +1d
                </button>
                <button
                  onClick={() => setAsOfDate(addDays(state.settings.asOfDate, 7), true)}
                  className="rounded-md bg-white border border-slate-200 px-2 py-0.5 font-semibold text-slate-700"
                >
                  +7d
                </button>
                <button
                  onClick={() =>
                    setAsOfDate(addMonthsClamped(state.settings.asOfDate, 1), true)
                  }
                  className="rounded-md bg-brand-800 px-2 py-0.5 font-semibold text-white"
                >
                  +1mo
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 px-1 pb-safe">
        <div className="flex items-center justify-around">
          {nav.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === `/${role.toLowerCase()}`
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-0.5 py-2.5 px-2 text-[10px] font-semibold ${
                  active ? "text-brand-800" : "text-slate-400"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "text-brand-800" : ""}`} />
                {item.label === "Fines & Penalties" ? "Fines" : item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
