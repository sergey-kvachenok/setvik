import { dayAfter } from './calendar';
import { yearOf } from './history';

// The period of «Прогресс» (requirements 7.1): which days it has on a day, and which the same period just before it. A day is
// YYYY-MM-DD, as in the calendar, so no clock and no zone is asked.

/** In the order they are offered. */
export const PERIOD = {
  Month: 'month',
  Year: 'year',
  CalendarYear: 'calendar_year',
  AllTime: 'all_time',
} as const;
export type PeriodKind = (typeof PERIOD)[keyof typeof PERIOD];

/** `year` of a calendar year: null is the one it is now, in the next year too. */
export type Period =
  | { readonly kind: Exclude<PeriodKind, typeof PERIOD.CalendarYear> }
  | { readonly kind: typeof PERIOD.CalendarYear; readonly year: number | null };

export const DEFAULT_PERIOD: Period = { kind: PERIOD.Year };

/** From the first of them to the last, both included. */
export type Days = { readonly first: string; readonly last: string };

/** How many days the periods have that end today. */
const LAST_DAYS = { [PERIOD.Month]: 30, [PERIOD.Year]: 365 } as const;

const daysUntil = (last: string, count: number): Days => ({
  first: dayAfter(last, 1 - count),
  last,
});

const daysOfYear = (year: number): Days => ({
  first: `${String(year)}-01-01`,
  last: `${String(year)}-12-31`,
});

/** The calendar year a period names: the chosen one, and while another period is chosen the one it is now. */
export const calendarYearOf = (period: Period, today: string): number =>
  (period.kind === PERIOD.CalendarYear ? period.year : null) ?? yearOf(today);

/** The days of a period; null: every day there is. */
export const daysOfPeriod = (period: Period, today: string): Days | null => {
  if (period.kind === PERIOD.AllTime) return null;
  return period.kind === PERIOD.CalendarYear
    ? daysOfYear(calendarYearOf(period, today))
    : daysUntil(today, LAST_DAYS[period.kind]);
};

/** The days of the same period just before it; null: there is none before all time. */
export const daysBeforePeriod = (period: Period, today: string): Days | null => {
  if (period.kind === PERIOD.AllTime) return null;
  return period.kind === PERIOD.CalendarYear
    ? daysOfYear(calendarYearOf(period, today) - 1)
    : daysUntil(dayAfter(today, -LAST_DAYS[period.kind]), LAST_DAYS[period.kind]);
};
