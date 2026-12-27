import { readAppState } from '@/lib/store/use-app-store';

import { readRunningSet } from '../lib/read-workout';
import { passTurn } from './workout-ui-store';

/**
 * Opens the set that a rest led to and that runs since (requirements 5.4), though another exercise is open;
 * after an ordinary rest none runs, and nothing opens.
 */
export const openRunningSet = (): void => {
  const running = readAppState(readRunningSet);
  if (running === null) return;
  const { card, set } = running;
  passTurn(card.id, { cardId: card.id, setId: set.id });
};
