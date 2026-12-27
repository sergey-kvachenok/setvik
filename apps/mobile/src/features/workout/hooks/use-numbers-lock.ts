import { MESSAGE_KEY, type MessageRef, restRunsMessage, setRunsMessage } from '@tally/shared/i18n';
import { isCardLocked } from '@tally/shared/workout';

import { useAppStore } from '@/lib/store/use-app-store';

import { selectRunningSetId, selectTimedId } from '../lib/read-workout';
import { useCardName } from './use-card';

/**
 * Why the numbers of a card cannot be chosen now (requirements 5.5): the timer of another exercise runs, or a
 * set of its own; null: they can, also during its own rest. TakeWorkoutNumbers refuses by the same.
 */
export const useNumbersLock = (cardId: string): MessageRef | null => {
  const timedId = useAppStore(selectTimedId);
  const isSet = useAppStore((state) => selectRunningSetId(state) !== null);
  const name = useCardName(timedId ?? '');
  if (isCardLocked(cardId, timedId)) return isSet ? setRunsMessage(name) : restRunsMessage(name);
  return isSet ? { key: MESSAGE_KEY.ToastStopSetFirst } : null;
};
