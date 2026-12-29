/**
 * Pure integer-cent money utilities.
 * Never store or compute accounting values with floating-point numbers.
 */

export function formatKES(cents: number, opts?: { showDecimals?: boolean }): string {
  const showDecimals = opts?.showDecimals ?? cents % 100 !== 0;
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const shillings = Math.floor(abs / 100);
  const rem = abs % 100;
  const intPart = shillings.toLocaleString("en-KE");
  const formatted = showDecimals
    ? `${intPart}.${rem.toString().padStart(2, "0")}`
    : intPart;
  return `${negative ? "-" : ""}KES ${formatted}`;
}

/**
 * Safely parse a user-entered KES string (e.g. "2,500.50") into integer cents.
 * Avoids floating-point multiplication errors.
 */
export function parseKESToCents(input: string): number {
  const cleaned = input.replace(/[,KES\s]/gi, "").trim();
  if (!cleaned) return 0;
  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  if (!/^\d+(\.\d{0,2})?$/.test(unsigned)) {
    throw new Error(`Invalid KES amount: "${input}"`);
  }
  const [wholeStr, fracStr = ""] = unsigned.split(".");
  const whole = Number.parseInt(wholeStr, 10);
  const frac = Number.parseInt(fracStr.padEnd(2, "0"), 10);
  const total = whole * 100 + frac;
  return negative ? -total : total;
}

/**
 * Integer multiplication by basis points (1 bp = 0.01%, 10000 bps = 100%).
 * Uses half-up rounding purely with integer math.
 */
export function mulBpsRound(amountCents: number, bps: number): number {
  if (amountCents === 0 || bps === 0) return 0;
  const negative = (amountCents < 0) !== (bps < 0);
  const numerator = BigInt(Math.abs(Math.trunc(amountCents))) * BigInt(Math.abs(Math.trunc(bps)));
  const rounded = (numerator + 5000n) / 10000n;
  const result = Number(rounded);
  return negative ? -result : result;
}

export function formatBpsAsPercent(bps: number): string {
  const whole = Math.floor(Math.abs(bps) / 100);
  const frac = Math.abs(bps) % 100;
  const sign = bps < 0 ? "-" : "";
  return frac === 0
    ? `${sign}${whole}%`
    : `${sign}${whole}.${frac.toString().padStart(2, "0").replace(/0$/, "")}%`;
}

export function formatMultipleBps(bps: number): string {
  const whole = Math.floor(bps / 10000);
  const frac = Math.floor((bps % 10000) / 100);
  return frac === 0 ? `${whole}×` : `${whole}.${frac.toString().padStart(2, "0").replace(/0$/, "")}×`;
}
