import type { Workout } from '@setvik/shared/model';
import { canRunAgain } from '@setvik/shared/workout';
import { useCallback, useMemo, useState } from 'react';

import { useToday } from '@/lib/i18n/use-today';
import { systemZone } from '@/lib/runtime/system-clock';
import { readHistoryPage } from '@/lib/store/past-workouts';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';

import { useHistoryRead } from './use-history-read';

type Offers = {
  /** «Продолжить тренировку». */
  readonly canGoOn: boolean;
  /** «Повторить тренировку». */
  readonly canRepeat: boolean;
};

const isSame = (a: Offers, b: Offers): boolean =>
  a.canGoOn === b.canGoOn && a.canRepeat === b.canRepeat;

/**
 * What of a workout of the history may be begun from it now (requirements 7.1). Once it is gone and only still drawn, it
 * is what it was. `isStillToday`: the same of «Продолжить» for its tap, for the day may be over by then.
 */
export const usePastOffers = (
  workout: Workout,
  isGone: boolean,
): Offers & { readonly isStillToday: () => boolean } => {
  const { today, readAgain } = useToday();
  const read = useHistoryRead(() => readHistoryPage(null, 1));
  const last = (read.ok ? read.value[0] : null) ?? null;
  const isAnyRunning = useAppStore((state) => selectRunningWorkout(state) !== null);
  const canGoOnAt = useCallback(
    (day: string) => canRunAgain(workout, { last, isAnyRunning, today: day, zone: systemZone }),
    [workout, last, isAnyRunning],
  );
  // The zone is slow to ask for, so not by every render (useToday).
  const canGoOn = useMemo(() => canGoOnAt(today), [canGoOnAt, today]);
  const offers = { canGoOn, canRepeat: !isAnyRunning };
  const [shown, setShown] = useState<Offers>(offers);
  if (!isGone && !isSame(shown, offers)) setShown(offers);
  return {
    ...(isGone ? shown : offers),
    isStillToday: () => canGoOnAt(readAgain()),
  };
};
