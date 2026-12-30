import { MS_PER_SECOND } from '@setvik/shared/model';
import { useEffect } from 'react';

import { watchActivity } from '@/lib/runtime/watch-activity';
import { watchAppState } from '@/lib/store/use-app-store';

import { tellQuestion } from './tell-question';

/**
 * How long after a gesture the phone is told: it asks for the zone and writes a file, which a gesture does not wait
 * for, and the question is half an hour away. An answer takes the notification away as late as that.
 */
const TOLD_AFTER_MS = MS_PER_SECOND;

/** Tells it after every change, and at once when the app goes: it may be closed next. */
export const useForgottenQuestion = (): void => {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tell = () => {
      clearTimeout(timer);
      timer = undefined;
      void tellQuestion();
    };
    const tellSoon = () => {
      timer ??= setTimeout(tell, TOLD_AFTER_MS);
    };
    tellSoon();
    const unsubscribe = watchAppState(tellSoon);
    // The zone and the clock of the phone may have changed while it was away.
    const stopWatching = watchActivity({
      onForeground: tellSoon,
      onBackground: () => {
        if (timer !== undefined) tell();
      },
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
      stopWatching();
    };
  }, []);
};
