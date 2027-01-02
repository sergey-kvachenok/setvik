import { daysBetween } from '@setvik/shared/workout';

/**
 * Where each workout stands on a line of days, counted from the first one: at its day, and those of one day in equal steps before
 * the next, so that no two are on one spot. `localDays` are the days of the workouts, the earliest first.
 */
export const placesByDay = (localDays: readonly string[]): readonly number[] => {
  const ofDay = new Map<string, number>();
  for (const day of localDays) ofDay.set(day, (ofDay.get(day) ?? 0) + 1);
  const passed = new Map<string, number>();
  const [first = ''] = localDays;
  return localDays.map((day) => {
    const before = passed.get(day) ?? 0;
    passed.set(day, before + 1);
    return daysBetween(first, day) + before / (ofDay.get(day) ?? 1);
  });
};
