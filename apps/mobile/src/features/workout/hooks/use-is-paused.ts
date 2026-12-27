import { ACTIVITY, type Activity, activityOf } from '@tally/shared/workout';
import { useSyncExternalStore } from 'react';

import { systemClock } from '@/lib/runtime/system-clock';
import { isAppActive, watchActivity } from '@/lib/runtime/watch-activity';
import { readAppState, watchAppState } from '@/lib/store/use-app-store';

/** What the running workout is at `at`; null: none runs. */
const readActivity = (at: Date): Activity | null =>
  readAppState(({ runningWorkout, currentTimer }) =>
    runningWorkout === null ? null : activityOf(runningWorkout, currentTimer, at.toISOString()),
  );

/** Whether the running workout is paused now (requirements 5.8). Nothing says so but the time. */
export const readIsPaused = (): boolean => readActivity(systemClock())?.state === ACTIVITY.Paused;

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
export const useIsPaused = (): boolean => useSyncExternalStore(watchPause, readIsPaused);
