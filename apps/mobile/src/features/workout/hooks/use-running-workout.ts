import type { RunningWorkout } from '@tally/shared/model';
import { useMemo } from 'react';

import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';

export type ShownWorkout = Pick<RunningWorkout, 'id' | 'startedAt' | 'pausedSec'>;

/** The running workout as a screen shows it: every gesture writes its last action, which renders nothing here. */
export const useRunningWorkout = (): ShownWorkout | null => {
  const id = useAppStore((state) => selectRunningWorkout(state)?.id);
  const startedAt = useAppStore((state) => selectRunningWorkout(state)?.startedAt);
  const pausedSec = useAppStore((state) => selectRunningWorkout(state)?.pausedSec);
  return useMemo(
    () =>
      id === undefined || startedAt === undefined || pausedSec === undefined
        ? null
        : { id, startedAt, pausedSec },
    [id, startedAt, pausedSec],
  );
};
