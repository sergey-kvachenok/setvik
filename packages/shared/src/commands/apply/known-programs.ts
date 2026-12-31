import { isSame, keysOf } from '../../exercise/exercise-parts';
import { inPlaceOrder } from '../../exercise/place-order';
import {
  isActiveProgram,
  isArchivedProgram,
  type Program,
  PROGRAM_STATUS,
  type ProgramWorkout,
} from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { refuse, upsertRow } from './row-change-builders';

// The list of the programs in a command, and that of the workouts of one: each has its place in it, one program is
// active, and one workout of each is next.

/** The programs, in their order. */
export const programsInOrder = (model: ReadModel): readonly Program[] =>
  [...model.rows(TABLE_NAME.Programs)].sort(inPlaceOrder);

type KnownProgram = { readonly program: Program; readonly programs: readonly Program[] };

/** The program a command names, among all of them, in the archive or not. */
export const knownProgram = (model: ReadModel, id: string): Found<KnownProgram> => {
  const programs = programsInOrder(model);
  const program = programs.find((row) => row.id === id);
  return program === undefined
    ? refuse(REFUSAL_REASON.ProgramNotFound)
    : { ok: true, program, programs };
};

/**
 * The program that the user changes or uses, among all of them: one of the archive is brought back first (requirements 6.1).
 * Every command of the user asks here, of a workout and of an exercise too (openProgramWorkout, openProgramExercise). What is
 * no edit of the program by the user asks knownProgram: an «Отменить», the end of a workout, a change of the library.
 */
export const openProgram = (model: ReadModel, id: string): Found<KnownProgram> => {
  const found = knownProgram(model, id);
  return found.ok && isArchivedProgram(found.program)
    ? refuse(REFUSAL_REASON.ProgramArchived)
    : found;
};

/**
 * The rows to write so that `rows` stand in this order, each with what `changedOf` gives it. One row at most `isMarked`, and
 * the one that loses the mark goes first: the table never holds two.
 */
const listedWithMark = <T extends { readonly position: number }>(
  rows: readonly T[],
  isMarked: (row: T) => boolean,
  changedOf: (row: T) => Partial<T>,
): readonly T[] =>
  rows
    .map((row, position) => ({ row, next: { ...row, ...changedOf(row), position } }))
    .filter(({ row, next }) => !isSame<T>(row, next, keysOf(row)))
    .sort((a, b) => Number(isMarked(a.next)) - Number(isMarked(b.next)))
    .map(({ next }) => next);

export const archivedIdsOf = (programs: readonly Program[]): readonly string[] =>
  programs.filter(isArchivedProgram).map(({ id }) => id);

/**
 * The programs in this order, the one of `activeId` active. `archivedIds`: the ones in the archive, and no other is; without
 * it each stays there or outside. The places are of all of them, so one that comes back stands where it stood.
 */
export const programsListed = (
  programs: readonly Program[],
  activeId: string | null,
  archivedIds: readonly string[] = archivedIdsOf(programs),
): readonly RowChange[] => {
  const statusOf = (id: string) => {
    if (id === activeId) return PROGRAM_STATUS.Active;
    return archivedIds.includes(id) ? PROGRAM_STATUS.Archived : PROGRAM_STATUS.Idle;
  };
  return listedWithMark(programs, isActiveProgram, ({ id }) => ({ status: statusOf(id) })).map(
    (row) => upsertRow(TABLE_NAME.Programs, row),
  );
};

/**
 * The workouts of a program in this order, the one of `nextId` «Следующая». `doneIds`: the ones that are done in the
 * round, and no other is; without it each stays as it is.
 */
export const programWorkoutsListed = (
  workouts: readonly ProgramWorkout[],
  nextId: string | null,
  doneIds?: readonly string[],
): readonly RowChange[] =>
  listedWithMark(
    workouts,
    ({ isNext }) => isNext,
    ({ id, isDoneInRound }) => ({
      isNext: id === nextId,
      isDoneInRound: doneIds?.includes(id) ?? isDoneInRound,
    }),
  ).map((row) => upsertRow(TABLE_NAME.ProgramWorkouts, row));

type KnownWorkout = {
  readonly workout: ProgramWorkout;
  readonly workouts: readonly ProgramWorkout[];
};

/** The workout of a program a command names, among all of that program, in the archive or not. */
export const knownProgramWorkout = (model: ReadModel, id: string): Found<KnownWorkout> => {
  const [workout] = model.rows(TABLE_NAME.ProgramWorkouts, [id]);
  return workout === undefined
    ? refuse(REFUSAL_REASON.ProgramWorkoutNotFound)
    : { ok: true, workout, workouts: model.getProgramWorkouts(workout.programId) };
};

/** The same with its program, which is outside the archive (openProgram). */
export const openProgramWorkout = (
  model: ReadModel,
  id: string,
): Found<KnownWorkout & KnownProgram> => {
  const found = knownProgramWorkout(model, id);
  if (!found.ok) return found;
  const of = openProgram(model, found.workout.programId);
  return of.ok ? { ...of, ...found } : of;
};
