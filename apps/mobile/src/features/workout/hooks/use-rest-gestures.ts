import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import { useContext, useMemo } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';
import { useGesture } from '@/lib/store/use-gesture';

import { endRest } from './end-rest';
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
    }),
    [gesture, oneAtATime, setId],
  );
};
