import { COMMAND_KIND } from '@setvik/shared/commands';
import { useCallback, useContext } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';

import { endTimedSet } from './end-timed-set';
import { useCardGesture } from './use-card-gesture';

/**
 * «Старт» and «Стоп» of a set that is timed. One comes under the finger that tapped the other, and a second
 * fast tap is for neither.
 */
export const useRunGestures = (cardId: string, setId: string) => {
  const gesture = useCardGesture(cardId);
  const oneAtATime = useContext(OneAtATimeContext);
  const start = useCallback(() => {
    oneAtATime(() => {
      if (!takeFocusedField()) return;
      gesture({
        kind: COMMAND_KIND.StartTimedSet,
        payload: ({ now }) => ({ id: setId, startedAt: now }),
      });
    });
  }, [gesture, oneAtATime, setId]);
  const stop = useCallback(() => {
    oneAtATime(() => {
      // A distance still being typed goes with the set. One that is refused is said, and the set ends all the same.
      takeFocusedField();
      endTimedSet(gesture);
    });
  }, [gesture, oneAtATime]);
  return { start, stop };
};
