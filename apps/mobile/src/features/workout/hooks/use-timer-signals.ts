import { MESSAGE_KEY } from '@tally/shared/i18n';
import { APP_ROUTES } from '@tally/shared/model';
import type { TimerPlan } from '@tally/shared/workout';
import { createURL } from 'expo-linking';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { systemClock } from '@/lib/runtime/system-clock';
import { selectIsRead, selectSettings } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';
import { isBySound } from '@/lib/timer-signal/timer-signal';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';

import {
  readTimerPlan,
  selectCountOfTimed,
  selectIsTimedInSuperset,
  selectTimedId,
  selectZeroAt,
} from '../lib/read-workout';
import { endToTell, signalsToTell, type ToldTimer } from '../lib/signals-to-tell';
import { timerLines } from '../lib/timer-lines';
import { useCardName } from './use-card';

/** What failed in the native code by itself, for as long as the app runs. */
const useSignalFailures = (): void => {
  useLayoutEffect(() => {
    const listener = timerSignal?.addListener('onFailure', ({ operation, cause }) => {
      reportError(ERROR_KIND.Signal, operation, cause);
    });
    return () => listener?.remove();
  }, []);
};

/** Asks for the notifications as the first timer begins; true from when they are allowed. */
const useNotificationsAsked = (setId: string | undefined): boolean => {
  const [isAllowed, setAllowed] = useState(false);
  useEffect(() => {
    if (timerSignal === null || setId === undefined) return;
    timerSignal.askForNotificationsOnce().then(
      (allowed) => {
        if (allowed) setAllowed(true);
      },
      (error: unknown) => {
        reportError(ERROR_KIND.Signal, 'the notifications were not asked for', error);
      },
    );
  }, [setId]);
  return isAllowed;
};

/** The plan of the timer that runs; the same object until something in it changes. */
const useTimerPlan = (): TimerPlan | null => {
  const text = useAppStore((state) => JSON.stringify(readTimerPlan(state)));
  return useMemo(() => JSON.parse(text) as TimerPlan | null, [text]);
};

/** What the phone is told beside the times. */
const useWords = () => {
  const t = useMessages();
  const format = useFormatMessage();
  const name = useCardName(useAppStore(selectTimedId) ?? '');
  const count = useAppStore(selectCountOfTimed);
  const isAfterRound = useAppStore(selectIsTimedInSuperset);
  const withSound = isBySound(useAppStore(selectSettings)?.timerSignal);
  const channelName = t(MESSAGE_KEY.TimerChannel);
  return useMemo(
    () => ({ texts: { format, name, count, isAfterRound }, withSound, channelName }),
    [format, name, count, isAfterRound, withSound, channelName],
  );
};

const workoutUrl = (): string => createURL(APP_ROUTES.workout());

/** A 0 has come, and what follows it is not written yet (useTimerZero): that is told next. */
const isZeroUnwritten = (now: number): boolean => {
  const zeroAt = readAppState(selectZeroAt);
  return zeroAt !== null && Date.parse(zeroAt) <= now;
};

/**
 * The one place that tells the phone's own code of the timer (decisions/workout-screen.md, "How the signals of
 * a timer are played"). It follows what the store has, which is what was written: a gesture that rolled back
 * changes nothing here. Until the store is read it says nothing, so a start stops no signal that waits.
 */
export const useTimerSignals = (): void => {
  useSignalFailures();
  const words = useWords();
  const isRead = useAppStore(selectIsRead);
  const timer = useAppStore(({ currentTimer }) => currentTimer);
  const plan = useTimerPlan();
  // A line that was refused until now is shown once it is told of again.
  const isAllowed = useNotificationsAsked(timer?.setId);
  const told = useRef<ToldTimer | null>(null);
  useLayoutEffect(() => {
    const now = systemClock().getTime();
    if (timerSignal === null || !isRead || isZeroUnwritten(now)) return;
    const before = told.current;
    const { texts, ...rest } = words;
    try {
      if (timer === null || plan === null) {
        told.current = null;
        const end = endToTell(before, now);
        if (end === null) timerSignal.stop();
        else timerSignal.follow({ signals: [end], lines: [], ...rest, url: workoutUrl() });
        return;
      }
      const signals = signalsToTell(timer, plan.signals, { told: before, now });
      told.current = { timer, signals, at: now };
      const lines = timerLines(plan.phases, now, texts);
      timerSignal.follow({ signals, lines, ...rest, url: workoutUrl() });
    } catch (error) {
      reportError(ERROR_KIND.Signal, 'the phone was not told of the timer', error);
    }
  }, [isRead, timer, plan, words, isAllowed]);
};
