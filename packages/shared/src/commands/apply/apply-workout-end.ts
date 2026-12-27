import { TABLE_NAME } from '../../model/row-change-tables';
import {
  type RunningWorkout,
  WORKOUT_STATE,
  type WorkoutSet,
  workoutSchema,
} from '../../model/workout';
import { ACTIVITY, activityOf, recordedIfLeft, whatRunsOf } from '../../workout/activity';
import { hasDoneSet, isDone, withChangedSets } from '../../workout/card-sets';
import { endedByTimer } from '../../workout/timed-set';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import { type Applier, APPLY_PROBLEM } from './apply-result';
import { cardsRemoved, newCard } from './card-changes';
import type { ReadModel } from './read-model';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { runningSetOf, whatRunsIn } from './running-set-of';
import { runningWorkoutOf } from './running-workout-of';
import { rowsDone } from './set-done';
import { setsOfWorkout } from './sets-of-workout';
import { allTimers, timersOfSets, timersRemoved, timersRestored } from './timer-changes';

// How a running workout ends (requirements 5.2, 5.5): with a done set it goes to the history, without one
// nothing is left of it (decisions/commands.md, "A workout ends in one of two ways").

/** When a workout ends, and whether the user had left it by then. */
type End = { readonly at: string; readonly isLeft: boolean };

/**
 * Of one that was left it is where its time stands (requirements 5.8): paused at the time given, or finished as the
 * answer to the question, while it is asked.
 */
const endOf = (model: ReadModel, workout: RunningWorkout, given: End): End => {
  const { state, standsAt } = activityOf(workout, whatRunsIn(model), given.at);
  const isLeft = state === ACTIVITY.Paused || (given.isLeft && state === ACTIVITY.Asked);
  return { at: isLeft ? standsAt : given.at, isLeft };
};

/**
 * The `sets` of a workout that ends so, and the rows to write of them: a set that its timer had ended by then is
 * done, though that was not written yet, and one that was left to run is done with its planned time.
 */
const settledSets = (
  model: ReadModel,
  sets: readonly WorkoutSet[],
  { at, isLeft }: End,
): { readonly sets: readonly WorkoutSet[]; readonly due: readonly WorkoutSet[] } => {
  const running = runningSetOf(model);
  const done = running && (isLeft ? recordedIfLeft(running.run) : endedByTimer(running.run, at));
  if (running === null || done === null) return { sets, due: [] };
  const ofCard = sets.filter(({ workoutExerciseId }) => workoutExerciseId === running.card.id);
  const due = rowsDone(model, { ...running, sets: ofCard }, done);
  return { sets: withChangedSets(sets, due), due };
};

/**
 * «Завершить тренировку»: an exercise without a done set goes with its sets, the undone sets of the others
 * stay, one that was taken out with done sets gets a place after the others, and the timer goes: a rest and a
 * set that still runs are not recorded, a set the timer had ended by then is. A clock set back before the
 * start gives no end: which it was is not known. One the user had left ended before (endOf), and a set that was left
 * to run in it is recorded.
 */
export const applyFinishWorkout: Applier<typeof COMMAND_KIND.FinishWorkout> = (model, command) => {
  const { id, isLeft } = command.payload;
  const running = runningWorkoutOf(model, id);
  if (!running.ok) return running;
  const { workout } = running;
  const end = endOf(model, workout, { at: command.payload.finishedAt, isLeft });
  const finishedAt = end.at;
  const { sets, due } = settledSets(model, setsOfWorkout(model, id), end);
  if (!hasDoneSet(sets)) return refuse(REFUSAL_REASON.WorkoutNothingDone);
  const begun = new Set(sets.filter(isDone).map(({ workoutExerciseId }) => workoutExerciseId));
  const isKnown = finishedAt >= workout.startedAt;
  const finished = {
    ...workout,
    state: WORKOUT_STATE.Finished,
    finishedAt: isKnown ? finishedAt : null,
    lastActionAt: null,
  };
  const isAny = () => true;
  const { changes } = cardsRemoved(model, id, (card) => !begun.has(card.id), isAny);
  const all = [
    ...timersRemoved(allTimers(model)),
    ...due.map((row) => upsertRow(TABLE_NAME.WorkoutSets, row)),
    ...changes,
    upsertRow(TABLE_NAME.Workouts, finished),
  ];
  return isKnown ? applied(all) : { ok: true, changes: all, problem: APPLY_PROBLEM.EndBeforeStart };
};

/** «Отменить тренировку»: nothing was done, so the workout goes with its cards and their sets. */
export const applyCancelWorkout: Applier<typeof COMMAND_KIND.CancelWorkout> = (model, command) => {
  const { id } = command.payload;
  const running = runningWorkoutOf(model, id);
  if (!running.ok) return running;
  const { changes, removed } = cardsRemoved(model, id, () => true);
  const sets = removed.flatMap((card) => card.sets);
  if (hasDoneSet(sets)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  const timers = timersOfSets(model, sets);
  return applied([...timersRemoved(timers), ...changes, deleteRow(TABLE_NAME.Workouts, id)], {
    kind: COMMAND_KIND.RestoreWorkout,
    payload: {
      ...workoutSchema.parse(running.workout),
      state: WORKOUT_STATE.Running,
      lastActionAt: running.workout.lastActionAt,
      cards: [...removed],
      ...timers,
    },
  });
};

/**
 * The «Отменить» of that: the rows as they were, unless another workout runs by now. It is an action as any
 * other, but a workout that is paused stays so (requirements 5.8).
 */
export const applyRestoreWorkout: Applier<typeof COMMAND_KIND.RestoreWorkout> = (
  model,
  command,
  at,
) => {
  const { cards, timer, endedRest, ...workout } = command.payload;
  if (model.getWorkout(workout.id) !== null) return refuse(REFUSAL_REASON.WorkoutExists);
  if (model.getRunningWorkout() !== null) return refuse(REFUSAL_REASON.ActiveWorkoutExists);
  const own = [...new Set(cards.flatMap(({ exerciseId }) => exerciseId ?? []))];
  // One of the archive comes back as it stood; of a deleted one there is nothing to come back to.
  if (own.length > 0 && model.rows(TABLE_NAME.Exercises, own).length < own.length) {
    return refuse(REFUSAL_REASON.ExerciseNotFound);
  }
  const timed = cards.find(({ sets }) => sets.some(({ id }) => id === timer?.setId));
  const runs = whatRunsOf(timer, timed && { card: timed, sets: timed.sets });
  const isPaused = activityOf(workout, runs, at).state === ACTIVITY.Paused;
  return applied([
    insertRow(TABLE_NAME.Workouts, {
      ...workout,
      lastActionAt: isPaused ? workout.lastActionAt : at,
    }),
    // All of them, as they stood: nothing else is in it yet.
    ...cards.flatMap(({ sets, ...card }) => newCard(card, sets)),
    ...timersRestored(
      model,
      { timer, endedRest },
      cards.flatMap(({ sets }) => sets),
    ),
  ]);
};
