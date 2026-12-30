import { ROW_CHANGE_OP } from '@setvik/shared/commands';
import { TABLE_NAME, type TableName, type TableOp } from '@setvik/shared/model';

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
