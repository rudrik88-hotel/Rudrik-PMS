// ============================================================
// CENTRALIZED INDIAN STANDARD TIME (IST / Asia/Kolkata) HELPERS
// Ensures all calendar dates and timestamps use Asia/Kolkata
// instead of UTC (.toISOString().split("T")[0]).
// ============================================================

export const DEFAULT_IST_TIMEZONE = "Asia/Kolkata";

/**
 * Formats a Date (or timestamp/ISO string) as YYYY-MM-DD in IST (or supplied timezone).
 */
export function formatDateInIST(
  date: Date | number | string = new Date(),
  timezone: string = DEFAULT_IST_TIMEZONE
): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return formatDateInIST(new Date(), timezone);
  }
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone || DEFAULT_IST_TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    // Explicit +05:30 shift fallback
    const shifted = new Date(d.getTime() + 330 * 60 * 1000);
    return shifted.toISOString().slice(0, 10);
  }
}

/**
 * Returns today's date string (YYYY-MM-DD) in IST (Asia/Kolkata).
 */
export function getTodayIST(timezone: string = DEFAULT_IST_TIMEZONE): string {
  return formatDateInIST(new Date(), timezone);
}

/**
 * Adds N calendar days to a YYYY-MM-DD date string (or today in IST) and returns YYYY-MM-DD.
 * Uses pure UTC calendar arithmetic on IST components so browser/server timezones cannot shift the day.
 */
export function addDaysIST(
  days: number,
  baseDateStr?: string,
  timezone: string = DEFAULT_IST_TIMEZONE
): string {
  const base =
    baseDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseDateStr)
      ? baseDateStr
      : getTodayIST(timezone);
  const [y, m, d] = base.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * Constructs YYYY-MM-DD from calendar year, 1-based month, and day without local TZ shift.
 */
export function makeYmdIST(year: number, month1Based: number, day: number): string {
  return new Date(Date.UTC(year, month1Based - 1, day)).toISOString().slice(0, 10);
}

/**
 * Extracts calendar parts { year, month (1-12), day (1-31), dayOfWeek (0=Sun..6=Sat), dateStr } in IST.
 */
export function getISTDateParts(
  date: Date = new Date(),
  timezone: string = DEFAULT_IST_TIMEZONE
): { year: number; month: number; day: number; dayOfWeek: number; dateStr: string } {
  const dateStr = formatDateInIST(date, timezone);
  const [year, month, day] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, dayOfWeek, dateStr };
}
