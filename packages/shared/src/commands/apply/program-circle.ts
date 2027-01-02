import {
  circleOnceDone,
  circleOnceReopened,
  doneInRound,
  nextWorkoutOf,
} from '../../program/programs';
import type { CircleBefore } from '../payloads/workout';
import { knownProgramWorkout, programWorkoutsListed } from './known-programs';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';

// What the end of a workout makes of the circle of the program it was started from, active or not, and what of that goes back
// (requirements 3.2, 5.1, 6.1, 7.1).

type Circle = { readonly changes: readonly RowChange[]; readonly before: CircleBefore };

const NOTHING_MOVED: Circle = { changes: [], before: null };

/** `doneId`: the workout of a program that was done. Without one, or once it was deleted, nothing moves. */
export const circleAfter = (model: ReadModel, doneId: string | null): Circle => {
  const found = doneId === null ? null : knownProgramWorkout(model, doneId);
  if (!found?.ok) return NOTHING_MOVED;
  const { workout, workouts } = found;
  const [from, to] = [nextWorkoutOf(workouts), circleOnceDone(workouts, workout.id)];
  if (from === null || to === null) return NOTHING_MOVED;
  return {
    changes: programWorkoutsListed(workouts, to.nextId, to.doneIds),
    before: {
      programId: workout.programId,
      fromId: from.id,
      toId: to.nextId,
      doneIds: [...doneInRound(workouts)],
    },
  };
};

/** What of it goes back when a workout of the history runs again: nothing is known of it then but what the program has now. */
export const circleReopened = (model: ReadModel, id: string | null): readonly RowChange[] => {
  const found = id === null ? null : knownProgramWorkout(model, id);
  if (!found?.ok) return [];
  const { workout, workouts } = found;
  const back = circleOnceReopened(workouts, workout.id);
  return back === null ? [] : programWorkoutsListed(workouts, back.nextId, back.doneIds);
};

/**
 * The circle as it was before the finish: the same workouts are done in the round, and «Следующая» is back where the
 * finish took it from. That one stays when the user moved it since, or when the workout it was on is gone.
 */
export const circleBefore = (model: ReadModel, before: CircleBefore): readonly RowChange[] => {
  if (before === null) return [];
  const workouts = model.getProgramWorkouts(before.programId);
  const now = nextWorkoutOf(workouts)?.id ?? null;
  const isBack = now === before.toId && workouts.some(({ id }) => id === before.fromId);
  return programWorkoutsListed(workouts, isBack ? before.fromId : now, before.doneIds);
};
