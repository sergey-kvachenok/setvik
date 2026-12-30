import type { WorkoutExercise } from '@setvik/shared/model';
import { nextTurn } from '@setvik/shared/workout';

import { readAppState } from '@/lib/store/use-app-store';

import { readTurnCards } from '../lib/read-workout';
import { passTurn } from './workout-ui-store';

/** Opens the set whose turn it is once one of the card was done (requirements 5.2 «Готово»). */
export const passTurnAfter = ({
  id: cardId,
  workoutId,
}: Pick<WorkoutExercise, 'id' | 'workoutId'>): void => {
  passTurn(
    cardId,
    readAppState((state) => nextTurn(readTurnCards(state, workoutId), cardId)),
  );
};
