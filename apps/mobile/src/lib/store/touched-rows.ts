import { ROW_CHANGE_OP, type RowChange } from '@setvik/shared/commands';
import { isRunning, TABLE_NAME, type TableName, type TableOp } from '@setvik/shared/model';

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

/**
 * Whether a workout of the history may be another one now, or a new one. One that only comes in and runs changes none of
 * them: it begins, or a cancelled one is back.
 */
export const touchesHistory = (changes: readonly RowChange[]): boolean =>
  changes.some(
    (change) =>
      change.table === TABLE_NAME.Workouts &&
      change.op !== ROW_CHANGE_OP.Update &&
      !(change.op === ROW_CHANGE_OP.Insert && isRunning(change.row)),
  );
