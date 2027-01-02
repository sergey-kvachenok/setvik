import { isoDayOf } from '../model/row-fields';

/** How many minutes a clock on the wall is ahead of UTC at an instant; injected, as the clock is. */
export type ZoneOffset = (at: Date) => number;

export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
export const DAYS_PER_WEEK = 7;

/** An instant moved so that its UTC reads as the clock on the wall that is `zone` ahead. */
export const onTheWall = (at: Date, zone: ZoneOffset): Date =>
  new Date(at.getTime() + zone(at) * MS_PER_MINUTE);

/** The day of the calendar it is at `at` where the clock on the wall is `zone` ahead (requirements 7.1). */
export const localDayOf = (at: Date, zone: ZoneOffset): string =>
  isoDayOf(onTheWall(at, zone).toISOString());

/** How many days of the calendar `to` is after `from`, both YYYY-MM-DD: 1 for the day after, however late or early. */
export const daysBetween = (from: string, to: string): number =>
  (Date.parse(to) - Date.parse(from)) / MS_PER_DAY;
