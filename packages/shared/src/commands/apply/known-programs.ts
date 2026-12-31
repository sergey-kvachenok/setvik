import { isSame, keysOf } from '../../exercise/exercise-parts';
import { inPlaceOrder } from '../../exercise/place-order';
import type { Program, ProgramWorkout } from '../../model/program';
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

/** The program a command names, among all of them. */
export const knownProgram = (
  model: ReadModel,
  id: string,
): Found<{ readonly program: Program; readonly programs: readonly Program[] }> => {
  const programs = programsInOrder(model);
  const program = programs.find((row) => row.id === id);
  return program === undefined
    ? refuse(REFUSAL_REASON.ProgramNotFound)
    : { ok: true, program, programs };
};

type Listed<M extends string> = { readonly id: string; readonly position: number } & Readonly<
  Record<M, boolean>
>;

/**
 * The rows to write so that `rows` stand in this order, the one of `markedId` alone has the mark, and each has what
 * `changedOf` gives it. The one that loses the mark goes first: the table never holds two.
 */
const listedWithMark = <M extends string, T extends Listed<M>>(
  rows: readonly T[],
  mark: M,
  markedId: string | null,
  changedOf: (row: T) => Partial<T> = () => ({}),
): readonly T[] =>
  rows
    .map((row, position) => ({
      row,
      next: { ...row, ...changedOf(row), position, [mark]: row.id === markedId },
    }))
    .filter(({ row, next }) => !isSame<T>(row, next, keysOf(row)))
    .sort((a, b) => Number(a.next[mark]) - Number(b.next[mark]))
    .map(({ next }) => next);

/** The programs in this order, the one of `activeId` active. */
export const programsListed = (
  programs: readonly Program[],
  activeId: string | null,
): readonly RowChange[] =>
  listedWithMark(programs, 'isActive', activeId).map((row) => upsertRow(TABLE_NAME.Programs, row));

/**
 * The workouts of a program in this order, the one of `nextId` «Следующая». `doneIds`: the ones that are done in the
 * round, and no other is; without it each stays as it is.
 */
export const programWorkoutsListed = (
  workouts: readonly ProgramWorkout[],
  nextId: string | null,
  doneIds?: readonly string[],
): readonly RowChange[] =>
  listedWithMark(workouts, 'isNext', nextId, ({ id, isDoneInRound }) => ({
    isDoneInRound: doneIds?.includes(id) ?? isDoneInRound,
  })).map((row) => upsertRow(TABLE_NAME.ProgramWorkouts, row));

/** The workout of a program a command names, among all of that program. */
export const knownProgramWorkout = (
  model: ReadModel,
  id: string,
): Found<{ readonly workout: ProgramWorkout; readonly workouts: readonly ProgramWorkout[] }> => {
  const [workout] = model.rows(TABLE_NAME.ProgramWorkouts, [id]);
  return workout === undefined
    ? refuse(REFUSAL_REASON.ProgramWorkoutNotFound)
    : { ok: true, workout, workouts: model.getProgramWorkouts(workout.programId) };
};
