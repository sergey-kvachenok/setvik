import { isWithoutSets, setsOrNew } from '../exercise/exercise-form';
import { type SettingDefaults, resolveSettings, resolveSteps } from '../exercise/exercise-settings';
import { type Recording, plannedFieldsOf, recordingOf } from '../exercise/exercise-type';
import { EMPTY_SET_VALUES } from '../exercise/set-editor';
import { withCountedReps } from '../exercise/sides';
import {
  type ExerciseSettings,
  type GivenValues,
  givenValuesSchema,
  type SetValues,
} from '../model/exercise';
import { NUMBERS_FROM, type NumbersFrom } from '../model/exercise-constants';
import type { NamedExercise } from '../model/named-exercise';
import { type CardSettings, type WorkoutSet } from '../model/workout';
import { isDone } from './card-sets';
import type { PastTimes } from './past-times';
import { workingSetsOf } from './set-kinds';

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
  const { distanceUnit, restSec, timerMode, sides } = resolveSettings(exercise, defaults);
  return {
    ...recordingOf(exercise),
    ...resolveSteps(exercise, defaults),
    distanceUnit,
    restSec,
    timerMode,
    sides,
  };
};

/** The times a new card may start from, the first one there is, by how the exercise enters without a program. */
export const START_FROM = {
  /** By «+ Упражнение». */
  Added: [NUMBERS_FROM.Best, NUMBERS_FROM.Last],
  /** With a workout of the history that is repeated. */
  Repeated: [NUMBERS_FROM.Last, NUMBERS_FROM.Best],
} as const satisfies Readonly<Record<string, readonly NumbersFrom[]>>;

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
 * The `sets` of a replaced exercise as another one may take them (requirements 5.5): their repetitions, when both have
 * any, and nothing else. A weight of one means nothing for the other.
 */
export const setsForAnother = <S extends Pick<SetValues, 'reps'>>(
  replaced: Recording,
  sets: readonly S[],
  exercise: Recording,
): readonly (S & SetValues)[] => {
  const hasReps = [replaced, exercise].every((one) => plannedFieldsOf(one).includes('reps'));
  return sets.map((set) => ({ ...set, ...EMPTY_SET_VALUES, reps: hasReps ? set.reps : null }));
};

/** The working sets of a card that are not done, as a plan has them. */
export const setsLeftOf = (
  replaced: { readonly card: Recording; readonly sets: readonly WorkoutSet[] },
  exercise: Recording,
): readonly SetValues[] =>
  setsForAnother(
    replaced.card,
    workingSetsOf(replaced.sets)
      .filter((set) => !isDone(set))
      .map(withCountedReps),
    exercise,
  );

/**
 * Whether an exercise takes the sets of the one it replaces: it was never done, and nobody gave it any in the library
 * (requirements 5.5). It is the same in a workout and in a program (requirements 6.2).
 */
export const takesReplaced = ({ past, library }: Pick<StartSources, 'past' | 'library'>): boolean =>
  START_FROM.Added.every((from) => past[from] === null) && isWithoutSets(library);

/** What the sets of a card are to hold, in the units it was entered in. */
type GivenSet = GivenValues & { readonly id: string };

export type Start = {
  readonly numbersFrom: NumbersFrom | null;
  readonly sets: GivenSet[];
  /** Of the last time by itself, wherever the numbers are from (PastTimes). */
  readonly warmUp: GivenSet[];
};

/** Each of the numbers for a set of its own. */
export const givenSets = (numbers: readonly GivenValues[], newId: () => string): GivenSet[] =>
  numbers.map((values) => ({ id: newId(), ...givenValuesSchema.parse(values) }));

/**
 * The sets a new card starts with, and where they are from (requirements 3.2 «Без программы», «Повторить тренировку»): the
 * done ones of the first of the times `from` that there is, those of the library when it was never done, those
 * left of the exercise it replaces when nobody gave it any in the library, and one empty set without all of
 * them; and its warm-up. This is the one place that chooses the source.
 */
export const startSets = (
  { past, library, replaced = [] }: StartSources,
  newId: () => string,
  from: readonly NumbersFrom[] = START_FROM.Added,
): Start => {
  const numbersFrom = from.find((time) => past[time] !== null) ?? null;
  const own = replaced.length > 0 && takesReplaced({ past, library }) ? replaced : library;
  const sets = (numbersFrom === null ? null : past[numbersFrom])?.sets ?? own;
  return {
    numbersFrom,
    sets: givenSets(
      setsOrNew(sets, () => ''),
      newId,
    ),
    warmUp: givenSets(past.warmUp, newId),
  };
};
