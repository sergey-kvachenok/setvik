import { COMMAND_KIND } from '@setvik/shared/commands';
import { useCallback } from 'react';

import { takeFocusedField } from '@/components/ui';
import { useGesture } from '@/lib/store/use-gesture';

import { keepOpenCard } from './keep-open-card';

/** A drag that ended over another order of the exercises (requirements 5.2). */
export const useOrderCards = (workoutId: string): ((order: readonly string[]) => void) => {
  const gesture = useGesture();
  return useCallback(
    (order) => {
      // A card that moves loses the focus. A number that is refused is said, and the order is taken all the same.
      takeFocusedField();
      keepOpenCard(workoutId);
      gesture(
        { kind: COMMAND_KIND.OrderWorkoutExercises, payload: { workoutId, order: [...order] } },
        { undoable: false },
      );
    },
    [gesture, workoutId],
  );
};
