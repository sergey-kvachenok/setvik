import { useCallback, useContext } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';

import { openExercise } from './open-other-card';

/** The tap that opens an exercise of the workout: what is being typed is taken first. */
export const useOpenCard = (workoutId: string): ((id: string) => void) => {
  const oneAtATime = useContext(OneAtATimeContext);
  return useCallback(
    (id) => {
      oneAtATime(() => {
        if (takeFocusedField()) openExercise(workoutId, id);
      });
    },
    [oneAtATime, workoutId],
  );
};
