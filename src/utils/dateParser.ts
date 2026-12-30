const MONTH_MAP: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeYear(rawYear: number): number {
  if (rawYear < 100) {
    return rawYear >= 70 ? 1900 + rawYear : 2000 + rawYear;
  }
  return rawYear;
}

/**
 * Parses common Indian pharma date formats:
 * - YYYY-MM-DD (ISO)
 * - DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
 * - MM/YYYY or MM-YYYY or MM/YY
 * - MMM YY or MMM YYYY or MMM-YYYY (e.g., "OCT 26", "Nov 2027", "DEC-2026")
 * - GS1 YYMMDD (e.g., "270630" or "270600" where day 00 means end of month)
 *
 * When only month & year are given:
 *   - For expiry dates (`mode === 'expiry'`), defaults to the last day of that month (pharma standard).
 *   - For manufacture dates (`mode === 'mfg'`), defaults to the 1st day of that month.
 */
export function parseFlexibleDate(
  input: string | undefined | null,
  mode: 'expiry' | 'mfg' = 'expiry'
): string | null {
  if (!input) return null;
  const raw = input.trim().replace(/\s+/g, ' ');
  if (!raw) return null;

  // ISO YYYY-MM-DD
  let m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    const day = Number(m[3]);
    if (month >= 0 && month <= 11 && day >= 1 && day <= lastDayOfMonth(year, month)) {
      return toIsoDate(year, month, day);
    }
    return null;
  }

  // GS1 YYMMDD (6 digits)
  m = raw.match(/^(\d{2})(\d{2})(\d{2})$/);
  if (m) {
    const year = normalizeYear(Number(m[1]));
    const month = Number(m[2]) - 1;
    let day = Number(m[3]);
    if (month < 0 || month > 11) return null;
    if (day === 0) {
      day = mode === 'expiry' ? lastDayOfMonth(year, month) : 1;
    }
    if (day < 1 || day > lastDayOfMonth(year, month)) return null;
    return toIsoDate(year, month, day);
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (or 2-digit year)
  m = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const month = Number(m[2]) - 1;
    const year = normalizeYear(Number(m[3]));
    if (month >= 0 && month <= 11 && day >= 1 && day <= lastDayOfMonth(year, month)) {
      return toIsoDate(year, month, day);
    }
    return null;
  }

  // MM/YYYY or MM-YYYY or MM/YY or MM.YYYY
  m = raw.match(/^(\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    const month = Number(m[1]) - 1;
    const year = normalizeYear(Number(m[2]));
    if (month >= 0 && month <= 11 && year >= 1990 && year <= 2099) {
      const day = mode === 'expiry' ? lastDayOfMonth(year, month) : 1;
      return toIsoDate(year, month, day);
    }
    return null;
  }

  // MMM YY / MMM YYYY / MMM-YY / MMM/YYYY / MMMM YYYY
  m = raw.match(/^([A-Za-z]{3,9})[\s\-/.,']*(\d{2,4})$/);
  if (m) {
    const monthKey = m[1].toLowerCase();
    const month = MONTH_MAP[monthKey];
    const year = normalizeYear(Number(m[2]));
    if (month !== undefined && year >= 1990 && year <= 2099) {
      const day = mode === 'expiry' ? lastDayOfMonth(year, month) : 1;
      return toIsoDate(year, month, day);
    }
    return null;
  }

  // DD MMM YYYY / DD MMM YY
  m = raw.match(/^(\d{1,2})[\s\-/]+([A-Za-z]{3,9})[\s\-/.,']*(\d{2,4})$/);
  if (m) {
    const day = Number(m[1]);
    const monthKey = m[2].toLowerCase();
    const month = MONTH_MAP[monthKey];
    const year = normalizeYear(Number(m[3]));
    if (month !== undefined && day >= 1 && day <= lastDayOfMonth(year, month)) {
      return toIsoDate(year, month, day);
    }
    return null;
  }

  return null;
}

/** Days until expiry relative to `referenceDate` (ISO or Date). Negative if expired. */
export function daysUntilDate(isoDate: string, referenceDate: Date = new Date()): number {
  const target = new Date(`${isoDate}T00:00:00Z`);
  const ref = new Date(
    Date.UTC(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate())
  );
  const diffMs = target.getTime() - ref.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function isExpired(isoDate: string, referenceDate: Date = new Date()): boolean {
  return daysUntilDate(isoDate, referenceDate) < 0;
}

export function formatDisplayDate(isoDate: string | undefined | null): string {
  if (!isoDate) return '—';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const [, y, m, d] = match;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(m) - 1;
  return `${d} ${months[idx] ?? m} ${y}`;
}

export function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(Date.UTC(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate()));
  d.setUTCDate(d.getUTCDate() + days);
  return toIsoDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

export function todayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}
