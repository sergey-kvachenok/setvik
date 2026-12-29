import { COMMAND_KIND } from '@tally/shared/commands';
import { MESSAGE_KEY } from '@tally/shared/i18n';
import { useMemo } from 'react';

import { takeFocusedField } from '@/components/ui';
import { showDone } from '@/lib/store/show-message';
import { useGesture } from '@/lib/store/use-gesture';

/** What is done to the exercises of a program workout; all is saved at once (requirements 6.2). */
export const useExerciseGestures = (programWorkoutId: string) => {
  const gesture = useGesture();
  return useMemo(
    () => ({
      /** A drag that ended over another order. */
      order: (order: readonly string[]): void => {
        // The name that is typed in the heading stays typed: a refused one is said, and the order is taken all the same.
        takeFocusedField();
        const payload = { programWorkoutId, order: [...order] };
        gesture({ kind: COMMAND_KIND.OrderProgramExercises, payload }, { undoable: false });
      },
      /** «Суперсет с…», and an exercise dragged onto another. */
      join: (id: string, withId: string): void => {
        takeFocusedField();
        gesture({ kind: COMMAND_KIND.JoinProgramSuperset, payload: { id, withId } });
      },
      /** «Убрать из суперсета». */
      leave: (id: string): void => {
        if (gesture({ kind: COMMAND_KIND.LeaveProgramSuperset, payload: { id } }))
          showDone({ key: MESSAGE_KEY.ToastSupersetLeft });
      },
      /** «Убрать из тренировки». */
      remove: (id: string): void => {
        gesture({ kind: COMMAND_KIND.RemoveProgramExercise, payload: { id } });
      },
    }),
    [gesture, programWorkoutId],
  );
};
