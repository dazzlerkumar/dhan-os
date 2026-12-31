export function getTodayIST(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function buildMonthSequence(endMonth: string, count: number): string[] {
  const match = endMonth.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!match || !Number.isInteger(count) || count <= 0) return [];
  const endYear = Number.parseInt(match[1], 10);
  const endMonthIndex = Number.parseInt(match[2], 10) - 1;
  const result: string[] = [];

  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(endYear, endMonthIndex - offset, 1));
    const year = dt.getUTCFullYear();
    const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
    result.push(`${year}-${month}`);
  }

  return result;
}

export function getMonthElapsedPctIST(
  month: string,
  now: Date = new Date(),
): number | null {
  const today = getTodayIST(now);
  if (today.slice(0, 7) !== month) return null;
  const [yearStr, monthStr, dayStr] = today.split("-");
  const year = Number.parseInt(yearStr, 10);
  const monthNum = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  if (daysInMonth <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((day / daysInMonth) * 100)));
}

export function isValidCalendarDate(dateStr: string): boolean {
  if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}
