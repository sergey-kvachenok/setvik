import { ACTIVITY, type Activity, activityOf, whatRunsOf } from '@tally/shared/workout';
import { useSyncExternalStore } from 'react';

import { systemClock } from '@/lib/runtime/system-clock';
import { isAppActive, watchActivity } from '@/lib/runtime/watch-activity';
import { readAppState, watchAppState } from '@/lib/store/use-app-store';

import { readRunningTimer } from '../lib/read-workout';

/** What the running workout is at `at`; null: none runs. */
const readActivity = (at: Date): Activity | null =>
  readAppState((state) => {
    const { runningWorkout, currentTimer } = state;
    const runs = whatRunsOf(currentTimer, readRunningTimer(state) ?? undefined);
    return runningWorkout && activityOf(runningWorkout, runs, at.toISOString());
  });

/**
 * Since when the running workout is paused, which is where its time stands (requirements 5.8); null: it is not.
 * Nothing says so but the time.
 */
export const readPausedSince = (): string | null => {
  const activity = readActivity(systemClock());
  return activity?.state === ACTIVITY.Paused ? activity.standsAt : null;
};

/**
 * Tells when that may have changed: with the store, with the return of the app, and at the moment of the pause,
 * which one timer waits for while the app is in front.
 */
const watchPause = (tell: () => void): (() => void) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const wait = () => {
    clearTimeout(timer);
    if (!isAppActive()) return;
    tell();
    const now = systemClock();
    const pausesAt = readActivity(now)?.pausesAt ?? null;
    const left = pausesAt === null ? 0 : Date.parse(pausesAt) - now.getTime();
    if (left > 0) timer = setTimeout(wait, left);
  };
  wait();
  const stopWatching = watchActivity({
    onForeground: wait,
    onBackground: () => {
      clearTimeout(timer);
    },
  });
  const unsubscribe = watchAppState(wait);
  return () => {
    clearTimeout(timer);
    stopWatching();
    unsubscribe();
  };
};

/** The same, followed; a component renders only when it changes. */
export const usePausedSince = (): string | null =>
  useSyncExternalStore(watchPause, readPausedSince);
