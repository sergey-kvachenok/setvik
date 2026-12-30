import { COMMAND_KIND } from '@setvik/shared/commands';
import { useCallback } from 'react';

import { takeFocusedField } from '@/components/ui';
import { useGesture } from '@/lib/store/use-gesture';

/** A drag that ended over another order of the workouts; «Следующая» stays with its workout (requirements 6.1). */
export const useOrderWorkouts = (programId: string): ((order: readonly string[]) => void) => {
  const gesture = useGesture();
  return useCallback(
    (order) => {
      takeFocusedField();
      const payload = { programId, order: [...order] };
      gesture({ kind: COMMAND_KIND.OrderProgramWorkouts, payload }, { undoable: false });
    },
    [gesture, programId],
  );
};
