import { COMMAND_KIND, type PayloadOf } from '@tally/shared/commands';
import { useContext, useMemo } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';
import { useGesture } from '@/lib/store/use-gesture';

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
            gesture({
              kind: COMMAND_KIND.MoveRestEnd,
              payload: ({ now }) => ({ setId, bySec, movedAt: now }),
            });
          },
          { isRepeated: true },
        );
      },
      /** «Начать подход». What stands under the bar comes under the finger: a second fast tap is not for it. */
      end: () => {
        oneAtATime(() => {
          if (!takeFocusedField()) return;
          gesture({
            kind: COMMAND_KIND.EndRest,
            payload: ({ now }) => ({ setId, endedAt: now }),
          });
        });
      },
    }),
    [gesture, oneAtATime, setId],
  );
};
