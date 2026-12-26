import { MS_PER_SECOND } from '@tally/shared/model';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { systemClock } from '@/lib/runtime/system-clock';
import { isAppActive, watchActivity } from '@/lib/runtime/watch-activity';

const now = (): number => systemClock().getTime();

/** The whole seconds from an instant to `at`, which is in ms; below zero before it. */
export const secondsFrom = (instant: string, at: number): number =>
  Math.floor((at - Date.parse(instant)) / MS_PER_SECOND);

/**
 * The time, in ms, read again at each whole second counted from `instant`, before it and after. It goes on
 * only while its screen is in front and the app is in the foreground; coming back shows the time it is.
 */
export const useNow = (instant: string): number => {
  const [at, setAt] = useState(now);
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout> | null = null;
      const stop = () => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
      };
      const tick = () => {
        const read = now();
        setAt(read);
        // To the next whole second, so that no tick is late by those before it.
        const next = Date.parse(instant) + (secondsFrom(instant, read) + 1) * MS_PER_SECOND;
        timer = setTimeout(tick, next - read);
      };
      if (isAppActive()) tick();
      const stopWatching = watchActivity({ onForeground: tick, onBackground: stop });
      return () => {
        stopWatching();
        stop();
      };
    }, [instant]),
  );
  return at;
};
