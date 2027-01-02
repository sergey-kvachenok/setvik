import { isoDayOf } from '../model/row-fields';
import { monthOf } from './history';
import { DAYS_PER_WEEK, MS_PER_DAY } from './local-day';

// The calendar of «История» (requirements 7.1). A day is YYYY-MM-DD and a month YYYY-MM, as the workouts have them, so
// no clock and no zone is asked; a week begins on Monday.

/** The day of the calendar that is `days` after another; before it with a negative number. */
export const dayAfter = (localDay: string, days: number): string =>
  isoDayOf(new Date(Date.parse(localDay) + days * MS_PER_DAY).toISOString());

/** The first day of a month. */
export const firstDayOf = (month: string): string => `${month}-01`;

/** Longer than every month, and shorter than two. */
const INTO_NEXT_MONTH = 31;
export const monthBefore = (month: string): string => monthOf(dayAfter(firstDayOf(month), -1));
export const monthAfter = (month: string): string =>
  monthOf(dayAfter(firstDayOf(month), INTO_NEXT_MONTH));

/** The place of a day in its week: 0 is Monday, 6 is Sunday. */
export const weekdayOf = (localDay: string): number =>
  (new Date(Date.parse(localDay)).getUTCDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK;

/** The Monday of the week a day is in, by which weeks are told apart. */
export const mondayOf = (localDay: string): string => dayAfter(localDay, -weekdayOf(localDay));

export type CalendarWeek = {
  readonly monday: string;
  /** From Monday to Sunday; null: it is a day of another month. */
  readonly days: readonly (string | null)[];
};

/** The weeks a month has days in, the earliest first. */
export const weeksOf = (month: string): readonly CalendarWeek[] => {
  const weekFrom = (monday: string): CalendarWeek => ({
    monday,
    days: Array.from({ length: DAYS_PER_WEEK }, (_, at) => dayAfter(monday, at)).map((day) =>
      monthOf(day) === month ? day : null,
    ),
  });
  const weeks: CalendarWeek[] = [];
  const end = firstDayOf(monthAfter(month));
  for (
    let monday = mondayOf(firstDayOf(month));
    monday < end;
    monday = dayAfter(monday, DAYS_PER_WEEK)
  ) {
    weeks.push(weekFrom(monday));
  }
  return weeks;
};
