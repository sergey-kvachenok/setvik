import { areNewSets, newExerciseSets } from '../exercise/exercise-form';
import { type SettingDefaults, resolveSettings, resolveSteps } from '../exercise/exercise-settings';
import { type Recording, recordingOf, setFieldsOf } from '../exercise/exercise-type';
import { EMPTY_SET_VALUES } from '../exercise/set-editor';
import { type ExerciseSettings, type SetValues, setValuesSchema } from '../model/exercise';
import { NUMBERS_FROM, type NumbersFrom } from '../model/exercise-constants';
import type { NamedExercise } from '../model/named-exercise';
import { type CardSettings, type WorkoutSet } from '../model/workout';
import { isDone } from './card-sets';
import type { PastTimes } from './past-times';

// How an exercise enters a workout (requirements 3.2 «С чего начинается тренировка»).

/** Whether a card is of the user's own exercise, and so goes when that one is deleted (requirements 4.7). */
export const isCardOfOwn =
  (exerciseId: string) =>
  (card: NamedExercise): boolean =>
    card.exerciseId === exerciseId;

/** What a card keeps of how the library has the exercise now. */
export const cardSettingsOf = (
  exercise: ExerciseSettings & Recording,
  defaults: SettingDefaults,
): CardSettings => {
  const { distanceUnit, restSec, timerMode } = resolveSettings(exercise, defaults);
  return {
    ...recordingOf(exercise),
    ...resolveSteps(exercise, defaults),
    distanceUnit,
    restSec,
    timerMode,
  };
};

/** The numbers a card can start with, by where they come from. */
export type StartSources = {
  /** The best and the last time of the exercise in the history. */
  readonly past: PastTimes;
  /** The sets of the exercise in the library, in their order; none when it has none. */
  readonly library: readonly SetValues[];
  /** What is left to do of the exercise it replaces (setsLeftOf); none without one. */
  readonly replaced?: readonly SetValues[];
};

/**
 * The sets of a replaced exercise that are not done, as another one may take them (requirements 5.5): their
 * repetitions, when both have any, and nothing else. A weight of one means nothing for the other.
 */
export const setsLeftOf = (
  replaced: { readonly card: Recording; readonly sets: readonly WorkoutSet[] },
  exercise: Recording,
): readonly SetValues[] => {
  const hasReps = [replaced.card, exercise].every((one) => setFieldsOf(one).includes('reps'));
  return replaced.sets
    .filter((set) => !isDone(set))
    .map(({ reps }) => ({ ...EMPTY_SET_VALUES, reps: hasReps ? reps : null }));
};

/** The times a new card may start from, the first one there is. */
const START_FROM: readonly NumbersFrom[] = [NUMBERS_FROM.Best, NUMBERS_FROM.Last];

/** What the sets of a card are to hold, in the units it was entered in. */
type GivenSet = SetValues & { readonly id: string };

type Start = { readonly numbersFrom: NumbersFrom | null; readonly sets: GivenSet[] };

/** Each of the numbers for a set of its own. */
export const givenSets = (numbers: readonly SetValues[], newId: () => string): GivenSet[] =>
  numbers.map((values) => ({ id: newId(), ...setValuesSchema.parse(values) }));

/**
 * The sets a new card starts with, and where they are from (requirements 3.2 «Без программы»): the done ones
 * of the best time, of the last one when there is no best, those of the library when it was never done, those
 * left of the exercise it replaces when nobody gave it any in the library, and one empty set without all of
 * them. This is the one place that chooses the source.
 */
export const startSets = (
  { past, library, replaced = [] }: StartSources,
  newId: () => string,
): Start => {
  const numbersFrom = START_FROM.find((from) => past[from] !== null) ?? null;
  const own =
    replaced.length > 0 && (library.length === 0 || areNewSets(library)) ? replaced : library;
  const sets = (numbersFrom === null ? null : past[numbersFrom])?.sets ?? own;
  return {
    numbersFrom,
    sets:
      sets.length === 0
        ? newExerciseSets(newId).map((set) => ({ id: set.id, ...setValuesSchema.parse(set) }))
        : givenSets(sets, newId),
  };
};
