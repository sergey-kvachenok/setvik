import { TABLE_NAME } from '../../model/row-change-tables';
import { nextWorkoutOf, workoutAfter } from '../../program/programs';
import type { MovedNext } from '../payloads/workout';
import { knownProgramWorkout, programWorkoutsListed } from './known-programs';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';

// What a finish makes of the circle of the program its workout was started from, active or not (requirements 3.2,
// 5.1, 6.1): the workout after the done one is next.

type Circle = { readonly changes: readonly RowChange[]; readonly movedNext: MovedNext };

const NOTHING_MOVED: Circle = { changes: [], movedNext: null };

/** `doneId`: the workout of a program that was done. Without one, or once it was deleted, nothing moves. */
export const circleAfter = (model: ReadModel, doneId: string | null): Circle => {
  const found = doneId === null ? null : knownProgramWorkout(model, doneId);
  if (!found?.ok) return NOTHING_MOVED;
  const { workout, workouts } = found;
  const [from, to] = [nextWorkoutOf(workouts), workoutAfter(workouts, workout.id)];
  if (from === null || to === null || from.id === to.id) return NOTHING_MOVED;
  return {
    changes: programWorkoutsListed(workouts, to.id),
    movedNext: { fromId: from.id, toId: to.id },
  };
};

/**
 * «Следующая» back where the finish took it from; it stays when the user moved it since, or when the workout it was
 * on is gone.
 */
export const circleBefore = (model: ReadModel, movedNext: MovedNext): readonly RowChange[] => {
  if (movedNext === null) return [];
  const [from] = model.rows(TABLE_NAME.ProgramWorkouts, [movedNext.fromId]);
  if (from === undefined) return [];
  const workouts = model.getProgramWorkouts(from.programId);
  return nextWorkoutOf(workouts)?.id === movedNext.toId
    ? programWorkoutsListed(workouts, from.id)
    : [];
};
