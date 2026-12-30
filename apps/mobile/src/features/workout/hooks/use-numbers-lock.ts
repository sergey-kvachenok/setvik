import { MESSAGE_KEY, type MessageRef, restRunsMessage, setRunsMessage } from '@setvik/shared/i18n';

import { useAppStore } from '@/lib/store/use-app-store';

import {
  selectIsLocked,
  selectIsTimedInSuperset,
  selectRunningSetId,
  selectTimedId,
} from '../lib/read-workout';
import { useCardName } from './use-card';

/**
 * Why the numbers of a card cannot be chosen now (requirements 5.5): the timer of another exercise runs, but for
 * one of its superset, or a set of its own; null: they can, also during its own rest. TakeWorkoutNumbers refuses by the same.
 */
export const useNumbersLock = (cardId: string): MessageRef | null => {
  const timedId = useAppStore(selectTimedId);
  const isSet = useAppStore((state) => selectRunningSetId(state) !== null);
  const isLocked = useAppStore((state) => selectIsLocked(state, cardId));
  const isInSuperset = useAppStore(selectIsTimedInSuperset);
  const name = useCardName(timedId ?? '');
  if (isLocked) return isSet ? setRunsMessage(name) : restRunsMessage(name, isInSuperset);
  return isSet && timedId === cardId ? { key: MESSAGE_KEY.ToastStopSetFirst } : null;
};
