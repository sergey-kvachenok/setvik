import { COMMAND_KIND } from '@setvik/shared/commands';
import { endedByStop } from '@setvik/shared/workout';

import { readAppState } from '@/lib/store/use-app-store';
import type { useGesture } from '@/lib/store/use-gesture';

import { readRunningSet } from '../lib/read-workout';
import { followEnd } from './follow-end';

/** Ends the set that runs, by «Стоп» or at 0: one command decides what is recorded of it. */
export const endTimedSet = (gesture: ReturnType<typeof useGesture>): void => {
  const running = readAppState(readRunningSet);
  if (running === null) return;
  let endedAt = '';
  const isEnded = gesture({
    kind: COMMAND_KIND.EndTimedSet,
    payload: ({ now }) => {
      endedAt = now;
      return { id: running.set.id, endedAt };
    },
  });
  if (isEnded) followEnd(running, endedByStop(running.run, endedAt));
};
