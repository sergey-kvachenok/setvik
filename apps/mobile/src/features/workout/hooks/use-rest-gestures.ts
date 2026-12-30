import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import type { WorkoutExercise } from '@setvik/shared/model';
import { useContext, useMemo } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';
import { useGesture } from '@/lib/store/use-gesture';

import { endRest } from './end-rest';
import { openToDo } from './open-other-card';
import { openRunningSet } from './open-running-set';

/** What the user does to the rest that runs after the set `setId`. */
export const useRestGestures = (setId: string) => {
  const gesture = useGesture();
  const oneAtATime = useContext(OneAtATimeContext);
  return useMemo(
    () => ({
      /** «−15 с», «+15 с»: as often as they are tapped, but for a second fast tap of what brought the bar. */
      move: (bySec: PayloadOf<typeof COMMAND_KIND.MoveRestEnd>['bySec']) => {
        oneAtATime(
          () => {
            const isMoved = gesture({
              kind: COMMAND_KIND.MoveRestEnd,
              payload: ({ now }) => ({ setId, bySec, movedAt: now }),
            });
            // «−15 с» past the end of a rest that leads on begins the next set.
            if (isMoved) openRunningSet();
          },
          { isRepeated: true },
        );
      },
      /** «Начать подход». What stands under the bar comes under the finger: a second fast tap is not for it. */
      end: () => {
        oneAtATime(() => {
          if (takeFocusedField()) endRest(gesture, setId);
        });
      },
      /**
       * «Перейти к этому упражнению» of another one: the rest ends the same way, but the next set of its exercise does
       * not begin, and `card` is open to be done. «Готово» comes under the finger. A rest another gesture had
       * ended, or that had led to its next set, is refused, and nothing opens; one past its 0 that still waits is not.
       */
      leaveFor: ({ id, workoutId }: Pick<WorkoutExercise, 'id' | 'workoutId'>) => {
        oneAtATime(() => {
          if (!takeFocusedField()) return;
          const isLeft = gesture({
            kind: COMMAND_KIND.EndRest,
            payload: ({ now }) => ({ setId, endedAt: now, goesOn: false }),
          });
          if (isLeft) openToDo(workoutId, id);
        });
      },
    }),
    [gesture, oneAtATime, setId],
  );
};
