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
 * The rows to write so that `rows` stand in this order and the one of `markedId` alone has the mark. The one that
 * loses it goes first: the table never holds two.
 */
const listedWithMark = <M extends string, T extends Listed<M>>(
  rows: readonly T[],
  mark: M,
  markedId: string | null,
): readonly T[] =>
  rows
    .map((row, position) => ({ row, next: { ...row, position, [mark]: row.id === markedId } }))
    .filter(({ row, next }) => row.position !== next.position || row[mark] !== next[mark])
    .sort((a, b) => Number(a.next[mark]) - Number(b.next[mark]))
    .map(({ next }) => next);

/** The programs in this order, the one of `activeId` active. */
export const programsListed = (
  programs: readonly Program[],
  activeId: string | null,
): readonly RowChange[] =>
  listedWithMark(programs, 'isActive', activeId).map((row) => upsertRow(TABLE_NAME.Programs, row));

/** The workouts of a program in this order, the one of `nextId` «Следующая». */
export const programWorkoutsListed = (
  workouts: readonly ProgramWorkout[],
  nextId: string | null,
): readonly RowChange[] =>
  listedWithMark(workouts, 'isNext', nextId).map((row) =>
    upsertRow(TABLE_NAME.ProgramWorkouts, row),
  );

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
