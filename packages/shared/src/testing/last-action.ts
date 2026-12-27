import { snakeOf } from '../model/table-shape/column-case';
import type { Workout } from '../model/workout';

const FIELD = 'lastActionAt' satisfies keyof Workout;
/** The names of the last action of a workout: of the row schema, and of the column of the phone. */
const LAST_ACTION: ReadonlySet<string> = new Set([FIELD, snakeOf(FIELD)]);

/**
 * Rows, or anything made of them, without the last action of a workout: a gesture and its «Отменить» both are one,
 * so all else is as it was and that is not (requirements 5.8).
 */
export const besideLastAction = (rows: unknown): unknown =>
  JSON.parse(
    JSON.stringify(rows, (key, value: unknown) => (LAST_ACTION.has(key) ? undefined : value)),
  );
