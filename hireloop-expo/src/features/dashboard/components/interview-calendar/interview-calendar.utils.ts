import type {DashboardInterview} from '../../dashboard.types';
import {
  buildCalendarCells,
  CALENDAR_MONTHS,
  CALENDAR_WEEKDAYS,
  localDateKey,
} from '../../../../components/forms/date-calendar.utils';

export {buildCalendarCells, CALENDAR_MONTHS, CALENDAR_WEEKDAYS, localDateKey};

export function interviewDateSet(interviews: DashboardInterview[]) {
  return new Set(interviews.map(item => localDateKey(item.date)).filter((value): value is string => Boolean(value)));
}

export function calendarYearOptions(interviews: DashboardInterview[], today = new Date()) {
  const years = interviews
    .map(item => localDateKey(item.date))
    .filter((value): value is string => Boolean(value))
    .map(value => Number(value.slice(0, 4)))
    .filter(Number.isFinite);
  const minimum = Math.min(today.getFullYear() - 2, ...years);
  const maximum = Math.max(today.getFullYear() + 2, ...years);
  return Array.from({length: maximum - minimum + 1}, (_, index) => minimum + index);
}

export function interviewsForDate(interviews: DashboardInterview[], selectedDate: string | null) {
  if (!selectedDate) return interviews;
  return interviews.filter(item => localDateKey(item.date) === selectedDate);
}
