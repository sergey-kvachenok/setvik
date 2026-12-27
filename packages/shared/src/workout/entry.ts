import { newExerciseSets } from '../exercise/exercise-form';
import { type SettingDefaults, resolveSettings, resolveSteps } from '../exercise/exercise-settings';
import { type Recording, recordingOf } from '../exercise/exercise-type';
import { type ExerciseSettings, type SetValues, setValuesSchema } from '../model/exercise';
import type { NamedExercise } from '../model/named-exercise';
import { type CardSettings, NUMBERS_FROM, type NumbersFrom } from '../model/workout';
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
 * of the best time, of the last one when there is no best, those of the library when it was never done, and
 * one empty set when the library has none. This is the one place that chooses the source.
 */
export const startSets = ({ past, library }: StartSources, newId: () => string): Start => {
  const numbersFrom = START_FROM.find((from) => past[from] !== null) ?? null;
  const sets = (numbersFrom === null ? null : past[numbersFrom])?.sets ?? library;
  return {
    numbersFrom,
    sets:
      sets.length === 0
        ? newExerciseSets(newId).map((set) => ({ id: set.id, ...setValuesSchema.parse(set) }))
        : givenSets(sets, newId),
  };
};
