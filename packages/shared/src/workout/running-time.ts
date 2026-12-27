import { MS_PER_SECOND } from '../model/constants';
import type { Workout } from '../model/workout';

/**
 * How long a workout has run at `until`, in ms of the clock: whole seconds from its start without its pauses. Of
 * one that is paused `until` is where its time stands, and of a finished one its end, which gives its duration
 * (requirements 3.2). A clock set back gives none, never less.
 */
export const runningSecondsOf = (
  { startedAt, pausedSec }: Pick<Workout, 'startedAt' | 'pausedSec'>,
  until: number,
): number => Math.max(0, Math.floor((until - Date.parse(startedAt)) / MS_PER_SECOND) - pausedSec);
