"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Smartphone, Banknote, Building2, X } from "lucide-react";
import type { PaymentProviderType } from "@/lib/types";
import { formatKES, parseKESToCents } from "@/lib/domain/money";

interface PayModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  defaultAmountCents: number;
  phone: string;
  allowManual?: boolean;
  onClose: () => void;
  onSubmit: (amountCents: number, provider: PaymentProviderType, phone: string) => Promise<string>;
}

export function PayModal({
  open,
  title,
  subtitle,
  defaultAmountCents,
  phone: defaultPhone,
  allowManual = true,
  onClose,
  onSubmit,
}: PayModalProps) {
  const [amountStr, setAmountStr] = useState((defaultAmountCents / 100).toString());
  const [phone, setPhone] = useState(defaultPhone);
  const [provider, setProvider] = useState<PaymentProviderType>("MOCK_MPESA");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string | null>(null);

  if (!open) return null;

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const cents = parseKESToCents(amountStr);
      if (cents <= 0) throw new Error("Enter an amount greater than KES 0.");
      setLoading(true);
      const ref = await onSubmit(cents, provider, phone);
      setReceipt(ref);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setReceipt(null);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {receipt ? (
          <div className="p-6 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <p className="text-lg font-bold text-slate-900">Payment Confirmed</p>
              <p className="text-sm text-slate-600 mt-1">
                {formatKES(parseKESToCents(amountStr))} posted to append-only ledger
              </p>
              <div className="mt-3 inline-block rounded-lg bg-slate-100 px-3 py-1.5 font-mono text-sm font-semibold text-slate-800">
                Receipt: {receipt}
              </div>
            </div>
            <button
              onClick={resetAndClose}
              className="w-full rounded-xl bg-brand-700 py-2.5 text-sm font-semibold text-white hover:bg-brand-800"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Payment Method
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setProvider("MOCK_MPESA")}
                  className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition ${
                    provider === "MOCK_MPESA"
                      ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  M-Pesa Demo
                </button>
                {allowManual && (
                  <>
                    <button
                      type="button"
                      onClick={() => setProvider("MANUAL_CASH")}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition ${
                        provider === "MANUAL_CASH"
                          ? "border-brand-700 bg-brand-50 text-brand-800"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Banknote className="h-4 w-4" />
                      Cash
                    </button>
                    <button
                      type="button"
                      onClick={() => setProvider("MANUAL_BANK")}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2.5 text-xs font-semibold transition ${
                        provider === "MANUAL_BANK"
                          ? "border-brand-700 bg-brand-50 text-brand-800"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Building2 className="h-4 w-4" />
                      Bank
                    </button>
                  </>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Amount (KES)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-semibold tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                required
              />
            </div>

            {provider === "MOCK_MPESA" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  M-Pesa Phone Number (Simulated STK Push)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Demo mode — no real M-Pesa prompt or live charge will be sent.
                </p>
              </div>
            )}

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {provider === "MOCK_MPESA" ? "Simulating STK Push..." : "Recording..."}
                </>
              ) : provider === "MOCK_MPESA" ? (
                "Send Simulated M-Pesa Payment"
              ) : (
                "Record Payment"
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
