import type { SetValues } from '../model/exercise';
import { startSets } from '../workout/entry';
import { NO_PAST_TIMES } from '../workout/past-times';
import { roundsOf } from '../workout/superset';

type PlannedSet = SetValues & { readonly id: string };

/**
 * The sets of an exercise of a program, by those the library has of it: what its row says, and what a workout begun from
 * it starts with, never the best or the last time (requirements 3.2, 6.2). None in the library is one empty set.
 */
export const programSets = (
  library: readonly SetValues[],
  newId: () => string,
): readonly PlannedSet[] => startSets({ past: NO_PAST_TIMES, library }, newId).sets;

/** How many rounds a superset of a program has, by the sets the library has of each of its exercises. */
export const programRounds = (libraries: readonly (readonly SetValues[])[]): number =>
  roundsOf(libraries.map((library) => programSets(library, () => '').length));
