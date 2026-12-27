import type { LocalDb, SqlValue } from './local-db';

/** Writes `values`, by column, into the row of `table` whose column `key` holds `id`; without such a row nothing. */
export const updateRow = (
  db: LocalDb,
  table: string,
  [key, id]: readonly [string, string],
  values: Readonly<Record<string, SqlValue>>,
): void => {
  const columns = Object.keys(values);
  if (columns.length === 0) return;
  db.run(`UPDATE ${table} SET ${columns.map((c) => `${c} = ?`).join(', ')} WHERE ${key} = ?`, [
    ...columns.map((c) => values[c] ?? null),
    id,
  ]);
};
