import { COMMAND_KIND } from '@tally/shared/commands';
import type { SetTimerMode, WorkoutExercise } from '@tally/shared/model';
import { useCallback } from 'react';

import { takeFocusedField } from '@/components/ui';

import { useCardGesture } from './use-card-gesture';

/** «По таймеру | До остановки» of a card. */
export const useTimerMode = ({
  id,
  timerMode,
}: Pick<WorkoutExercise, 'id' | 'timerMode'>): ((mode: SetTimerMode) => void) => {
  const gesture = useCardGesture(id);
  return useCallback(
    (mode) => {
      if (!takeFocusedField() || mode === timerMode) return;
      gesture({
        kind: COMMAND_KIND.ChangeWorkoutTimerMode,
        payload: ({ now }) => ({ id, timerMode: mode, changedAt: now }),
      });
    },
    [gesture, id, timerMode],
  );
};
