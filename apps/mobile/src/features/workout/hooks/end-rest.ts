import { COMMAND_KIND } from '@setvik/shared/commands';

import type { useGesture } from '@/lib/store/use-gesture';

import { openRunningSet } from './open-running-set';

/** Ends the rest after the set `setId`, by «Начать подход» or, when it leads on, at its 0. */
export const endRest = (gesture: ReturnType<typeof useGesture>, setId: string): void => {
  const isEnded = gesture({
    kind: COMMAND_KIND.EndRest,
    payload: ({ now }) => ({ setId, endedAt: now, goesOn: true }),
  });
  if (isEnded) openRunningSet();
};
