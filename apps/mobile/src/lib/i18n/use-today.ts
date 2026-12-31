import { localDayOf } from '@setvik/shared/workout';
import { useCallback, useEffect, useState } from 'react';

import { systemClock, systemZone } from '../runtime/system-clock';
import { watchReturn } from './watch-return';

const readToday = (): string => localDayOf(systemClock(), systemZone);

type Today = {
  readonly today: string;
  /** For a tap that depends on the day: reads it now, and `today` is that one from then on. One stable function. */
  readonly readAgain: () => string;
};

/**
 * The day it is on the phone, read once and again when the app returns: no render asks for it, for the zone is slow to
 * ask for (systemZone), and nothing waits for midnight.
 */
export const useToday = (): Today => {
  const [today, setToday] = useState(readToday);
  const readAgain = useCallback(() => {
    const now = readToday();
    setToday(now);
    return now;
  }, []);
  useEffect(() => watchReturn(readAgain), [readAgain]);
  return { today, readAgain };
};
