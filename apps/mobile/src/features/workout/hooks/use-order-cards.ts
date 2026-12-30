import { COMMAND_KIND } from '@setvik/shared/commands';
import { useCallback } from 'react';

import { takeFocusedField } from '@/components/ui';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { selectIsToBegin } from '../lib/read-workout';
import { keepOpenCard } from './keep-open-card';
import { openToDo } from './open-other-card';

/**
 * A drag of an exercise, or of a superset by its first one, that ended over another order (requirements 5.2). The
 * open exercise stays open, but for one dragged to the first place before anything is done: the workout begins with it.
 */
export const useOrderCards = (
  workoutId: string,
): ((order: readonly string[], draggedId: string) => void) => {
  const gesture = useGesture();
  return useCallback(
    (order, draggedId) => {
      // A card that moves loses the focus. A number that is refused is said, and the order is taken all the same.
      takeFocusedField();
      keepOpenCard(workoutId);
      const isTaken = gesture(
        { kind: COMMAND_KIND.OrderWorkoutExercises, payload: { workoutId, order: [...order] } },
        { undoable: false },
      );
      if (isTaken && order[0] === draggedId && readAppState(selectIsToBegin))
        openToDo(workoutId, draggedId);
    },
    [gesture, workoutId],
  );
};
