import { MESSAGE_KEY, type MessageKey } from '@setvik/shared/i18n';

import { useAppStore } from '@/lib/store/use-app-store';

import { selectRunningSetId, selectTimedId } from '../lib/read-workout';

type CardTimer = {
  /** The exercise whose timer runs; null: none does, or it is another one and this card does not say so. */
  readonly timedId: string | null;
  /** What TalkBack says of the timer of the card itself; null: it has none. */
  readonly timerKey: MessageKey | null;
};

/**
 * The timer that runs, as a card shows it. One that is not open knows only of its own: the others do not render
 * when a timer begins.
 */
export const useCardTimer = (cardId: string, isOpen: boolean): CardTimer => {
  const timedId = useAppStore((state) => {
    const timed = selectTimedId(state);
    return isOpen || timed === cardId ? timed : null;
  });
  const isSet = useAppStore((state) => timedId === cardId && selectRunningSetId(state) !== null);
  if (timedId !== cardId) return { timedId, timerKey: null };
  return { timedId, timerKey: isSet ? MESSAGE_KEY.WorkoutSetRuns : MESSAGE_KEY.WorkoutRestRuns };
};
