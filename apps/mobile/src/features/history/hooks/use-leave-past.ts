import { useCallback } from 'react';

import { usePastInFront } from '@/features/workout';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';

/**
 * How the screen of a workout leaves that is none of the history any more: back to «История». One that runs again does not
 * leave by itself: who opens the running one closes this screen first (goToRestored).
 */
export const useLeavePast = (id: string, goBack: () => void): (() => void) => {
  usePastInFront(id, goBack);
  return useCallback(() => {
    if (readAppState(selectRunningWorkout)?.id !== id) goBack();
  }, [id, goBack]);
};
