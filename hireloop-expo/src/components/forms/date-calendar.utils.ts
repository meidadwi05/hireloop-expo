export const CALENDAR_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const CALENDAR_WEEKDAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

export type CalendarCell = {
  date: Date;
  key: string;
  day: number;
  inCurrentMonth: boolean;
};

export function localDateKey(value: Date | string) {
  const date = typeof value === 'string'
    ? new Date(`${value.slice(0, 10)}T12:00:00`)
    : value;
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildCalendarCells(year: number, month: number): CalendarCell[] {
  const firstDay = new Date(year, month, 1, 12);
  const gridStart = new Date(year, month, 1 - firstDay.getDay(), 12);

  return Array.from({length: 42}, (_, index) => {
    const date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index, 12);
    return {
      date,
      key: localDateKey(date)!,
      day: date.getDate(),
      inCurrentMonth: date.getMonth() === month,
    };
  });
}

export function calendarYearRange(minimumDate: Date | undefined, maximumDate: Date | undefined, anchorDate: Date, today = new Date()) {
  const anchorYear = anchorDate.getFullYear();
  const currentYear = today.getFullYear();
  const minimumYear = minimumDate?.getFullYear() ?? Math.min(anchorYear, currentYear - 100);
  const maximumYear = maximumDate?.getFullYear() ?? Math.max(anchorYear, currentYear + 50);
  const start = Math.min(minimumYear, maximumYear, anchorYear);
  const end = Math.max(minimumYear, maximumYear, anchorYear);
  return Array.from({length: end - start + 1}, (_, index) => start + index);
}

export function isDateWithinRange(date: Date, minimumDate?: Date, maximumDate?: Date) {
  const key = localDateKey(date);
  const minimumKey = minimumDate ? localDateKey(minimumDate) : null;
  const maximumKey = maximumDate ? localDateKey(maximumDate) : null;
  if (!key) return false;
  if (minimumKey && key < minimumKey) return false;
  if (maximumKey && key > maximumKey) return false;
  return true;
}
