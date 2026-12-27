import { MESSAGE_KEY, restMessage } from '@tally/shared/i18n';
import { APP_ROUTES, type CurrentRest } from '@tally/shared/model';
import { createURL } from 'expo-linking';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { systemClock } from '@/lib/runtime/system-clock';
import { selectIsRead, selectSettings } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';
import { isBySound } from '@/lib/timer-signal/timer-signal';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';

import { isEndSignalled } from '../lib/is-end-signalled';
import { selectRestingId, selectRunningRest } from '../lib/read-workout';
import { useCardName } from './use-card';

/** What failed in the native code by itself, for as long as the app runs. */
const useSignalFailures = (): void => {
  useLayoutEffect(() => {
    const listener = timerSignal?.addListener('onFailure', ({ detail }) => {
      reportError(ERROR_KIND.Signal, 'the phone did not signal', detail);
    });
    return () => listener?.remove();
  }, []);
};

/** Asks for the notifications as the first rest begins; true from when they are allowed. */
const useNotificationsAsked = (restsAfter: string | undefined): boolean => {
  const [isAllowed, setAllowed] = useState(false);
  useEffect(() => {
    if (timerSignal === null || restsAfter === undefined) return;
    timerSignal.askForNotificationsOnce().then(
      (allowed) => {
        if (allowed) setAllowed(true);
      },
      (error: unknown) => {
        reportError(ERROR_KIND.Signal, 'the notifications were not asked for', error);
      },
    );
  }, [restsAfter]);
  return isAllowed;
};

/**
 * The one place that tells the phone's own code of the rest (decisions/workout-screen.md, "How the end of a
 * rest is signalled"). It follows what the store has, which is what was written: a gesture that rolled back
 * changes nothing here. Until the store is read it says nothing, so a start stops no signal that waits.
 */
export const useRestSignal = (): void => {
  useSignalFailures();
  const t = useMessages();
  const runningText = useFormatMessage()(
    restMessage(useCardName(useAppStore(selectRestingId) ?? '')),
  );
  const overText = t(MESSAGE_KEY.WorkoutRestOver);
  const channelName = t(MESSAGE_KEY.Rest);
  const withSound = isBySound(useAppStore(selectSettings)?.timerSignal);
  const isRead = useAppStore(selectIsRead);
  const rest = useAppStore(selectRunningRest);
  // A line that was refused until now is shown once it is told of again.
  const isAllowed = useNotificationsAsked(rest?.setId);
  const told = useRef<CurrentRest | null>(null);
  useLayoutEffect(() => {
    if (timerSignal === null || !isRead) return;
    const before = told.current;
    told.current = rest;
    try {
      if (rest === null) {
        timerSignal.stop();
        return;
      }
      timerSignal.follow({
        endsAt: Date.parse(rest.endsAt),
        isSignalled: isEndSignalled(rest, before, systemClock().getTime()),
        withSound,
        runningText,
        overText,
        channelName,
        url: createURL(APP_ROUTES.workout()),
      });
    } catch (error) {
      reportError(ERROR_KIND.Signal, 'the phone was not told of the rest', error);
    }
  }, [isRead, rest, withSound, runningText, overText, channelName, isAllowed]);
};
