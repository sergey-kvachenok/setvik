import { downToStep } from '../exercise/convert-measure';
import { stepInUse } from '../exercise/exercise-settings';
import { EMPTY_SET_VALUES } from '../exercise/set-editor';
import { inSidesOf } from '../exercise/sides';
import type { SetNumbers } from '../model/exercise';
import { EXERCISE_TYPE } from '../model/exercise-constants';
import type { CardSettings, WorkoutSet } from '../model/workout';
import { hasDoneWorkingSet, isDone, setNumbersOf } from './card-sets';
import { warmUpsOf, workingSetsOf } from './set-kinds';

// The warm-up of an exercise (requirements «5.2а»): who may have one, what «+ Разминка» adds and when it goes.

/** The sets of «+ Разминка»: a share of the weight of the first working set, and the repetitions. */
export const WARM_UP_SETS = [
  { share: 0.5, reps: 10 },
  { share: 0.75, reps: 5 },
] as const;

/** Whether an exercise of the type may have a warm-up at all. */
export const mayWarmUp = ({ type }: Pick<CardSettings, 'type'>): boolean =>
  type === EXERCISE_TYPE.WeightReps;

export const WARM_UP_OFFER = {
  Ready: 'ready',
  /** There is no button: another type, a warm-up that is there, or a working set that is done. */
  None: 'none',
  /** The button is inactive: «Сначала впишите вес». */
  NoWeight: 'no_weight',
  /** The button is inactive: «Вес слишком маленький для разминки». */
  TooLight: 'too_light',
} as const;

export type WarmUpOffer =
  | { readonly kind: typeof WARM_UP_OFFER.Ready; readonly sets: readonly SetNumbers[] }
  | { readonly kind: Exclude<(typeof WARM_UP_OFFER)[keyof typeof WARM_UP_OFFER], 'ready'> };

/**
 * What «+ Разминка» would add to a card now, or why it adds nothing. A weight goes down to the step of the card, and a
 * set whose weight comes to 0 is left out.
 */
export const warmUpOffer = (card: CardSettings, sets: readonly WorkoutSet[]): WarmUpOffer => {
  if (!mayWarmUp(card) || warmUpsOf(sets).length > 0 || hasDoneWorkingSet(sets)) {
    return { kind: WARM_UP_OFFER.None };
  }
  const weight = workingSetsOf(sets)[0]?.weight ?? null;
  if (weight === null) return { kind: WARM_UP_OFFER.NoWeight };
  const step = stepInUse(card);
  const added = WARM_UP_SETS.flatMap(({ share, reps }) => {
    const down = downToStep(weight * share, step);
    return down > 0
      ? [setNumbersOf(inSidesOf(card, { ...EMPTY_SET_VALUES, weight: down, reps }))]
      : [];
  });
  return added.length === 0
    ? { kind: WARM_UP_OFFER.TooLight }
    : { kind: WARM_UP_OFFER.Ready, sets: added };
};

/** The sets of a card without the warm-ups that are not done: they are passed over once a working set is done. */
export const withoutSkippedWarmUps = <S extends Pick<WorkoutSet, 'isWarmUp' | 'isDone'>>(
  sets: readonly S[],
): readonly S[] => sets.filter((set) => !set.isWarmUp || isDone(set));
