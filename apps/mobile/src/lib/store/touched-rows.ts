import { ROW_CHANGE_OP, type RowChange } from '@setvik/shared/commands';
import { isRunning, TABLE_NAME, type TableName, type TableOp } from '@setvik/shared/model';

import type { AppState } from './app-state';

// The rows a local apply wrote: what a point update of the store reads back.

type RowRef = { readonly table: TableName; readonly id: string };
export type TouchedRow = RowRef & {
  /** The row was there and is still: only some of its fields were written. */
  readonly isUpdated: boolean;
};

/** One text per row, for a map of rows of several tables. */
export const rowKeyOf = ({ table, id }: RowRef): string => `${table}:${id}`;

/** The distinct rows of an apply's changes, in first-touch order. */
export const touchedRowsOf = (
  changes: readonly (RowRef & { readonly op: TableOp<TableName> })[],
): readonly TouchedRow[] => {
  const rows = new Map<string, TouchedRow>();
  for (const change of changes) {
    const { table, id, op } = change;
    const wasUpdated = rows.get(rowKeyOf(change))?.isUpdated ?? true;
    const isUpdated = wasUpdated && op === ROW_CHANGE_OP.Update;
    rows.set(rowKeyOf(change), { table, id, isUpdated });
  }
  return [...rows.values()];
};

/** Whether a workout began, ended, came back or went. */
export const touchesWorkout = (rows: readonly TouchedRow[]): boolean =>
  rows.some(({ table, isUpdated }) => table === TABLE_NAME.Workouts && !isUpdated);

/** What the store holds of the exercises and the sets: those of the running workout, and no others. */
type Held = Pick<AppState, 'workoutExercises' | 'workoutSets'>;

const isHeld = ({ workoutExercises, workoutSets }: Held, { table, id }: RowRef): boolean =>
  (table === TABLE_NAME.WorkoutExercises && workoutExercises[id] !== undefined) ||
  (table === TABLE_NAME.WorkoutSets && workoutSets[id] !== undefined);

/**
 * Whether a workout of the history may be another one now, or a new one. One that only comes in and runs changes none of
 * them: it begins, or a cancelled one is back. An exercise or a set that the store had neither `before` nor has `after` the
 * changes is of none that runs, so a past workout was corrected.
 */
export const touchesHistory = (changes: readonly RowChange[], before: Held, after: Held): boolean =>
  changes.some((change) => {
    if (change.table === TABLE_NAME.Workouts) {
      const isOnlyBegun = change.op === ROW_CHANGE_OP.Insert && isRunning(change.row);
      return change.op !== ROW_CHANGE_OP.Update && !isOnlyBegun;
    }
    const isOfWorkout =
      change.table === TABLE_NAME.WorkoutExercises || change.table === TABLE_NAME.WorkoutSets;
    return isOfWorkout && !isHeld(before, change) && !isHeld(after, change);
  });
