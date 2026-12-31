import type { COMMAND_KIND, PayloadOf } from '@setvik/shared/commands';
import { exerciseKeyOf, isStanding } from '@setvik/shared/model';
import { type LineupChange, lineupOf, setsOfCardInProgram } from '@setvik/shared/program';

import { archiveOf, readLibraryExercise } from '@/features/library';
import type { Catalog } from '@/lib/db/catalog-view';
import type { AppState } from '@/lib/store/app-state';
import { readExercises } from '@/lib/store/program-selectors';
import { readLibrarySets } from '@/lib/store/selectors';

import { readCards, readSets, selectIsOfProgram } from './read-workout';

const readStanding = (state: AppState) =>
  readCards(state, state.runningWorkout?.id ?? '').filter(isStanding);

/**
 * How the exercises of the running workout differ from its workout of the program as it is now (requirements 5.5); none
 * also when it is of no program, or that workout is gone.
 */
export const readLineupChanges = (state: AppState, catalog: Catalog): readonly LineupChange[] => {
  if (!selectIsOfProgram(state)) return [];
  const rows = readExercises(state, state.runningWorkout?.programWorkoutId ?? '');
  return lineupOf(
    readStanding(state),
    rows,
    (card) => archiveOf(catalog, state, exerciseKeyOf(card) ?? '') === null,
  ).changes;
};

type Lineup = NonNullable<PayloadOf<typeof COMMAND_KIND.FinishWorkout>['lineup']>;

/** What each exercise of the running workout would be in its program if it is new there: FinishWorkout says which are. */
export const readNewInProgram = (state: AppState, newId: () => string): Lineup =>
  readStanding(state).map((card) => {
    const key = exerciseKeyOf(card) ?? '';
    const library = readLibrarySets(state, key);
    const sets = setsOfCardInProgram(
      { card, sets: readSets(state, card.id) },
      { exercise: readLibraryExercise(state, key), library },
      newId,
    );
    return { cardId: card.id, id: newId(), sets: [...sets] };
  });
