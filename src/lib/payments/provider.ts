import type { PaymentProviderType } from "../types";

export interface PaymentRequest {
  memberId: string;
  phone: string;
  amountCents: number;
  reference: string;
  description: string;
}

export interface PaymentResult {
  provider: PaymentProviderType;
  providerRef: string;
  status: "CONFIRMED" | "FAILED";
  message: string;
  timestamp: string;
}

/**
 * PaymentProvider abstraction.
 * Allows swapping the demo MockMpesaProvider for a live Daraja M-Pesa integration later
 * without changing any Chama accounting logic.
 */
export interface PaymentProvider {
  readonly providerType: PaymentProviderType;
  readonly displayName: string;
  collect(request: PaymentRequest): Promise<PaymentResult>;
}

function generateReceiptCode(prefix: string): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = prefix;
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export class MockMpesaProvider implements PaymentProvider {
  readonly providerType = "MOCK_MPESA" as const;
  readonly displayName = "M-Pesa (Simulated)";

  async collect(request: PaymentRequest): Promise<PaymentResult> {
    // Simulate brief STK push confirmation delay for client presentation realism
    await new Promise((resolve) => setTimeout(resolve, 750));
    return {
      provider: this.providerType,
      providerRef: generateReceiptCode("SIM"),
      status: "CONFIRMED",
      message: `Simulated M-Pesa STK Push confirmed for ${request.phone}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export class ManualCashProvider implements PaymentProvider {
  readonly providerType = "MANUAL_CASH" as const;
  readonly displayName = "Cash (Treasurer)";

  async collect(request: PaymentRequest): Promise<PaymentResult> {
    return {
      provider: this.providerType,
      providerRef: generateReceiptCode("CSH"),
      status: "CONFIRMED",
      message: `Cash receipt recorded for ${request.reference}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export class ManualBankProvider implements PaymentProvider {
  readonly providerType = "MANUAL_BANK" as const;
  readonly displayName = "Bank Transfer";

  async collect(request: PaymentRequest): Promise<PaymentResult> {
    return {
      provider: this.providerType,
      providerRef: generateReceiptCode("BNK"),
      status: "CONFIRMED",
      message: `Bank transfer recorded for ${request.reference}`,
      timestamp: new Date().toISOString(),
    };
  }
}

export function getPaymentProvider(type: PaymentProviderType): PaymentProvider {
  switch (type) {
    case "MOCK_MPESA":
      return new MockMpesaProvider();
    case "MANUAL_CASH":
      return new ManualCashProvider();
    case "MANUAL_BANK":
      return new ManualBankProvider();
  }
}
