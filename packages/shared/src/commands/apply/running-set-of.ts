import { isRestTimer } from '../../model/current-timer';
import { runningSetIdOf } from '../../workout/current-timer';
import type { WhatRuns } from '../../workout/activity';
import { type TimedRun, timedRunOf } from '../../workout/timed-set';
import type { SetOfCard } from './changeable-of';
import type { ReadModel } from './read-model';

/** The set that runs, with its card and how it is timed; null: none does. */
export const runningSetOf = (model: ReadModel): (SetOfCard & { readonly run: TimedRun }) | null => {
  const timer = model.getCurrentTimer();
  const setId = runningSetIdOf(timer);
  const set = setId === null ? null : model.getWorkoutSet(setId);
  const card = set === null ? null : model.getWorkoutExercise(set.workoutExerciseId);
  const run = set === null || card === null ? null : timedRunOf(timer, set, card);
  return set === null || card === null || run === null ? null : { set, card, run };
};

/** What the timer of the workout is of. */
export const whatRunsIn = (model: ReadModel): WhatRuns => {
  const timer = model.getCurrentTimer();
  return isRestTimer(timer) ? timer : (runningSetOf(model)?.run ?? null);
};
