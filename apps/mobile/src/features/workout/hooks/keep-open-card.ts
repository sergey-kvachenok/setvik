import { readAppState } from '@/lib/store/use-app-store';

import { selectOpenCardId } from '../lib/read-workout';
import { keepOpen, readWorkoutUi } from './workout-ui-store';

/**
 * The open card of a workout stays open. After a start of the app it is open only because the turn is in it,
 * and a command may move the turn to another.
 */
export const keepOpenCard = (workoutId: string): void => {
  const openId = readAppState((state) =>
    selectOpenCardId(state, workoutId, readWorkoutUi().openedId),
  );
  if (openId !== null) keepOpen(openId);
};
