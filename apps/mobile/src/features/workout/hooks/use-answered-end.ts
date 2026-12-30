import { readAskedAbout } from '@setvik/shared/workout';
import { useNavigation } from 'expo-router';
import { useEffect, useRef } from 'react';

import { systemClock } from '@/lib/runtime/system-clock';
import { selectIsRead } from '@/lib/store/selectors';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';

import { selectIsStillAsked, selectIsZeroUnwritten, selectZeroAt } from '../lib/read-workout';

/** What of the screen's navigation object is used. */
type OwnParams = {
  readonly setParams: (params: { readonly asked: undefined; readonly end: undefined }) => void;
};

/**
 * The end the notification offered, which opened «Сегодня» with what was `asked`: `onEnd` hears of it once, when the
 * rows are read and what the timer did by itself is written, and never of a button that is too old.
 */
export const useAnsweredEnd = (asked: string | undefined, onEnd: () => void): void => {
  const isRead = useAppStore(selectIsRead);
  // A 0 that passed is written by another place (useTimerZero), which moves this.
  const zeroAt = useAppStore(selectZeroAt);
  const navigation = useNavigation<OwnParams>();
  /** The answer that was taken, until the route is without it. */
  const taken = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (asked === undefined) taken.current = undefined;
    if (asked === taken.current || asked === undefined || !isRead) return;
    const now = systemClock();
    if (readAppState((state) => selectIsZeroUnwritten(state, now.getTime()))) return;
    taken.current = asked;
    // The next tap on such a button is another answer, also when it says the same. Not by `router`: that one drops it
    // until the navigators are mounted, as in the first commit of an app whose rows a task has read already.
    navigation.setParams({ asked: undefined, end: undefined });
    const about = readAskedAbout(asked);
    if (about === null) return;
    if (readAppState((state) => selectIsStillAsked(state, about, now.toISOString()))) onEnd();
  }, [asked, isRead, zeroAt, navigation, onEnd]);
};
