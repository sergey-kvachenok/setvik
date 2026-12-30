import { COMMAND_KIND } from '@setvik/shared/commands';
import type { SetTimerMode, WorkoutExercise } from '@setvik/shared/model';
import { endedBySwitch } from '@setvik/shared/workout';
import { useCallback } from 'react';

import { takeFocusedField } from '@/components/ui';
import { readAppState } from '@/lib/store/use-app-store';

import { readRunningSet } from '../lib/read-workout';
import { followEnd } from './follow-end';
import { useCardGesture } from './use-card-gesture';

/** «По таймеру | До остановки» of a card. A set that runs may end by it, and the turn goes on then. */
export const useTimerMode = ({
  id,
  timerMode,
}: Pick<WorkoutExercise, 'id' | 'timerMode'>): ((mode: SetTimerMode) => void) => {
  const gesture = useCardGesture(id);
  return useCallback(
    (mode) => {
      if (!takeFocusedField() || mode === timerMode) return;
      const running = readAppState(readRunningSet);
      let changedAt = '';
      const isChanged = gesture({
        kind: COMMAND_KIND.ChangeWorkoutTimerMode,
        payload: ({ now }) => {
          changedAt = now;
          return { id, timerMode: mode, changedAt };
        },
      });
      if (!isChanged || running === null) return;
      const end = endedBySwitch(running.run, mode, changedAt);
      if (end !== null) followEnd(running, end);
    },
    [gesture, id, timerMode],
  );
};
