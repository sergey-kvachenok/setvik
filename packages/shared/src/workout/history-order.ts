import type { Workout } from '../model/workout';

// The order of the past workouts: what of them says which was later, for the code and for the queries.

/** Days and instants compare as their texts do. */
const compare = (a: string, b: string): number => (a === b ? 0 : a < b ? -1 : 1);

/** The order by `fields`, the first of them that differs; the later goes first. */
const laterFirst =
  <F extends keyof Workout>(...fields: readonly F[]) =>
  (a: Readonly<Record<F, string>>, b: Readonly<Record<F, string>>): number =>
    fields.reduce((order, field) => order || compare(b[field], a[field]), 0);

/** The order of the days things were done on. */
export const laterDayFirst = laterFirst('localDay');

/** Of one day the one that began later. */
export const laterWorkoutFirst = laterFirst('localDay', 'startedAt');

/** What says the place of a workout among all of the history; no two have the same. */
export const HISTORY_ORDER = ['localDay', 'startedAt', 'id'] as const;
export type HistoryPlace = Pick<Workout, (typeof HISTORY_ORDER)[number]>;
export const laterInHistoryFirst = laterFirst(...HISTORY_ORDER);
