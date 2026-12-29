"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  ChamaSettings,
  ChamaState,
  PaymentProviderType,
  SessionUser,
} from "@/lib/types";
import {
  addMember as engineAddMember,
  applyForLoan as engineApplyForLoan,
  disburseLoan as engineDisburseLoan,
  generateMonthlyDues as engineGenerateDues,
  issueManualFine as engineIssueManualFine,
  recordContributionPayment as engineRecordContribution,
  recordFinePayment as engineRecordFinePayment,
  recordLoanRepayment as engineRecordLoanRepayment,
  reversePayment as engineReversePayment,
  reviewLoan as engineReviewLoan,
  runOverdueFinesJob as engineRunOverdueFines,
  updateMember as engineUpdateMember,
  updateSettings as engineUpdateSettings,
  waiveFine as engineWaiveFine,
} from "@/lib/store/engine";
import { createSeedState } from "@/lib/store/seed";
import { getPaymentProvider } from "@/lib/payments/provider";

const STATE_KEY = "majimazuri-chama-state-v2";
const SESSION_KEY = "majimazuri-chama-session-v2";

interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "error" | "info";
}

interface ChamaContextValue {
  hydrated: boolean;
  state: ChamaState;
  user: SessionUser | null;
  toast: ToastMessage | null;
  clearToast: () => void;
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  loginAs: (user: SessionUser) => void;
  logout: () => void;
  resetDemo: () => void;
  // Admin actions
  setAsOfDate: (date: string, autoRunFines?: boolean) => void;
  runOverdueFines: () => number;
  generateDues: (year: number, month: number) => number;
  addMember: (params: { fullName: string; phone: string; email: string; nationalId: string }) => void;
  updateMember: (memberId: string, updates: Partial<{ fullName: string; phone: string; email: string; nationalId: string; status: "ACTIVE" | "INACTIVE" }>) => void;
  updateSettings: (updates: Partial<ChamaSettings>) => void;
  issueManualFine: (params: { memberId: string; amountCents: number; reason: string }) => void;
  waiveFine: (fineId: string, reason: string) => void;
  reviewLoan: (loanId: string, decision: "APPROVE" | "REJECT", reason?: string) => void;
  disburseLoan: (loanId: string, date?: string) => void;
  reversePayment: (paymentId: string, reason: string) => void;
  // Payment actions (via PaymentProvider)
  payContribution: (params: {
    memberId: string;
    amountCents: number;
    provider: PaymentProviderType;
    phone: string;
    notes?: string;
  }) => Promise<string>;
  payLoan: (params: {
    loanId: string;
    amountCents: number;
    provider: PaymentProviderType;
    phone: string;
  }) => Promise<string>;
  payFine: (params: {
    fineId: string;
    amountCents: number;
    provider: PaymentProviderType;
    phone: string;
  }) => Promise<string>;
  applyForLoan: (params: {
    memberId: string;
    principalCents: number;
    termMonths: number;
    purpose: string;
  }) => void;
}

const ChamaContext = createContext<ChamaContextValue | null>(null);

export function ChamaProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<ChamaState>(() => createSeedState());
  const [user, setUser] = useState<SessionUser | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    try {
      const savedState = localStorage.getItem(STATE_KEY);
      if (savedState) {
        const parsed = JSON.parse(savedState) as ChamaState;
        if (parsed && parsed.version === 2) {
          setState(parsed);
        }
      }
      const savedSession = localStorage.getItem(SESSION_KEY);
      if (savedSession) {
        setUser(JSON.parse(savedSession) as SessionUser);
      }
    } catch {
      // Fallback to fresh seed
    }
    setHydrated(true);
  }, []);

  const persistState = useCallback((next: ChamaState) => {
    setState(next);
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota issues in restricted modes
    }
  }, []);

  const notify = useCallback((text: string, tone: ToastMessage["tone"] = "success") => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((cur) => (cur?.id === id ? null : cur));
    }, 4000);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const loginAs = useCallback(
    (nextUser: SessionUser) => {
      setUser(nextUser);
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(nextUser));
      } catch {
        // ignore
      }
      notify(`Signed in as ${nextUser.name} (${nextUser.role})`, "info");
    },
    [notify]
  );

  const logout = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const resetDemo = useCallback(() => {
    const fresh = createSeedState();
    persistState(fresh);
    notify("Demo data reset to fresh 6-month seed (10 members, 2 active loans).", "info");
  }, [notify, persistState]);

  const requireActor = useCallback((): SessionUser => {
    if (!user) throw new Error("Please sign in first.");
    return user;
  }, [user]);

  const setAsOfDate = useCallback(
    (date: string, autoRunFines = true) => {
      try {
        const actor = requireActor();
        let next = engineUpdateSettings(state, actor, { asOfDate: date });
        let finesCount = 0;
        if (autoRunFines) {
          const res = engineRunOverdueFines(next, actor);
          next = res.state;
          finesCount = res.assessedCount;
        }
        persistState(next);
        notify(
          finesCount > 0
            ? `Simulated date set to ${date} • ${finesCount} new overdue fine(s) assessed`
            : `Simulated date set to ${date}`,
          finesCount > 0 ? "info" : "success"
        );
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const runOverdueFines = useCallback(() => {
    try {
      const actor = requireActor();
      const res = engineRunOverdueFines(state, actor);
      persistState(res.state);
      notify(
        res.assessedCount > 0
          ? `Assessed ${res.assessedCount} new overdue fine(s).`
          : "No new overdue fines to assess (idempotent check passed).",
        res.assessedCount > 0 ? "success" : "info"
      );
      return res.assessedCount;
    } catch (e) {
      notify((e as Error).message, "error");
      return 0;
    }
  }, [notify, persistState, requireActor, state]);

  const generateDues = useCallback(
    (year: number, month: number) => {
      try {
        const actor = requireActor();
        const res = engineGenerateDues(state, actor, year, month);
        persistState(res.state);
        notify(
          res.createdCount > 0
            ? `Generated ${res.createdCount} monthly dues for ${year}-${month
                .toString()
                .padStart(2, "0")}.`
            : "Dues for this month already exist (no duplicates created).",
          res.createdCount > 0 ? "success" : "info"
        );
        return res.createdCount;
      } catch (e) {
        notify((e as Error).message, "error");
        return 0;
      }
    },
    [notify, persistState, requireActor, state]
  );

  const addMember = useCallback(
    (params: { fullName: string; phone: string; email: string; nationalId: string }) => {
      try {
        const actor = requireActor();
        const next = engineAddMember(state, actor, params);
        persistState(next);
        notify(`Added member ${params.fullName}.`);
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const updateMember = useCallback(
    (
      memberId: string,
      updates: Partial<{
        fullName: string;
        phone: string;
        email: string;
        nationalId: string;
        status: "ACTIVE" | "INACTIVE";
      }>
    ) => {
      try {
        const actor = requireActor();
        const next = engineUpdateMember(state, actor, memberId, updates);
        persistState(next);
        notify("Member updated.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const updateSettings = useCallback(
    (updates: Partial<ChamaSettings>) => {
      try {
        const actor = requireActor();
        const next = engineUpdateSettings(state, actor, updates);
        persistState(next);
        notify("Chama settings saved.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const issueManualFine = useCallback(
    (params: { memberId: string; amountCents: number; reason: string }) => {
      try {
        const actor = requireActor();
        const next = engineIssueManualFine(state, actor, params);
        persistState(next);
        notify("Manual fine posted to ledger.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const waiveFine = useCallback(
    (fineId: string, reason: string) => {
      try {
        const actor = requireActor();
        const next = engineWaiveFine(state, actor, fineId, reason);
        persistState(next);
        notify("Fine waived and reversal posted to ledger.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const reviewLoan = useCallback(
    (loanId: string, decision: "APPROVE" | "REJECT", reason?: string) => {
      try {
        const actor = requireActor();
        const next = engineReviewLoan(state, actor, loanId, decision, reason);
        persistState(next);
        notify(decision === "APPROVE" ? "Loan approved." : "Loan rejected.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const disburseLoan = useCallback(
    (loanId: string, date?: string) => {
      try {
        const actor = requireActor();
        const next = engineDisburseLoan(state, actor, loanId, date);
        persistState(next);
        notify("Loan disbursed and repayment schedule generated.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const reversePayment = useCallback(
    (paymentId: string, reason: string) => {
      try {
        const actor = requireActor();
        const next = engineReversePayment(state, actor, paymentId, reason);
        persistState(next);
        notify("Payment reversed via append-only counter-entry.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  const payContribution = useCallback(
    async (params: {
      memberId: string;
      amountCents: number;
      provider: PaymentProviderType;
      phone: string;
      notes?: string;
    }) => {
      const actor = requireActor();
      const provider = getPaymentProvider(params.provider);
      const res = await provider.collect({
        memberId: params.memberId,
        phone: params.phone,
        amountCents: params.amountCents,
        reference: "CONTRIBUTION",
        description: "Monthly Chama Contribution",
      });
      const next = engineRecordContribution(state, actor, {
        memberId: params.memberId,
        amountCents: params.amountCents,
        provider: res.provider,
        providerRef: res.providerRef,
        notes: params.notes,
      });
      persistState(next);
      notify(`Payment confirmed (${res.providerRef}).`);
      return res.providerRef;
    },
    [notify, persistState, requireActor, state]
  );

  const payLoan = useCallback(
    async (params: {
      loanId: string;
      amountCents: number;
      provider: PaymentProviderType;
      phone: string;
    }) => {
      const actor = requireActor();
      const loan = state.loans.find((l) => l.id === params.loanId);
      if (!loan) throw new Error("Loan not found.");
      const provider = getPaymentProvider(params.provider);
      const res = await provider.collect({
        memberId: loan.memberId,
        phone: params.phone,
        amountCents: params.amountCents,
        reference: loan.loanNumber,
        description: `Loan Repayment ${loan.loanNumber}`,
      });
      const next = engineRecordLoanRepayment(state, actor, {
        loanId: params.loanId,
        amountCents: params.amountCents,
        provider: res.provider,
        providerRef: res.providerRef,
      });
      persistState(next);
      notify(`Repayment allocated (${res.providerRef}).`);
      return res.providerRef;
    },
    [notify, persistState, requireActor, state]
  );

  const payFine = useCallback(
    async (params: {
      fineId: string;
      amountCents: number;
      provider: PaymentProviderType;
      phone: string;
    }) => {
      const actor = requireActor();
      const fine = state.fines.find((f) => f.id === params.fineId);
      if (!fine) throw new Error("Fine not found.");
      const provider = getPaymentProvider(params.provider);
      const res = await provider.collect({
        memberId: fine.memberId,
        phone: params.phone,
        amountCents: params.amountCents,
        reference: fine.id.slice(-6).toUpperCase(),
        description: fine.reason,
      });
      const next = engineRecordFinePayment(state, actor, {
        fineId: params.fineId,
        amountCents: params.amountCents,
        provider: res.provider,
        providerRef: res.providerRef,
      });
      persistState(next);
      notify(`Fine settled (${res.providerRef}).`);
      return res.providerRef;
    },
    [notify, persistState, requireActor, state]
  );

  const applyForLoan = useCallback(
    (params: { memberId: string; principalCents: number; termMonths: number; purpose: string }) => {
      try {
        const actor = requireActor();
        const next = engineApplyForLoan(state, actor, params);
        persistState(next);
        notify("Loan application submitted for Treasurer approval.");
      } catch (e) {
        notify((e as Error).message, "error");
      }
    },
    [notify, persistState, requireActor, state]
  );

  return (
    <ChamaContext.Provider
      value={{
        hydrated,
        state,
        user,
        toast,
        clearToast,
        notify,
        loginAs,
        logout,
        resetDemo,
        setAsOfDate,
        runOverdueFines,
        generateDues,
        addMember,
        updateMember,
        updateSettings,
        issueManualFine,
        waiveFine,
        reviewLoan,
        disburseLoan,
        reversePayment,
        payContribution,
        payLoan,
        payFine,
        applyForLoan,
      }}
    >
      {children}
      {toast && (
        <div className="fixed bottom-20 right-4 left-4 sm:left-auto sm:bottom-5 z-50 flex justify-center sm:justify-end pointer-events-none">
          <div
            onClick={clearToast}
            className={`pointer-events-auto cursor-pointer rounded-xl px-4 py-3 text-sm font-medium shadow-lg border transition-all ${
              toast.tone === "error"
                ? "bg-red-600 text-white border-red-700"
                : toast.tone === "info"
                ? "bg-slate-900 text-white border-slate-800"
                : "bg-brand-700 text-white border-brand-800"
            }`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </ChamaContext.Provider>
  );
}

export function useChama(): ChamaContextValue {
  const ctx = useContext(ChamaContext);
  if (!ctx) throw new Error("useChama must be used within ChamaProvider");
  return ctx;
}
