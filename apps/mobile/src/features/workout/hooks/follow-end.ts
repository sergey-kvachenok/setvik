import { MESSAGE_KEY, setTooShortMessage } from '@setvik/shared/i18n';
import { NOT_RECORDED, type TimedEnd } from '@setvik/shared/workout';

import { showRefused } from '@/lib/store/show-message';

import type { RunningSet } from '../lib/read-workout';
import { passTurnAfter } from './pass-turn-after';
import { openSet } from './workout-ui-store';

/**
 * What the screen does once a set that ran is over: the turn goes on after one that was recorded, as after
 * «Готово»; one that was not stays open, and it is said why, but for a preparation that was stopped.
 */
export const followEnd = ({ card, set }: Pick<RunningSet, 'card' | 'set'>, end: TimedEnd): void => {
  if (end.isRecorded) {
    passTurnAfter(card);
    return;
  }
  openSet({ cardId: card.id, setId: set.id });
  if (end.why === NOT_RECORDED.TooShort) showRefused(setTooShortMessage());
  if (end.why === NOT_RECORDED.TooLong) showRefused({ key: MESSAGE_KEY.ToastGestureFailed });
};
