import { isoDayOf } from '../model/row-fields';

/** How many minutes a clock on the wall is ahead of UTC at an instant; injected, as the clock is. */
export type ZoneOffset = (at: Date) => number;

export const MS_PER_MINUTE = 60_000;

/** An instant moved so that its UTC reads as the clock on the wall that is `zone` ahead. */
export const onTheWall = (at: Date, zone: ZoneOffset): Date =>
  new Date(at.getTime() + zone(at) * MS_PER_MINUTE);

/** The day of the calendar it is at `at` where the clock on the wall is `zone` ahead (requirements 7.1). */
export const localDayOf = (at: Date, zone: ZoneOffset): string =>
  isoDayOf(onTheWall(at, zone).toISOString());
