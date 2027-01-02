import { weekdayOf } from '../workout/calendar';
import { yearOf } from '../workout/history';
import type { MessageRef } from './format';
import { MESSAGE_KEY, type MessageKey } from './keys';

/** The months: the short name, as it stands beside a day, and the one of a month by itself. */
const MONTHS: readonly { readonly short: MessageKey; readonly name: MessageKey }[] = [
  { short: MESSAGE_KEY.MonthJan, name: MESSAGE_KEY.MonthNameJan },
  { short: MESSAGE_KEY.MonthFeb, name: MESSAGE_KEY.MonthNameFeb },
  { short: MESSAGE_KEY.MonthMar, name: MESSAGE_KEY.MonthNameMar },
  { short: MESSAGE_KEY.MonthApr, name: MESSAGE_KEY.MonthNameApr },
  { short: MESSAGE_KEY.MonthMay, name: MESSAGE_KEY.MonthNameMay },
  { short: MESSAGE_KEY.MonthJun, name: MESSAGE_KEY.MonthNameJun },
  { short: MESSAGE_KEY.MonthJul, name: MESSAGE_KEY.MonthNameJul },
  { short: MESSAGE_KEY.MonthAug, name: MESSAGE_KEY.MonthNameAug },
  { short: MESSAGE_KEY.MonthSep, name: MESSAGE_KEY.MonthNameSep },
  { short: MESSAGE_KEY.MonthOct, name: MESSAGE_KEY.MonthNameOct },
  { short: MESSAGE_KEY.MonthNov, name: MESSAGE_KEY.MonthNameNov },
  { short: MESSAGE_KEY.MonthDec, name: MESSAGE_KEY.MonthNameDec },
];

/** «пн … вс», from Monday to Sunday (weekdayOf). */
export const WEEKDAYS: readonly MessageKey[] = [
  MESSAGE_KEY.WeekdayMon,
  MESSAGE_KEY.WeekdayTue,
  MESSAGE_KEY.WeekdayWed,
  MESSAGE_KEY.WeekdayThu,
  MESSAGE_KEY.WeekdayFri,
  MESSAGE_KEY.WeekdaySat,
  MESSAGE_KEY.WeekdaySun,
];

/** The year and the month of a day (YYYY-MM-DD) or of a month (YYYY-MM). */
const inYear = (date: string) => {
  const [, month] = date.split('-').map(Number);
  const names = month === undefined ? undefined : MONTHS[month - 1];
  // A stored day always is one (`localDaySchema`).
  if (names === undefined) throw new Error(`not a day: ${date}`);
  return { year: yearOf(date), names };
};

/** Whether two of them are in one year: then the year is not written (requirements 7 «Год»). */
const isSameYear = (one: string, other: string): boolean => yearOf(one) === yearOf(other);

/** The number of a day in its month. */
export const dayOfMonth = (localDay: string): number => Number(localDay.slice('YYYY-MM-'.length));

/**
 * A day of the calendar (YYYY-MM-DD) in a line: «1 дек», and of another year than `today`, «5 ноя 2025»
 * (requirements 7 «Год»). Both are days where the user was, so no zone is asked.
 */
export const dayMessage = (localDay: string, today: string): MessageRef => {
  const { year, names } = inYear(localDay);
  const inMonth = { day: dayOfMonth(localDay), month: { key: names.short } };
  return isSameYear(localDay, today)
    ? { key: MESSAGE_KEY.DayOfThisYear, params: inMonth }
    : { key: MESSAGE_KEY.DayOfYear, params: { ...inMonth, year } };
};

/** «пн». */
export const weekdayMessage = (localDay: string): MessageRef => {
  const key = WEEKDAYS[weekdayOf(localDay)];
  if (key === undefined) throw new Error(`not a day: ${localDay}`);
  return { key };
};

/** «7 дек, пн», with the year as `dayMessage` has it. */
export const dayAndWeekdayMessage = (localDay: string, today: string): MessageRef => ({
  key: MESSAGE_KEY.DayAndWeekday,
  params: { day: dayMessage(localDay, today), weekday: weekdayMessage(localDay) },
});

/** A month (YYYY-MM) as a heading: «Декабрь», and of another year than `today`, «Ноябрь 2025». */
export const monthMessage = (month: string, today: string): MessageRef => {
  const { year, names } = inYear(month);
  const name = { key: names.name };
  return isSameYear(month, today)
    ? name
    : { key: MESSAGE_KEY.MonthOfYear, params: { month: name, year } };
};
