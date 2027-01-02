import type { ReadModel, TableRow } from '@setvik/shared/commands';
import { inPlaceOrder } from '@setvik/shared/exercise';
import type { TABLE_NAME, TableName } from '@setvik/shared/model';

import type { IdLists } from './app-state';
import { patchRows, type RowsById } from './stable-rows';
import type { TouchedRow } from './touched-rows';

// What every slice of rows is made with. The full projection and the point updates differ only in which
// rows they read again.

/** The tables the store holds by the ids of their rows; the others have one row each. */
type ListedTable = Exclude<
  TableName,
  typeof TABLE_NAME.UserSettings | typeof TABLE_NAME.CurrentTimer | typeof TABLE_NAME.EndedRest
>;

/** `rows` in place of `known`; what did not change keeps its object. */
export const readWhole = <T extends { readonly id: string }>(
  known: RowsById<T>,
  rows: readonly T[],
): RowsById<T> => patchRows(known, [...Object.keys(known), ...rows.map(({ id }) => id)], rows);

/**
 * `known` once the touched rows of the table, or all of them, were read again in one statement; of those read again only
 * the ones the slice `holds`.
 */
export const readAgain = <T extends ListedTable>(
  model: ReadModel,
  table: T,
  known: RowsById<TableRow[T]>,
  touched: readonly TouchedRow[] | undefined,
  holds: (row: TableRow[T]) => boolean = () => true,
): RowsById<TableRow[T]> => {
  if (touched === undefined) return readWhole(known, model.rows(table));
  const ids = touched.filter((row) => row.table === table).map(({ id }) => id);
  return ids.length === 0 ? known : patchRows(known, ids, model.rows(table, ids).filter(holds));
};

type AnyPlaced = { readonly id: string; readonly position: number | null };
/** Rows with a place by id, and per parent the ids of its rows. */
type PlacedSlices<S> = { readonly rows: RowsById<S>; readonly ids: IdLists };

/**
 * `rows` with the ids of each parent's in their order, but for those whose `parentOf` is null; an unchanged
 * list keeps its object.
 */
export const withIds = <S extends AnyPlaced>(
  rows: RowsById<S>,
  parentOf: (row: S) => string | null,
  previous: PlacedSlices<S>,
): PlacedSlices<S> => {
  if (rows === previous.rows) return previous;
  const lists = new Map<string, string[]>();
  for (const row of Object.values(rows).sort(inPlaceOrder)) {
    const parent = parentOf(row);
    if (parent === null) continue;
    const list = lists.get(parent);
    if (list === undefined) lists.set(parent, [row.id]);
    else list.push(row.id);
  }
  const ids = [...lists].map(([parent, list]) => {
    const known = previous.ids[parent];
    return [parent, known?.join() === list.join() ? known : list] as const;
  });
  return { rows, ids: Object.fromEntries(ids) };
};
