import type { WallTime } from '@setvik/shared/i18n';
import { localDayOf } from '@setvik/shared/workout';
import { useSyncExternalStore } from 'react';

import { systemClock, systemZone } from '../runtime/system-clock';
import { watchActivity } from '../runtime/watch-activity';
import { timeOfDay } from './time-of-day';
import { useLocale } from './use-messages';

const watchReturn = (onForeground: () => void): (() => void) =>
  watchActivity({ onForeground, onBackground: () => undefined });

/**
 * A stored time as the clock and the calendar of the phone show it: in its zone and in its 12 or 24 hours, with
 * the day it was and the day it is now. All of it is read again when the app returns, and nothing waits for
 * midnight. For a place that no gesture renders: the zone is slow to ask for (systemZone).
 */
export const useWallTime = (at: string): WallTime => {
  const locale = useLocale();
  const time = useSyncExternalStore(watchReturn, () => timeOfDay(locale, at));
  const day = useSyncExternalStore(watchReturn, () => localDayOf(new Date(at), systemZone));
  const today = useSyncExternalStore(watchReturn, () => localDayOf(systemClock(), systemZone));
  return { time, day, today };
};
