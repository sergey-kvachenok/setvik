import { TABLE_NAME } from '../../model/row-change-tables';
import {
  isRunning,
  type RunningWorkout,
  WORKOUT_STATE,
  type WorkoutSet,
  workoutSchema,
} from '../../model/workout';
import { ACTIVITY, activityOf, recordedIfLeft, whatRunsOf } from '../../workout/activity';
import { hasDoneSet, isDone, withChangedSets } from '../../workout/card-sets';
import { endedByTimer } from '../../workout/timed-set';
import type { Command } from '../command';
import type { CircleBefore, LineupBefore, StoredCard } from '../payloads/workout';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import { type Applier, APPLY_PROBLEM } from './apply-result';
import { cardsRemoved, movedSets, newCard, warmUpsSkipped } from './card-changes';
import { lineupAfter, lineupBefore } from './program-lineup';
import { circleAfter, circleBefore } from './program-circle';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { runningSetOf, whatRunsIn } from './running-set-of';
import { runningWorkoutOf } from './running-workout-of';
import { rowsDone } from './set-done';
import { setsOfWorkout } from './sets-of-workout';
import { allTimers, timersOfSets, timersRemoved, timersRestored } from './timer-changes';

// How a running workout ends (requirements 5.2, 5.5): with a done set it goes to the history, without one
// nothing is left of it (decisions/commands.md, "A workout ends in one of two ways").

/** Everything of a workout: what takes it away, and its cards with their sets as they are stored. */
const wholeWorkout = (
  model: ReadModel,
  id: string,
): { readonly gone: readonly RowChange[]; readonly cards: readonly StoredCard[] } => {
  const { changes, removed } = cardsRemoved(model, id, () => true);
  return { gone: [...changes, deleteRow(TABLE_NAME.Workouts, id)], cards: removed };
};

/** What a finish made of the program. */
type ProgramBefore = { readonly circle: CircleBefore; readonly lineup: LineupBefore };
const PROGRAM_AS_IT_WAS: ProgramBefore = { circle: null, lineup: null };

/** The «Отменить» of either end: the workout as it is stored now, whatever its end deletes or changes of it. */
const restoreOf = (
  model: ReadModel,
  workout: RunningWorkout,
  cards: readonly StoredCard[],
  { circle, lineup }: ProgramBefore = PROGRAM_AS_IT_WAS,
): Command => ({
  kind: COMMAND_KIND.RestoreWorkout,
  payload: {
    ...workoutSchema.parse(workout),
    state: WORKOUT_STATE.Running,
    lastActionAt: workout.lastActionAt,
    cards: [...cards],
    ...timersOfSets(
      model,
      cards.flatMap(({ sets }) => sets),
    ),
    circle,
    lineup,
  },
});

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

/** What takes the warm-ups that were not done from the cards that stay; `sets`: of every card, in their order. */
const withoutWarmUpsToDo = (
  sets: readonly WorkoutSet[],
  cardIds: ReadonlySet<string>,
): readonly RowChange[] =>
  [...cardIds].flatMap((cardId) => {
    const ofCard = sets.filter(({ workoutExerciseId }) => workoutExerciseId === cardId);
    const { left, gone } = warmUpsSkipped(ofCard);
    return gone.length === 0 ? [] : [...gone, ...movedSets(left)];
  });

/**
 * «Завершить тренировку»: an exercise without a done set goes with its sets, the undone sets of the others
 * stay but for the warm-ups, one that was taken out with done sets gets a place after the others, and the timer goes: a rest and a
 * set that still runs are not recorded, a set the timer had ended by then is. A clock set back before the
 * start gives no end: which it was is not known. One the user had left ended before (endOf), and a set that was left
 * to run in it is recorded. The circle of its program goes on (program-circle.ts), and its workout there takes the
 * exercises of this one when the user asked for it (program-lineup.ts).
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
  const circle = circleAfter(model, workout.programWorkoutId);
  // As they stand now: those without a done set, which go below, are in it too.
  const lineup = lineupAfter(model, workout, command.payload.lineup);
  if (!lineup.ok) return lineup;
  const isAny = () => true;
  const { changes } = cardsRemoved(model, id, (card) => !begun.has(card.id), isAny);
  const all = [
    ...timersRemoved(allTimers(model)),
    ...due.map((row) => upsertRow(TABLE_NAME.WorkoutSets, row)),
    ...changes,
    ...withoutWarmUpsToDo(sets, begun),
    upsertRow(TABLE_NAME.Workouts, finished),
    ...circle.changes,
    ...lineup.changes,
  ];
  const { cards } = wholeWorkout(model, id);
  const before = { circle: circle.before, lineup: lineup.before };
  const result = applied(all, restoreOf(model, workout, cards, before));
  return isKnown ? result : { ...result, problem: APPLY_PROBLEM.EndBeforeStart };
};

/** «Отменить тренировку»: nothing was done, so the workout goes with its cards and their sets. No circle goes on. */
export const applyCancelWorkout: Applier<typeof COMMAND_KIND.CancelWorkout> = (model, command) => {
  const { id } = command.payload;
  const running = runningWorkoutOf(model, id);
  if (!running.ok) return running;
  const { gone, cards } = wholeWorkout(model, id);
  const sets = cards.flatMap((card) => card.sets);
  if (hasDoneSet(sets)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  return applied(
    [...timersRemoved(timersOfSets(model, sets)), ...gone],
    restoreOf(model, running.workout, cards),
  );
};

/**
 * The «Отменить» of either end: the rows as they were, unless another workout runs by now. A finished one leaves
 * the history, and its rows come in place of what the finish made of them, the last action too: it is back
 * as if it had never ended (requirements 5.5). Of a cancelled one it is an action as any other, but a workout
 * that is paused stays so (requirements 5.8).
 */
export const applyRestoreWorkout: Applier<typeof COMMAND_KIND.RestoreWorkout> = (
  model,
  command,
  at,
) => {
  const { cards, timer, endedRest, circle, lineup, ...workout } = command.payload;
  const finished = model.getWorkout(workout.id);
  if (finished !== null && isRunning(finished)) return refuse(REFUSAL_REASON.WorkoutExists);
  if (model.getRunningWorkout() !== null) return refuse(REFUSAL_REASON.ActiveWorkoutExists);
  const own = [...new Set(cards.flatMap(({ exerciseId }) => exerciseId ?? []))];
  // One of the archive comes back as it stood; of a deleted one there is nothing to come back to.
  if (own.length > 0 && model.rows(TABLE_NAME.Exercises, own).length < own.length) {
    return refuse(REFUSAL_REASON.ExerciseNotFound);
  }
  const timed = cards.find(({ sets }) => sets.some(({ id }) => id === timer?.setId));
  const runs = whatRunsOf(timer, timed && { card: timed, sets: timed.sets });
  const isAsItWas = finished !== null || activityOf(workout, runs, at).state === ACTIVITY.Paused;
  return applied([
    // The changes of a row are merged before they are written, so one that goes and comes back is written over.
    ...(finished === null ? [] : wholeWorkout(model, workout.id).gone),
    insertRow(TABLE_NAME.Workouts, {
      ...workout,
      lastActionAt: isAsItWas ? workout.lastActionAt : at,
    }),
    // All of them, as they stood: nothing else is in it.
    ...cards.flatMap(({ sets, ...card }) => newCard(card, sets)),
    ...timersRestored(
      model,
      { timer, endedRest },
      cards.flatMap(({ sets }) => sets),
    ),
    ...circleBefore(model, circle),
    ...lineupBefore(model, lineup),
  ]);
};
