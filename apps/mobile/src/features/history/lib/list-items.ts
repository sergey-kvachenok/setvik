import { monthOf, type WorkoutSummary } from '@setvik/shared/workout';

/** What stands in the list of all workouts: a month, and the workouts of it under it. */
export type ListItem =
  | { readonly kind: 'month'; readonly month: string }
  | { readonly kind: 'workout'; readonly workout: WorkoutSummary };

export const keyOfItem = (item: ListItem): string =>
  item.kind === 'month' ? item.month : item.workout.id;

/** The workouts, the later first, each month of them under its name. */
export const listItemsOf = (workouts: readonly WorkoutSummary[]): readonly ListItem[] =>
  workouts.flatMap((workout, at) => {
    const month = monthOf(workout.localDay);
    const before = workouts[at - 1];
    const item: ListItem = { kind: 'workout', workout };
    return before !== undefined && monthOf(before.localDay) === month
      ? [item]
      : [{ kind: 'month', month } as const, item];
  });
