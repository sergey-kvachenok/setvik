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

/**
 * The rows to write so that `programs` stand in this order and the one of `activeId` alone is active. The one
 * that is active no more goes first: the table never holds two.
 */
export const programsListed = (
  programs: readonly Program[],
  activeId: string | null,
): readonly RowChange[] =>
  programs
    .map((row, position) => ({ row, next: { ...row, position, isActive: row.id === activeId } }))
    .filter(({ row, next }) => row.position !== next.position || row.isActive !== next.isActive)
    .sort((a, b) => Number(a.next.isActive) - Number(b.next.isActive))
    .map(({ next }) => upsertRow(TABLE_NAME.Programs, next));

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
