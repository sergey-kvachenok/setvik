import { formatTimeOfDay } from '@setvik/shared/i18n';
import type { Locale } from '@setvik/shared/model';
import { getCalendars } from 'expo-localization';

import { systemZone } from '../runtime/system-clock';

/** A stored time as the clock of the phone shows it now: in its zone, which is slow to ask for, and in its 12 or 24 hours. */
export const timeOfDay = (locale: Locale, at: string): string =>
  formatTimeOfDay(locale, at, {
    zone: systemZone,
    is24Hour: getCalendars().at(0)?.uses24hourClock !== false,
  });
