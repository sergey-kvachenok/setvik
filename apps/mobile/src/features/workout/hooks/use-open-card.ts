import { useCallback } from 'react';

import { useSettledTap } from '@/components/ui';

import { openExercise } from './open-other-card';

/** The tap that opens an exercise of the workout: what is being typed is taken first. */
export const useOpenCard = (workoutId: string): ((id: string) => void) => {
  const settledTap = useSettledTap();
  return useCallback(
    (id) => {
      settledTap(() => {
        openExercise(workoutId, id);
      });
    },
    [settledTap, workoutId],
  );
};
