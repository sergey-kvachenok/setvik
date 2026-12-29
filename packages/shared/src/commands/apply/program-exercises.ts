import type { ProgramExercise } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { isCardOfOwn } from '../../workout/entry';
import { blocksOf } from '../../workout/superset';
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
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';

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

export const programExercisesWritten = (rows: readonly ProgramExercise[]): readonly RowChange[] =>
  rows.map((row) => upsertRow(TABLE_NAME.ProgramExercises, row));

export const programExercisesInserted = (rows: readonly ProgramExercise[]): readonly RowChange[] =>
  rows.map((row) => insertRow(TABLE_NAME.ProgramExercises, row));

export const programExercisesDeleted = (rows: readonly ProgramExercise[]): readonly RowChange[] =>
  rows.map(({ id }) => deleteRow(TABLE_NAME.ProgramExercises, id));

type Places = {
  readonly places: readonly ProgramExercise[];
  /** The supersets they were in, as they were. */
  readonly supersets: readonly (readonly string[])[];
};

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
  const places = model.getPlacesInPrograms(exerciseId);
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
      back.filter(({ programWorkoutId }) => programWorkoutId === there[at]),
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
  rows: readonly ProgramExercise[],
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
