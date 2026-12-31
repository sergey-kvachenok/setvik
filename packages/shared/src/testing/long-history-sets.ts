import { downToStep, exactDistance, exactWeight, withoutTail } from '../exercise/convert-measure';
import { stepInUse } from '../exercise/exercise-settings';
import { areSidesApart } from '../exercise/exercise-type';
import { inSidesOf } from '../exercise/sides';
import { DISTANCE_UNIT, WEIGHT_UNIT } from '../model/constants';
import type { SetNumbers } from '../model/exercise';
import { DISTANCE_PRECISION, SET_TIME_STEP_SEC } from '../model/exercise-constants';
import type { CardSettings, WorkoutSet } from '../model/workout';
import { WARM_UP_OFFER, warmUpOffer } from '../workout/warm-up';
import type { Trained } from './long-history-plan';
import { makeWorkoutSet } from './rows';
import type { seededPick } from './seeded-pick';

// The numbers of the sets of an exercise on one day of the long history: they follow its growth over the years, and
// the day is mostly somewhat below it, so that a record comes now and then in every year.

export type PickBelow = ReturnType<typeof seededPick>;

/** How far a day is from the growth, in hundredths of all of it: from 6 below to 2 above. */
const DAY_BELOW = 6;
const DAY_CHOICES = 9;
/** A set has up to so many repetitions less than the best one of the exercise, and the weaker side again. */
const REPS_CHOICES = 3;
/** One warmed up exercise in so many goes without its warm-up. */
const NO_WARM_UP_ONE_IN = 4;
/** One set with a distance in so many has none: its timer ended it, and nobody entered it (editedNumbers). */
const NO_DISTANCE_ONE_IN = 10;
/** The last set of one exercise in so many was not done; it stays in the history (requirements 5.5). */
const NOT_DONE_ONE_IN = 20;

/** To a multiple of the step towards 0; a weight taken off the body's own is below 0. */
const inSteps = (value: number, step: number): number =>
  withoutTail(Math.sign(value) * downToStep(Math.abs(value), step));

/** The numbers of the working sets; `share`: how much of the history is over, from 0 to 1. */
const workingNumbers = (
  card: CardSettings,
  { kg, km, timeSec, reps }: Trained,
  { count, share }: { readonly count: number; readonly share: number },
  pick: PickBelow,
): readonly SetNumbers[] => {
  const form = share + (pick(DAY_CHOICES) - DAY_BELOW) / 100;
  const grown = ([from, to]: readonly [number, number]) => from + (to - from) * form;
  const weight =
    kg && inSteps(exactWeight(grown(kg), WEIGHT_UNIT.Kg, card.weightUnit), stepInUse(card));
  const distance =
    km &&
    inSteps(exactDistance(grown(km), DISTANCE_UNIT.Km, card.distanceUnit), DISTANCE_PRECISION);
  return Array.from({ length: count }, () => {
    const set = inSidesOf(card, {
      weight: weight ?? null,
      distance: pick(NO_DISTANCE_ONE_IN) === 0 ? null : (distance ?? null),
      reps: reps === undefined ? null : reps - pick(REPS_CHOICES),
      timeSec: timeSec ? inSteps(grown(timeSec), SET_TIME_STEP_SEC) : null,
    });
    return areSidesApart(card) && set.repsLeft !== null
      ? { ...set, repsRight: set.repsLeft - pick(REPS_CHOICES) }
      : set;
  });
};

/** A set of the history without the times, which the workout gives it. */
export type UntimedSet = SetNumbers &
  Pick<WorkoutSet, 'isWarmUp' | 'position'> & { readonly isDone: boolean };

/** The sets of an exercise on one day, its warm-up first. */
export const setsOfDay = (
  card: CardSettings,
  exercise: Trained,
  day: { readonly count: number; readonly share: number },
  pick: PickBelow,
): readonly UntimedSet[] => {
  const working = workingNumbers(card, exercise, day, pick);
  const isWarmedUp = exercise.isWarmedUp === true && pick(NO_WARM_UP_ONE_IN) > 0;
  const offer = isWarmedUp ? warmUpOffer(card, [makeWorkoutSet(working[0])]) : null;
  const warmUp = offer?.kind === WARM_UP_OFFER.Ready ? offer.sets : [];
  const done = working.length - (pick(NOT_DONE_ONE_IN) === 0 ? 1 : 0);
  return [
    ...warmUp.map((set, position) => ({ ...set, position, isWarmUp: true, isDone: true })),
    ...working.map((set, position) => ({
      ...set,
      position,
      isWarmUp: false,
      isDone: position < done,
    })),
  ];
};
