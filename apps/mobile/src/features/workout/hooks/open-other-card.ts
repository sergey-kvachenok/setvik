import type { Turn } from '@setvik/shared/workout';

import { readAppState } from '@/lib/store/use-app-store';

import {
  readSetToDo,
  readTurnToOpen,
  selectOpenCardId,
  selectOpenSetId,
} from '../lib/read-workout';
import { openCard, openSet, readWorkoutUi } from './workout-ui-store';

/** Opens a card of the workout; the one that is left keeps the set it stands at (requirements 5.2). */
export const openOtherCard = (workoutId: string, id: string): void => {
  const { openedId, setIds } = readWorkoutUi();
  const left = readAppState((state) => {
    const cardId = selectOpenCardId(state, workoutId, openedId);
    if (cardId === null) return null;
    const setId = selectOpenSetId(state, workoutId, cardId, setIds[cardId] ?? null);
    return setId === null ? null : { cardId, setId };
  });
  openCard(id, left);
};

/** Opens the exercise of a turn at its set. */
export const openTurn = (workoutId: string, turn: Turn): void => {
  openOtherCard(workoutId, turn.cardId);
  openSet(turn);
};

/** The set of a card to go on with, from the set it stands at; null: every set of it is done. */
export const setToDoOf = (workoutId: string, cardId: string): string | null =>
  readAppState((state) =>
    readSetToDo(state, workoutId, cardId, readWorkoutUi().setIds[cardId] ?? null),
  );

/** Opens a card at that set, if there is one. */
export const openSetToDo = (workoutId: string, cardId: string): void => {
  const setId = setToDoOf(workoutId, cardId);
  if (setId !== null) openSet({ cardId, setId });
};

/**
 * Opens an exercise to be done now: at the set it was left at, unless that one is done, and one of a superset where
 * the superset goes on. With every set done it only opens.
 */
export const openToDo = (workoutId: string, id: string): void => {
  openExercise(workoutId, id);
  openSetToDo(workoutId, readWorkoutUi().openedId ?? id);
};

/** Opens an exercise where it was left; one of a superset where the superset goes on (requirements 5.6). */
export const openExercise = (workoutId: string, id: string): void => {
  const turn = readAppState((state) => readTurnToOpen(state, id));
  if (turn === null) openOtherCard(workoutId, id);
  else openTurn(workoutId, turn);
};
