import { columnNamesOf, FINISHED, ROW_SCHEMAS, snakeOf, TABLE_NAME } from '@setvik/shared/model';
import {
  type Days,
  DONE_SET,
  HISTORY_ORDER,
  type HistoryPlace,
  type HistorySpan,
  WORKOUT_SUMMARY,
  type SummaryCard,
  type SummaryWorkout,
  TIMED_WORKOUT,
  type TimedWorkout,
  WORKING_SET,
  type WorkoutSummary,
  workoutSummaryOf,
} from '@setvik/shared/workout';

import type { LocalDb, SqlRow, SqlValue } from './local-db';
import { fromSqlRow, toSqlValue } from './row-mapper';
import { chunked, sqlList } from './sql-list';
import { primaryKeyOf } from './table-schemas';

// «История» over the phone's SQLite (requirements 7.1): the finished workouts as they stand in the calendar and in the
// list, in as many statements whatever their number. The workouts are found first, then the cards of those alone.

const { Workouts, WorkoutExercises, WorkoutSets } = TABLE_NAME;
const { [FINISHED.field]: STATE, localDay: LOCAL_DAY } = columnNamesOf(ROW_SCHEMAS.workouts);
const { workoutId: WORKOUT_ID } = columnNamesOf(ROW_SCHEMAS.workout_exercises);
const { workoutExerciseId: CARD_ID } = columnNamesOf(ROW_SCHEMAS.workout_sets);

const DONE_WORKING_SET = [WORKING_SET, DONE_SET];
/** Of a row called "set": that it is a working set and done; its values are DONE_WORKING_VALUES. */
export const IS_DONE_WORKING_SET = DONE_WORKING_SET.map(
  ({ field }) => `"set".${snakeOf(field)} = ?`,
).join(' AND ');
export const DONE_WORKING_VALUES = DONE_WORKING_SET.map(({ is }) => toSqlValue(is));

const columnsOf = (fields: readonly string[]): string => fields.map(snakeOf).join(', ');
const PLACE = columnsOf(HISTORY_ORDER);
const LATER_FIRST = HISTORY_ORDER.map((field) => `${snakeOf(field)} DESC`).join(', ');
/** The field of SummaryCard that no column holds. */
const DONE_SETS = 'doneSets' satisfies keyof SummaryCard;

/** The cards of the workouts, each with the number of its done working sets, by the workout. */
const cardsOf = (
  db: LocalDb,
  workoutIds: readonly string[],
): ReadonlyMap<string, readonly SummaryCard[]> => {
  const cards = new Map<string, SummaryCard[]>();
  for (const ids of chunked(workoutIds)) {
    const rows = db.all(
      `SELECT ${columnsOf(WORKOUT_SUMMARY.card.fields)},
        (SELECT COUNT(*) FROM ${WorkoutSets} AS "set"
          WHERE "set".${CARD_ID} = "card".${primaryKeyOf(WorkoutExercises)} AND ${IS_DONE_WORKING_SET}) AS ${snakeOf(DONE_SETS)}
        FROM ${WorkoutExercises} AS "card" WHERE ${WORKOUT_ID} IN (${sqlList(ids)})`,
      [...DONE_WORKING_VALUES, ...ids],
    );
    for (const row of rows) {
      const card = fromSqlRow(WorkoutExercises, row) as unknown as SummaryCard;
      const ofWorkout = cards.get(card.workoutId);
      if (ofWorkout === undefined) cards.set(card.workoutId, [card]);
      else ofWorkout.push(card);
    }
  }
  return cards;
};

/** That a workout is of the days from one to another, both included. */
const OF_DAYS = `AND ${LOCAL_DAY} BETWEEN ? AND ?`;

/** The finished workouts that `rest` of a query leaves, the later first. */
const summariesOf = (
  db: LocalDb,
  rest: { readonly and?: string; readonly limit?: string },
  values: readonly SqlValue[],
): readonly WorkoutSummary[] => {
  const { and = '', limit = '' } = rest;
  const rows: readonly SqlRow[] = db.all(
    `SELECT ${columnsOf(WORKOUT_SUMMARY.workout.fields)} FROM ${Workouts}
      WHERE ${STATE} = ? ${and} ORDER BY ${LATER_FIRST} ${limit}`,
    [FINISHED.is, ...values],
  );
  const workouts = rows.map((row) => fromSqlRow(Workouts, row) as unknown as SummaryWorkout);
  const cards = cardsOf(
    db,
    workouts.map(({ id }) => id),
  );
  return workouts.map((workout) => workoutSummaryOf(workout, cards.get(workout.id) ?? []));
};

export const workoutsOfDays = (
  db: LocalDb,
  first: string,
  last: string,
): readonly WorkoutSummary[] => summariesOf(db, { and: OF_DAYS }, [first, last]);

/** Of each only what its duration is made of: that and the average have one owner (durationsOf). */
export const timedWorkouts = (db: LocalDb, days: Days | null): readonly TimedWorkout[] =>
  db
    .all(
      `SELECT ${columnsOf(TIMED_WORKOUT.fields)} FROM ${TIMED_WORKOUT.table}
        WHERE ${STATE} = ? ${days === null ? '' : OF_DAYS}`,
      [FINISHED.is, ...(days === null ? [] : [days.first, days.last])],
    )
    .map((row) => fromSqlRow(TIMED_WORKOUT.table, row) as unknown as TimedWorkout);

/** By the place of the last one that was read and not by a number, so one that went since leaves no other out. */
export const workoutsAfter = (
  db: LocalDb,
  place: HistoryPlace | null,
  limit: number,
): readonly WorkoutSummary[] =>
  place === null
    ? summariesOf(db, { limit: 'LIMIT ?' }, [limit])
    : summariesOf(db, { and: `AND (${PLACE}) < (${sqlList(HISTORY_ORDER)})`, limit: 'LIMIT ?' }, [
        ...HISTORY_ORDER.map((field) => place[field]),
        limit,
      ]);

export const historySpan = (db: LocalDb): HistorySpan => {
  const [row] = db.all(
    `SELECT COUNT(*) AS count, MIN(${LOCAL_DAY}) AS first FROM ${Workouts} WHERE ${STATE} = ?`,
    [FINISHED.is],
  );
  const first = row?.first ?? null;
  return { count: Number(row?.count ?? 0), firstDay: first === null ? null : String(first) };
};
