import { useCallback } from 'react';

import { selectRunningWorkout } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';

/**
 * How the screen of a workout leaves that is none of the history any more: back to «История». One that runs again does not
 * leave by itself, for its way back would close the running workout too: it goes with its tab (goToRestored).
 */
export const useLeavePast = (id: string, goBack: () => void): (() => void) =>
  useCallback(() => {
    if (readAppState(selectRunningWorkout)?.id !== id) goBack();
  }, [id, goBack]);
