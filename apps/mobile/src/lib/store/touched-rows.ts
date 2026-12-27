import { ROW_CHANGE_OP, type StoredRow } from '@tally/shared/commands';
import { type RunningWorkout, TABLE_NAME, type TableName, type TableOp } from '@tally/shared/model';

// The rows a local apply wrote: what a point update of the store reads back.

type RowRef = { readonly table: TableName; readonly id: string };
export type TouchedRow = RowRef & {
  /** The fields that were written, of a row that was there: nothing else of it changed. */
  readonly patch?: StoredRow;
};
type Change = RowRef & { readonly op: TableOp<TableName>; readonly patch?: StoredRow };

/** One text per row, for a map of rows of several tables. */
export const rowKeyOf = ({ table, id }: RowRef): string => `${table}:${id}`;

/** The distinct rows of an apply's changes, in first-touch order. */
export const touchedRowsOf = (changes: readonly Change[]): readonly TouchedRow[] => {
  const rows = new Map<string, TouchedRow>();
  for (const change of changes) {
    const { table, id } = change;
    const known = rows.get(rowKeyOf(change));
    const isPatch =
      change.op === ROW_CHANGE_OP.Update && (known === undefined || known.patch !== undefined);
    rows.set(rowKeyOf(change), {
      table,
      id,
      ...(isPatch ? { patch: { ...known?.patch, ...change.patch } } : {}),
    });
  }
  return [...rows.values()];
};

const isOfWorkouts = ({ table }: RowRef): boolean => table === TABLE_NAME.Workouts;

/** Whether a workout itself was written: one began, ended, came back or went. */
export const touchesWorkout = (rows: readonly TouchedRow[]): boolean =>
  rows.some((row) => isOfWorkouts(row) && row.patch === undefined);

/** The running workout after a gesture in it, which writes its last action (requirements 5.8); read from no table. */
export const patchedWorkout = (
  workout: RunningWorkout | null,
  rows: readonly TouchedRow[],
): RunningWorkout | null => {
  const patch = rows.find((row) => isOfWorkouts(row) && row.id === workout?.id)?.patch;
  return workout === null || patch === undefined ? workout : { ...workout, ...patch };
};
