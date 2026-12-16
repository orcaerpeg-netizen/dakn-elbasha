/**
 * Cairo Salon Business Day Boundary:
 * Egyptian salons stay open past midnight (~12:00 PM to 03:30 AM EET).
 * Using 05:00 AM Africa/Cairo as the daily cutoff guarantees evening and post-midnight
 * checks/revenues stay grouped inside the same working shift day instead of splitting
 * at 00:00 UTC (02:00 AM Cairo).
 */
function getCairoParts(date: Date) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value || "0");
    return {
      year: get("year"),
      month: get("month"),
      day: get("day"),
      hour: get("hour") === 24 ? 0 : get("hour"),
    };
  } catch {
    // Fallback fixed UTC+2
    const shifted = new Date(date.getTime() + 2 * 3600 * 1000);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
      hour: shifted.getUTCHours(),
    };
  }
}

export function getSalonBusinessDayStart(now: Date = new Date()): Date {
  const cairo = getCairoParts(now);
  // Compute UTC timestamp corresponding to 05:00 Cairo of the active business day
  // Derive Cairo offset dynamically at "now"
  const approxCairoUtc = Date.UTC(cairo.year, cairo.month - 1, cairo.day, cairo.hour, 0, 0, 0);
  const actualHourUtc = new Date(now).setMinutes(0, 0, 0);
  const offsetMs = Math.round((approxCairoUtc - actualHourUtc) / 1800000) * 1800000;

  const dayStartLocalUtc = Date.UTC(cairo.year, cairo.month - 1, cairo.day, 5, 0, 0, 0);
  const shiftedDayMs = cairo.hour < 5 ? dayStartLocalUtc - 86400000 : dayStartLocalUtc;
  return new Date(shiftedDayMs - offsetMs);
}

export function getSalonYesterdayRange(now: Date = new Date()): { start: Date; end: Date } {
  const todayStart = getSalonBusinessDayStart(now);
  return {
    start: new Date(todayStart.getTime() - 86400000),
    end: todayStart,
  };
}
