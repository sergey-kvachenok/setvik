import type { SetValues } from '../model/exercise';
import { startSets } from '../workout/entry';
import { NO_PAST_TIMES } from '../workout/past-times';
import { roundsOf } from '../workout/superset';
import { setsInProgram } from './program-exercise';

type PlannedSet = SetValues & { readonly id: string };

/** The sets the library has of an exercise, and those it has of its own in a program. */
export type SetsOfEach = {
  readonly library: readonly SetValues[];
  readonly own: readonly SetValues[];
};

/**
 * The sets of an exercise of a program: what its row says, and what a workout begun from it starts with, never the best
 * or the last time (requirements 3.2, 6.2). None of either is one empty set.
 */
export const programSets = (
  { library, own }: SetsOfEach,
  newId: () => string,
): readonly PlannedSet[] =>
  startSets({ past: NO_PAST_TIMES, library: setsInProgram(library, own) }, newId).sets;

/** How many rounds a superset of a program has, by the sets of each of its exercises. */
export const programRounds = (exercises: readonly SetsOfEach[]): number =>
  roundsOf(exercises.map((sets) => programSets(sets, () => '').length));
