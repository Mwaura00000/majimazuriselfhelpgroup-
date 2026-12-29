/**
 * Deterministic date helpers for Africa/Nairobi (UTC+3, no DST).
 * Dates are stored and compared as ISO calendar strings: "YYYY-MM-DD".
 */

export const NAIROBI_TIMEZONE = "Africa/Nairobi";

export function todayInNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: NAIROBI_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.split("-").map((p) => Number.parseInt(p, 10));
  return { year: y, month: m, day: d };
}

export function formatDateParts(year: number, month: number, day: number): string {
  return `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day
    .toString()
    .padStart(2, "0")}`;
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function lastDayOfMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/**
 * Clamp due day to the last valid day of the month.
 * E.g. dueDay=31 in Feb 2026 -> "2026-02-28"; in Feb 2024 -> "2024-02-29".
 */
export function computeDueDate(year: number, month: number, dueDay: number): string {
  const clamped = Math.min(Math.max(1, dueDay), lastDayOfMonth(year, month));
  return formatDateParts(year, month, clamped);
}

export function addDays(dateStr: string, days: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return formatDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Add calendar months, preserving target dueDay (or clamping to month end).
 */
export function addMonthsClamped(dateStr: string, months: number, targetDay?: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const totalMonths = year * 12 + (month - 1) + months;
  const newYear = Math.floor(totalMonths / 12);
  const newMonth = (totalMonths % 12) + 1;
  return computeDueDate(newYear, newMonth, targetDay ?? day);
}

export function daysBetween(startDate: string, endDate: string): number {
  const a = parseDateParts(startDate);
  const b = parseDateParts(endDate);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86400000);
}

export function formatReadableDate(dateStr: string): string {
  const { year, month, day } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(dt);
}

export function monthLabel(year: number, month: number): string {
  const dt = new Date(Date.UTC(year, month - 1, 1));
  return new Intl.DateTimeFormat("en-KE", {
    timeZone: "UTC",
    month: "short",
    year: "numeric",
  }).format(dt);
}
