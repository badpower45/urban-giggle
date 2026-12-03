/**
 * Egyptian Official Public Holidays & Article 18 Civil Procedure Deadline Engine
 * Baseera Legal OS - Exact Local-Midnight Date Arithmetic (Zero UTC Drift)
 */

export interface EgyptianHoliday {
  date: string; // YYYY-MM-DD
  name: string;
  type: 'fixed' | 'religious' | 'weekend';
}

// Fixed annual official holidays in Egypt
const FIXED_HOLIDAYS: Array<{ monthDay: string; name: string }> = [
  { monthDay: '01-07', name: 'عيد الميلاد المجيد' },
  { monthDay: '01-25', name: 'عيد الشرطة وثورة ٢٥ يناير' },
  { monthDay: '04-25', name: 'عيد تحرير سيناء' },
  { monthDay: '05-01', name: 'عيد العمال' },
  { monthDay: '06-30', name: 'ذكرى ثورة ٣٠ يونيو' },
  { monthDay: '07-23', name: 'عيد ثورة ٢٣ يوليو' },
  { monthDay: '10-06', name: 'عيد القوات المسلحة (انتصار أكتوبر)' },
];

// Official Islamic & Coptic moving holidays in Egypt (2025 - 2028)
// Covers Eid Al-Fitr, Arafat/Eid Al-Adha, Islamic New Year, Prophet's Birthday, Sham El-Nessim
const MOVING_HOLIDAYS: Record<string, string> = {
  // 2025
  '2025-03-30': 'وقفة عيد الفطر المبارك',
  '2025-03-31': 'أول أيام عيد الفطر المبارك',
  '2025-04-01': 'ثاني أيام عيد الفطر المبارك',
  '2025-04-02': 'ثالث أيام عيد الفطر المبارك',
  '2025-04-21': 'شم النسيم',
  '2025-06-05': 'وقفة عرفات',
  '2025-06-06': 'أول أيام عيد الأضحى المبارك',
  '2025-06-07': 'ثاني أيام عيد الأضحى المبارك',
  '2025-06-08': 'ثالث أيام عيد الأضحى المبارك',
  '2025-06-09': 'رابع أيام عيد الأضحى المبارك',
  '2025-06-26': 'رأس السنة الهجرية ١٤٤٧ هـ',
  '2025-09-04': 'المولد النبوي الشريف',

  // 2026
  '2026-03-20': 'أول أيام عيد الفطر المبارك',
  '2026-03-21': 'ثاني أيام عيد الفطر المبارك',
  '2026-03-22': 'ثالث أيام عيد الفطر المبارك',
  '2026-04-13': 'شم النسيم',
  '2026-05-26': 'وقفة عرفات',
  '2026-05-27': 'أول أيام عيد الأضحى المبارك',
  '2026-05-28': 'ثاني أيام عيد الأضحى المبارك',
  '2026-05-29': 'ثالث أيام عيد الأضحى المبارك',
  '2026-05-30': 'رابع أيام عيد الأضحى المبارك',
  '2026-06-16': 'رأس السنة الهجرية ١٤٤٨ هـ',
  '2026-08-25': 'المولد النبوي الشريف',

  // 2027
  '2027-03-09': 'أول أيام عيد الفطر المبارك',
  '2027-03-10': 'ثاني أيام عيد الفطر المبارك',
  '2027-03-11': 'ثالث أيام عيد الفطر المبارك',
  '2027-05-03': 'شم النسيم',
  '2027-05-16': 'وقفة عرفات',
  '2027-05-17': 'أول أيام عيد الأضحى المبارك',
  '2027-05-18': 'ثاني أيام عيد الأضحى المبارك',
  '2027-05-19': 'ثالث أيام عيد الأضحى المبارك',
  '2027-05-20': 'رابع أيام عيد الأضحى المبارك',
  '2027-06-06': 'رأس السنة الهجرية ١٤٤٩ هـ',
  '2027-08-14': 'المولد النبوي الشريف',

  // 2028
  '2028-02-26': 'أول أيام عيد الفطر المبارك',
  '2028-02-27': 'ثاني أيام عيد الفطر المبارك',
  '2028-02-28': 'ثالث أيام عيد الفطر المبارك',
  '2028-04-17': 'شم النسيم',
  '2028-05-04': 'وقفة عرفات',
  '2028-05-05': 'أول أيام عيد الأضحى المبارك',
  '2028-05-06': 'ثاني أيام عيد الأضحى المبارك',
  '2028-05-07': 'ثالث أيام عيد الأضحى المبارك',
  '2028-05-08': 'رابع أيام عيد الأضحى المبارك',
  '2028-05-25': 'رأس السنة الهجرية ١٤٥٠ هـ',
  '2028-08-03': 'المولد النبوي الشريف',
};

/**
 * Parse YYYY-MM-DD strictly as local midnight (avoids UTC+2 off-by-one bugs)
 */
export function parseLocalDate(dateStr: string): Date {
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
    return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

/**
 * Format local Date strictly to YYYY-MM-DD
 */
export function formatLocalDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Get today's date as local midnight
 */
export function getTodayLocal(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

/**
 * Check if a date is an Egyptian official holiday or court weekend (Fri/Sat)
 */
export function getEgyptianHolidayInfo(date: Date): EgyptianHoliday | null {
  const iso = formatLocalDateISO(date);
  const monthDay = iso.slice(5); // MM-DD

  // 1. Check fixed holidays
  const fixedMatch = FIXED_HOLIDAYS.find((h) => h.monthDay === monthDay);
  if (fixedMatch) {
    return { date: iso, name: fixedMatch.name, type: 'fixed' };
  }

  // 2. Check moving holidays table
  if (MOVING_HOLIDAYS[iso]) {
    return { date: iso, name: MOVING_HOLIDAYS[iso], type: 'religious' };
  }

  // 3. Check weekly judicial holidays (Friday = 5, Saturday = 6)
  const day = date.getDay();
  if (day === 5) {
    return { date: iso, name: 'عطلة أسبوعية (الجمعة)', type: 'weekend' };
  }
  if (day === 6) {
    return { date: iso, name: 'عطلة أسبوعية (السبت)', type: 'weekend' };
  }

  return null;
}

export interface DeadlineCalculationResult {
  rawDate: string;
  targetDate: string;
  wasExtended: boolean;
  extendedDays: number;
  holidayReasons: EgyptianHoliday[];
  remainingFromToday: number;
  remainingFromStart: number;
  formattedTargetDate: string;
  isExpired: boolean;
}

/**
 * Accurate Egyptian Statutory Deadline Calculator
 * Implements Article 18 of the Egyptian Civil and Commercial Procedures Code:
 * - Counts pure calendar days from startDate + daysToAdd
 * - If the final day lands on a Friday, Saturday, or ANY official Egyptian public holiday,
 *   extends forward until the first actual working day.
 */
export function calculateEgyptianDeadlineExact(
  startDateStr: string,
  daysToAdd: number,
  referenceDateStr?: string
): DeadlineCalculationResult {
  const start = parseLocalDate(startDateStr);
  const raw = new Date(start.getFullYear(), start.getMonth(), start.getDate() + daysToAdd, 0, 0, 0, 0);
  const adjusted = new Date(raw.getTime());

  const holidayReasons: EgyptianHoliday[] = [];
  let safetyCounter = 0;

  while (safetyCounter < 20) {
    const holiday = getEgyptianHolidayInfo(adjusted);
    if (!holiday) break;
    holidayReasons.push(holiday);
    adjusted.setDate(adjusted.getDate() + 1);
    safetyCounter++;
  }

  const refDate = referenceDateStr ? parseLocalDate(referenceDateStr) : getTodayLocal();
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const remainingFromToday = Math.round((adjusted.getTime() - refDate.getTime()) / MS_PER_DAY);
  const remainingFromStart = Math.round((adjusted.getTime() - start.getTime()) / MS_PER_DAY);

  return {
    rawDate: formatLocalDateISO(raw),
    targetDate: formatLocalDateISO(adjusted),
    wasExtended: holidayReasons.length > 0,
    extendedDays: holidayReasons.length,
    holidayReasons,
    remainingFromToday,
    remainingFromStart,
    isExpired: remainingFromToday < 0,
    formattedTargetDate: adjusted.toLocaleDateString('ar-EG', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
  };
}
