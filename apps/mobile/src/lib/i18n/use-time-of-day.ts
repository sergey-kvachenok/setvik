import { formatTimeOfDay } from '@tally/shared/i18n';
import { getCalendars } from 'expo-localization';
import { useSyncExternalStore } from 'react';

import { systemZone } from '../runtime/system-clock';
import { watchActivity } from '../runtime/watch-activity';
import { useLocale } from './use-messages';

const watchReturn = (onForeground: () => void): (() => void) =>
  watchActivity({ onForeground, onBackground: () => undefined });

/**
 * A stored time as the clock of the phone shows it: in its zone and in its 12 or 24 hours, both read again when
 * the app returns. For a place that no gesture renders: the zone is slow to ask for (systemZone).
 */
export const useTimeOfDay = (at: string): string => {
  const locale = useLocale();
  return useSyncExternalStore(watchReturn, () =>
    formatTimeOfDay(locale, at, {
      zone: systemZone,
      is24Hour: getCalendars().at(0)?.uses24hourClock !== false,
    }),
  );
};
