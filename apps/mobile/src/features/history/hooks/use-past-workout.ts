import { useState } from 'react';

import { type PastWorkout, readPastWorkout } from '@/lib/store/past-workouts';

import { useHistoryRead } from './use-history-read';

/**
 * A workout of the history for its screen. Gone: the history has it no more, or never had it; `past` is then the last that was read
 * of it, so that the screen stays as it was until it has left. Without `past` and not gone, it could not be read.
 */
export const usePastWorkout = (
  id: string,
): { readonly past: PastWorkout | null; readonly isGone: boolean } => {
  const read = useHistoryRead(() => readPastWorkout(id));
  const now = read.ok ? read.value : null;
  const [last, setLast] = useState(now);
  if (now !== null && now !== last) setLast(now);
  const isGone = read.ok && now === null;
  return { past: isGone ? last : now, isGone };
};
