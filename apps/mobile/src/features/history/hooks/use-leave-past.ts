import { useCallback } from 'react';

import { goToRestored } from '@/features/workout';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';

/**
 * How the screen of a workout leaves that is none of the history any more: back to «История». One that runs again, by
 * «Продолжить тренировку» or by «Отменить» of its finish, opens over it then, and not before: what the way back closes is every screen
 * over «История», the running workout too.
 */
export const useLeavePast = (id: string, goBack: () => void): (() => void) =>
  useCallback(() => {
    goBack();
    if (readAppState(selectRunningWorkout)?.id === id) goToRestored();
  }, [id, goBack]);
