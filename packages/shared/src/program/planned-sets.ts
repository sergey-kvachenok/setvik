import { areNewSets, isWithoutSets } from '../exercise/exercise-form';
import type { Recording } from '../exercise/exercise-type';
import { allowedSets } from '../exercise/recorded-form';
import { withCountedReps } from '../exercise/sides';
import {
  type GivenValues,
  type PlannedSet,
  plannedSetOf,
  type SetNumbers,
  type SetValues,
} from '../model/exercise';
import type { CardSettings, WorkoutSet } from '../model/workout';
import { withUnits } from '../workout/card-sets';
import { setsForAnother, startSets, takesReplaced } from '../workout/entry';
import { NO_PAST_TIMES, type PastTimes } from '../workout/past-times';
import { workingSetsOf } from '../workout/set-kinds';
import { roundsOf } from '../workout/superset';
import { setsInProgram } from './program-exercise';

type StartingSet = GivenValues & { readonly id: string };

/** The sets the library has of an exercise, and those it has of its own in a program. */
export type SetsOfEach<S extends SetValues = SetValues> = {
  readonly library: readonly S[];
  readonly own: readonly S[];
};

/**
 * The sets of an exercise of a program: what its row says, and what a workout begun from it starts with, never the best
 * or the last time (requirements 3.2, 6.2). None of either is one empty set.
 */
export const programSets = (
  { library, own }: SetsOfEach,
  newId: () => string,
): readonly StartingSet[] =>
  startSets({ past: NO_PAST_TIMES, library: setsInProgram(library, own) }, newId).sets;

/** How many rounds a superset of a program has, by the sets of each of its exercises. */
export const programRounds = (exercises: readonly SetsOfEach[]): number =>
  roundsOf(exercises.map((sets) => programSets(sets, () => '').length));

/** These as the sets an exercise has of its own; none when they are those of a new one: they say nothing. */
const asOwnSets = (
  sets: readonly Omit<PlannedSet, 'id'>[],
  newId: () => string,
): readonly PlannedSet[] =>
  areNewSets(sets) ? [] : sets.map((set) => plannedSetOf({ ...set, id: newId() }));

/** An exercise that enters in place of another: what it records, its times in the history, its sets in the library. */
type Entering = {
  readonly exercise: Recording;
  readonly past: PastTimes;
  readonly library: readonly SetValues[];
};

/**
 * The sets of its own that an exercise has in a program where it replaces another (requirements 5.5, 6.2): as many as
 * that one has there, with their repetitions, when nobody ever gave it any. None: they are the library's.
 */
export const setsOfReplaced = (
  replaced: { readonly exercise: Recording; readonly sets: SetsOfEach<PlannedSet> },
  { exercise, past, library }: Entering,
  newId: () => string,
): readonly PlannedSet[] => {
  if (!takesReplaced({ past, library })) return [];
  const { library: inLibrary, own } = replaced.sets;
  const taken = setsForAnother(replaced.exercise, setsInProgram(inLibrary, own), exercise);
  return asOwnSets(taken, newId);
};

/**
 * The sets of its own that an exercise has in a program it comes into with the finish of a workout (requirements 3.2
 * «Состав в программу»): the working ones of its card there, done and not done, with the weaker side, when nobody
 * ever gave it any. None: they are the library's. `exercise`: as the library has it now; what it does not record any
 * more is left out.
 */
export const setsOfCardInProgram = (
  {
    card,
    sets,
  }: {
    readonly card: CardSettings;
    readonly sets: readonly (SetNumbers & Pick<WorkoutSet, 'isWarmUp'>)[];
  },
  { exercise, library }: Omit<Entering, 'past'>,
  newId: () => string,
): readonly PlannedSet[] => {
  if (!isWithoutSets(library)) return [];
  const today = allowedSets(
    exercise,
    workingSetsOf(sets).map((set) => withUnits(card, withCountedReps(set))),
  );
  return asOwnSets(
    today.map((set) => ({ ...set, isCustomized: false })),
    newId,
  );
};
