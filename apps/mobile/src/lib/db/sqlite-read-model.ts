import type { ReadModel, TableRow } from '@setvik/shared/commands';
import { inPlaceOrder } from '@setvik/shared/exercise';
import {
  catalogExerciseRowShape,
  columnNamesOf,
  type ExerciseType,
  FINISHED,
  type GivenValues,
  NAMED_EXERCISE_FIELDS,
  ROW_SCHEMAS,
  RUNNING,
  ONLY_ROW,
  snakeOf,
  TABLE_NAME,
  type ProgramExercise,
  type RunningWorkout,
  type TableName,
} from '@setvik/shared/model';
import {
  type DatedSet,
  type DayInProgram,
  DIFFERENT_SET,
  PAST_SET,
  type PastSet,
} from '@setvik/shared/workout';
import { z } from 'zod';

import { readCatalogEntries } from './catalog-store';
import type { LocalDb, SqlRow, SqlValue } from './local-db';
import {
  DONE_WORKING_VALUES,
  historySpan,
  IS_DONE_WORKING_SET,
  timedWorkouts,
  workoutsAfter,
  workoutsOfDays,
} from './read-history';
import { fromSqlRow, withBooleans } from './row-mapper';
import { whereSql } from './schema/ddl';
import { chunked, sqlList } from './sql-list';
import { primaryKeyOf } from './table-schemas';
import { readStoredRows } from './write-row-changes';

// The shared ReadModel over the phone's SQLite: what dispatch gives the pure appliers and what
// the store projects. Synchronous, read-only; rows come back in row-schema (camelCase) shape.

/** The row of `table` whose key is `id`, or null. */
const oneOf = <T extends TableName>(db: LocalDb, table: T, id: SqlValue): TableRow[T] | null => {
  const row = db.all(`SELECT * FROM ${table} WHERE ${primaryKeyOf(table)} = ? LIMIT 1`, [id])[0];
  return row === undefined ? null : (fromSqlRow(table, row) as unknown as TableRow[T]);
};

type PlacedTable =
  | typeof TABLE_NAME.ExerciseSets
  | typeof TABLE_NAME.ExerciseEditSets
  | typeof TABLE_NAME.ProgramWorkouts
  | typeof TABLE_NAME.ProgramExercises
  | typeof TABLE_NAME.ProgramExerciseSets
  | typeof TABLE_NAME.WorkoutExercises
  | typeof TABLE_NAME.WorkoutSets;

/** The rows of a table with places whose column `parent` holds one of `ids`, in their order. */
const placedOf = <T extends PlacedTable>(
  db: LocalDb,
  table: T,
  parent: string,
  ...ids: readonly string[]
): readonly TableRow[T][] =>
  chunked(ids)
    .flatMap((piece) =>
      db.all(`SELECT * FROM ${table} WHERE ${parent} IN (${sqlList(piece)})`, piece),
    )
    .map((row) => fromSqlRow(table, row) as unknown as TableRow[T])
    .sort(inPlaceOrder);

const { exerciseId: EXERCISE_ID } = columnNamesOf(ROW_SCHEMAS.exercise_sets);
const { editsId: EDITS_ID } = columnNamesOf(ROW_SCHEMAS.exercise_edit_sets);
const { programId: PROGRAM_ID } = columnNamesOf(ROW_SCHEMAS.program_workouts);
const { programWorkoutId: PROGRAM_WORKOUT_ID } = columnNamesOf(ROW_SCHEMAS.program_exercises);
const { programExerciseId: PROGRAM_EXERCISE_ID } = columnNamesOf(ROW_SCHEMAS.program_exercise_sets);
const { workoutId: WORKOUT_ID, type: CARD_TYPE } = columnNamesOf(ROW_SCHEMAS.workout_exercises);
const { workoutExerciseId: WORKOUT_EXERCISE_ID } = columnNamesOf(ROW_SCHEMAS.workout_sets);
const {
  [RUNNING.field]: STATE,
  programWorkoutId: STARTED_FROM,
  localDay: LOCAL_DAY,
} = columnNamesOf(ROW_SCHEMAS.workouts);
const WHERE_RUNNING = whereSql({ column: STATE, is: RUNNING.is });
const { exerciseSlug: EXERCISE_SLUG } = columnNamesOf(z.object(catalogExerciseRowShape));

const NAMED_EXERCISE_COLUMNS = NAMED_EXERCISE_FIELDS.map(snakeOf);

/** Of a row that names an exercise in one of `columns`: that it is the one of `key`, or one of the `keys`. */
const whereOneHolds = (columns: readonly string[], ...keys: readonly string[]) => ({
  where: columns.map((column) => `${column} IN (${sqlList(keys)})`).join(' OR '),
  values: columns.flatMap(() => keys),
});

type ExerciseTable = typeof TABLE_NAME.ExerciseEdits | typeof TABLE_NAME.ArchivedExercises;

/** The user's row about an exercise, found by one of `columns`: their unique indexes refuse another. */
const aboutExercise = <T extends ExerciseTable>(
  db: LocalDb,
  table: T,
  key: string,
  ...columns: readonly string[]
): TableRow[T] | null => {
  const { where, values } = whereOneHolds(columns, key);
  const [row] = db.all(`SELECT * FROM ${table} WHERE ${where}`, values);
  return row === undefined ? null : (fromSqlRow(table, row) as unknown as TableRow[T]);
};

/** The rows of the programs about an exercise, found by the indexes of both of the columns that name one. */
const placesInPrograms = (db: LocalDb, key: string): readonly ProgramExercise[] => {
  const { where, values } = whereOneHolds(NAMED_EXERCISE_COLUMNS, key);
  const table = TABLE_NAME.ProgramExercises;
  return db
    .all(`SELECT * FROM ${table} WHERE ${where}`, values)
    .map((row) => fromSqlRow(table, row) as unknown as ProgramExercise);
};

/** The running workout: the table's partial unique index refuses another. */
const runningWorkout = (db: LocalDb): RunningWorkout | null => {
  const [row] = db.all(`SELECT * FROM ${TABLE_NAME.Workouts} ${WHERE_RUNNING}`);
  return row === undefined
    ? null
    : (fromSqlRow(TABLE_NAME.Workouts, row) as unknown as RunningWorkout);
};

/** Asks of the exercise's own cards, each by the key of its workout; no row of the history is read out. */
const countFinishedWorkouts = (db: LocalDb, key: string): number => {
  const { Workouts, WorkoutExercises } = TABLE_NAME;
  const { where, values } = whereOneHolds(NAMED_EXERCISE_COLUMNS, key);
  const [row] = db.all(
    `SELECT COUNT(DISTINCT ${WORKOUT_ID}) AS count FROM ${WorkoutExercises} WHERE (${where})
      AND EXISTS (SELECT 1 FROM ${Workouts} WHERE ${primaryKeyOf(Workouts)} = ${WORKOUT_ID} AND ${STATE} = ?)`,
    [...values, FINISHED.is],
  );
  return Number(row?.count ?? 0);
};

/** The parts of a past set, each with its fields and the names the query gives them: set_position. */
const PAST_PARTS = Object.entries(PAST_SET).map(([part, { table, fields }]) => ({
  part,
  schema: ROW_SCHEMAS[table],
  columns: fields.map((field) => ({ field, name: `${part}_${field}` })),
}));
const PAST_COLUMNS = PAST_PARTS.flatMap(({ part, columns }) =>
  columns.map(({ field, name }) => `"${part}".${snakeOf(field)} AS ${name}`),
).join(', ');

const pastSetOf = (row: SqlRow): PastSet =>
  Object.fromEntries(
    PAST_PARTS.map(({ part, schema, columns }) => [
      part,
      withBooleans(
        schema,
        Object.fromEntries(columns.map(({ field, name }) => [field, row[name] ?? null])),
      ),
    ]),
  ) as unknown as PastSet;

/** The sets of the finished workouts `where` names; no other row of the history is read. */
const pastSetsWhere = (
  db: LocalDb,
  { where, values }: ReturnType<typeof whereOneHolds>,
): readonly PastSet[] => {
  const { workout, card, set } = PAST_SET;
  return db
    .all(
      `SELECT ${PAST_COLUMNS} FROM ${card.table} AS "card"
        JOIN ${workout.table} AS "workout" ON "workout".${primaryKeyOf(workout.table)} = "card".${WORKOUT_ID}
        JOIN ${set.table} AS "set" ON "set".${WORKOUT_EXERCISE_ID} = "card".${primaryKeyOf(card.table)}
        WHERE (${where}) AND "workout".${STATE} = ?`,
      [...values, FINISHED.is],
    )
    .map(pastSetOf);
};

const DIFFERENT_COLUMNS = Object.entries(DIFFERENT_SET).flatMap(([part, { fields }]) =>
  fields.map((field) => ({ field, column: `"${part}".${snakeOf(field)}` })),
);

/**
 * Each different done working set of an exercise, with the last day of it: a long history is a few hundred of them. Which is
 * the strongest is not asked here, it has one owner (strongestDated).
 */
const differentSets = (db: LocalDb, key: string, type: ExerciseType): readonly DatedSet[] => {
  const { workout } = PAST_SET;
  const { card, set } = DIFFERENT_SET;
  const { where, values } = whereOneHolds(NAMED_EXERCISE_COLUMNS, key);
  return db
    .all(
      `SELECT ${DIFFERENT_COLUMNS.map(({ field, column }) => `${column} AS "${field}"`).join(', ')},
        MAX("workout".${LOCAL_DAY}) AS day FROM ${card.table} AS "card"
        JOIN ${workout.table} AS "workout" ON "workout".${primaryKeyOf(workout.table)} = "card".${WORKOUT_ID}
        JOIN ${set.table} AS "set" ON "set".${WORKOUT_EXERCISE_ID} = "card".${primaryKeyOf(card.table)}
        WHERE (${where}) AND "card".${CARD_TYPE} = ? AND "workout".${STATE} = ?
          AND ${IS_DONE_WORKING_SET}
        GROUP BY ${DIFFERENT_COLUMNS.map(({ column }) => column).join(', ')}`,
      [...values, type, FINISHED.is, ...DONE_WORKING_VALUES],
    )
    .map(({ day, ...set }) => ({ localDay: String(day), set: set as unknown as GivenValues }));
};

/** The days of the finished workouts that were started from these; which is the last is said by lastDaysOf. */
const daysInProgram = (
  db: LocalDb,
  programWorkoutIds: readonly string[],
): readonly DayInProgram[] =>
  chunked(programWorkoutIds)
    .flatMap((piece) =>
      db.all(
        `SELECT DISTINCT ${STARTED_FROM} AS id, ${LOCAL_DAY} AS day FROM ${TABLE_NAME.Workouts}
          WHERE ${STARTED_FROM} IN (${sqlList(piece)}) AND ${STATE} = ?`,
        [...piece, FINISHED.is],
      ),
    )
    .map(({ id, day }) => ({ programWorkoutId: String(id), localDay: String(day) }));

export const createSqliteReadModel = (db: LocalDb): ReadModel => ({
  getSettings: () => oneOf(db, TABLE_NAME.UserSettings, ONLY_ROW.Phone),
  getExercise: (id) => oneOf(db, TABLE_NAME.Exercises, id),
  getExerciseSets: (exerciseId) => placedOf(db, TABLE_NAME.ExerciseSets, EXERCISE_ID, exerciseId),
  getCatalogEntry: (slug) => readCatalogEntries(db, [slug])[0] ?? null,
  getCatalogEntries: (slugs) => readCatalogEntries(db, slugs),
  getExerciseEdits: (exerciseSlug) =>
    aboutExercise(db, TABLE_NAME.ExerciseEdits, exerciseSlug, EXERCISE_SLUG),
  getExerciseEditSets: (editsId) => placedOf(db, TABLE_NAME.ExerciseEditSets, EDITS_ID, editsId),
  getArchivedExercise: (key) =>
    aboutExercise(db, TABLE_NAME.ArchivedExercises, key, ...NAMED_EXERCISE_COLUMNS),
  getProgramWorkouts: (programId) =>
    placedOf(db, TABLE_NAME.ProgramWorkouts, PROGRAM_ID, programId),
  getProgramExercises: (workoutIds) =>
    placedOf(db, TABLE_NAME.ProgramExercises, PROGRAM_WORKOUT_ID, ...workoutIds),
  getPlacesInPrograms: (key) => placesInPrograms(db, key),
  getProgramExerciseSets: (rowIds) =>
    placedOf(db, TABLE_NAME.ProgramExerciseSets, PROGRAM_EXERCISE_ID, ...rowIds),
  getWorkout: (id) => oneOf(db, TABLE_NAME.Workouts, id),
  getRunningWorkout: () => runningWorkout(db),
  countFinishedWorkouts: (key) => countFinishedWorkouts(db, key),
  // The cards of the exercises are found first, then the workout and the sets of each.
  getPastSets: (keys) =>
    chunked(keys).flatMap((piece) =>
      pastSetsWhere(db, whereOneHolds(NAMED_EXERCISE_COLUMNS, ...piece)),
    ),
  getDifferentSets: (key, type) => differentSets(db, key, type),
  // The workouts first, then the cards of each and their sets.
  getPastSetsOfProgramWorkout: (id) => pastSetsWhere(db, whereOneHolds([STARTED_FROM], id)),
  getDaysOfProgramWorkouts: (ids) => daysInProgram(db, ids),
  getHistorySpan: () => historySpan(db),
  getWorkoutsOfDays: (first, last) => workoutsOfDays(db, first, last),
  getTimedWorkouts: (days) => timedWorkouts(db, days),
  getWorkoutsAfter: (place, limit) => workoutsAfter(db, place, limit),
  getWorkoutExercise: (id) => oneOf(db, TABLE_NAME.WorkoutExercises, id),
  getWorkoutExercises: (workoutId) =>
    placedOf(db, TABLE_NAME.WorkoutExercises, WORKOUT_ID, workoutId),
  getCurrentTimer: () => oneOf(db, TABLE_NAME.CurrentTimer, ONLY_ROW.Phone),
  getEndedRest: () => oneOf(db, TABLE_NAME.EndedRest, ONLY_ROW.Phone),
  getWorkoutSet: (id) => oneOf(db, TABLE_NAME.WorkoutSets, id),
  getWorkoutSets: (cardIds) =>
    placedOf(db, TABLE_NAME.WorkoutSets, WORKOUT_EXERCISE_ID, ...cardIds),
  rows: <T extends TableName>(table: T, ids?: readonly string[]) =>
    [...readStoredRows(db, table, ids).values()] as unknown as TableRow[T][],
});
