import { isSame, keysOf } from '../../exercise/exercise-parts';
import { type ProgramExercise, programExerciseSchema } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { isCardOfOwn } from '../../workout/entry';
import { blocksOf } from '../../workout/superset';
import { differencesOf, type OwnInProgram } from '../../program/program-exercise';
import { type StoredProgramExercise, storedProgramExerciseOf } from '../payloads/program-exercises';
import type { StoredSet } from '../payloads/stored-sets';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import {
  type Blocks,
  rowsAtPlaces,
  rowsInBlocks,
  supersetsWith,
  withCardsBack,
  withoutCards,
} from './block-changes';
import { openProgramWorkout } from './known-programs';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { isSameSets, setChanges } from './set-changes';

// The exercises of the workouts of programs as blocks (block-changes.ts), and the rows that say where they stand.

/** The exercises of a workout of a program, in their blocks. */
export const programBlocks = (
  model: ReadModel,
  programWorkoutId: string,
): Blocks<ProgramExercise> => blocksOf(model.getProgramExercises([programWorkoutId]));

/** The exercise a command names, among those of its workout. */
export const knownProgramExercise = (
  model: ReadModel,
  id: string,
): Found<{ readonly row: ProgramExercise; readonly blocks: Blocks<ProgramExercise> }> => {
  const [row] = model.rows(TABLE_NAME.ProgramExercises, [id]);
  return row === undefined
    ? refuse(REFUSAL_REASON.ProgramExerciseNotFound)
    : { ok: true, row, blocks: programBlocks(model, row.programWorkoutId) };
};

/** The same, of a program outside the archive (openProgram). */
export const openProgramExercise = (
  model: ReadModel,
  id: string,
): ReturnType<typeof knownProgramExercise> => {
  const found = knownProgramExercise(model, id);
  if (!found.ok) return found;
  const workout = openProgramWorkout(model, found.row.programWorkoutId);
  return workout.ok ? found : workout;
};

/** The same exercise as it is stored, with the sets of its own. */
export const storedProgramExercise = (
  model: ReadModel,
  id: string,
): Found<{
  readonly exercise: StoredProgramExercise;
  readonly blocks: Blocks<ProgramExercise>;
}> => {
  const found = openProgramExercise(model, id);
  if (!found.ok) return found;
  const [exercise] = storedInPrograms(model, [found.row]);
  return exercise === undefined
    ? refuse(REFUSAL_REASON.ProgramExerciseNotFound)
    : { ok: true, exercise, blocks: found.blocks };
};

export const programExercisesWritten = (rows: readonly ProgramExercise[]): readonly RowChange[] =>
  rows.map((row) => upsertRow(TABLE_NAME.ProgramExercises, row));

/** The rows as they are stored, each with the sets of its own: in one statement, whatever their number. */
export const storedInPrograms = (
  model: ReadModel,
  rows: readonly ProgramExercise[],
): readonly StoredProgramExercise[] => {
  const sets = rows.length === 0 ? [] : model.getProgramExerciseSets(rows.map(({ id }) => id));
  return rows.map((row) =>
    storedProgramExerciseOf(
      row,
      sets.filter(({ programExerciseId }) => programExerciseId === row.id),
    ),
  );
};

/** New rows, each with the sets of its own. */
export const programExercisesInserted = (
  exercises: readonly StoredProgramExercise[],
): readonly RowChange[] =>
  exercises.flatMap(({ sets, ...row }) => [
    insertRow(TABLE_NAME.ProgramExercises, row),
    ...setChanges(
      TABLE_NAME.ProgramExerciseSets,
      { programExerciseId: row.id },
      { sets, stored: [] },
    ),
  ]);

/** What an exercise of a program has of its own, as it is stored. */
export type Own = OwnInProgram<StoredSet>;

export const ownOf = (place: StoredProgramExercise): Own => ({
  ...differencesOf(place),
  sets: place.sets,
});

export const isSameOwn = (a: Own, b: Own): boolean =>
  isSame(a, b, keysOf(differencesOf(a))) && isSameSets(a.sets, b.sets);

/** A row with other differences, in its place, and nothing when they are the same; `was`: as it is stored. */
export const programExerciseWritten = (
  was: StoredProgramExercise,
  own: Own,
): readonly RowChange[] => {
  if (isSameOwn(ownOf(was), own)) return [];
  const { sets, ...differences } = own;
  return [
    ...programExercisesWritten([{ ...rowOf(was), ...differences }]),
    ...setChanges(
      TABLE_NAME.ProgramExerciseSets,
      { programExerciseId: was.id },
      { sets, stored: was.sets },
    ),
  ];
};

export const programExercisesDeleted = (
  exercises: readonly StoredProgramExercise[],
): readonly RowChange[] =>
  exercises.flatMap(({ id, sets }) => [
    ...sets.map((set) => deleteRow(TABLE_NAME.ProgramExerciseSets, set.id)),
    deleteRow(TABLE_NAME.ProgramExercises, id),
  ]);

type Places = {
  readonly places: readonly StoredProgramExercise[];
  /** The supersets they were in, as they were. */
  readonly supersets: readonly (readonly string[])[];
};

/** The row alone, without the sets. */
export const rowOf = (exercise: StoredProgramExercise): ProgramExercise =>
  programExerciseSchema.parse(exercise);

/** The exercises of each of `workoutIds`, in their blocks. */
const blocksOfEach = (
  model: ReadModel,
  workoutIds: readonly string[],
): readonly Blocks<ProgramExercise>[] => {
  const all = model.getProgramExercises(workoutIds);
  return workoutIds.map((id) => blocksOf(all.filter((row) => row.programWorkoutId === id)));
};

const workoutIdsOf = (places: readonly ProgramExercise[]): readonly string[] => [
  ...new Set(places.map(({ programWorkoutId }) => programWorkoutId)),
];

/** An own exercise taken out of every program (requirements 4.7): the others close up. */
export const placesRemoved = (
  model: ReadModel,
  exerciseId: string,
): Places & { readonly changes: readonly RowChange[] } => {
  const places = storedInPrograms(model, model.getPlacesInPrograms(exerciseId));
  const isIt = isCardOfOwn(exerciseId);
  const lists = blocksOfEach(model, workoutIdsOf(places));
  return {
    places,
    supersets: lists.flatMap((blocks) => supersetsWith(blocks, isIt)),
    changes: [
      ...programExercisesDeleted(places),
      ...lists.flatMap((blocks) =>
        programExercisesWritten(rowsInBlocks(withoutCards(blocks, isIt))),
      ),
    ],
  };
};

/**
 * The same places back, each in its workout and its superset. A workout of a program that was deleted since has no
 * place to give, and the exercise comes back without it.
 */
export const placesRestored = (
  model: ReadModel,
  { places, supersets }: Places,
): readonly RowChange[] => {
  if (places.length === 0) return [];
  const there = model.rows(TABLE_NAME.ProgramWorkouts, workoutIdsOf(places)).map(({ id }) => id);
  const back = places.filter(({ programWorkoutId }) => there.includes(programWorkoutId));
  const lists = blocksOfEach(model, there).map((blocks, at) =>
    withCardsBack(
      blocks,
      back.filter(({ programWorkoutId }) => programWorkoutId === there[at]).map(rowOf),
      supersets,
    ),
  );
  return [
    ...programExercisesInserted(back),
    ...lists.flatMap((blocks) => programExercisesWritten(rowsInBlocks(blocks))),
  ];
};

/**
 * The exercises of a deleted workout of a program as they come back with it: one of the user's own that was
 * deleted since is gone from every program, and so from this one, and the others close up.
 */
export const programExercisesBack = (
  model: ReadModel,
  rows: readonly StoredProgramExercise[],
): readonly RowChange[] => {
  const own = [...new Set(rows.flatMap(({ exerciseId }) => exerciseId ?? []))];
  const there = own.length === 0 ? [] : model.rows(TABLE_NAME.Exercises, own).map(({ id }) => id);
  const isGone = ({ exerciseId }: ProgramExercise) =>
    exerciseId !== null && !there.includes(exerciseId);
  return workoutIdsOf(rows).flatMap((workoutId) => {
    const blocks = blocksOf(rows.filter((row) => row.programWorkoutId === workoutId));
    return programExercisesInserted(rowsAtPlaces(withoutCards(blocks, isGone)));
  });
};
