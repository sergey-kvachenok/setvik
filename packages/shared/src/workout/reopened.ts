import type { Workout } from '../model/workout';
import type { HistoryPlace } from './history-order';
import { localDayOf, type ZoneOffset } from './local-day';

// Which workout of the history may run again (requirements 7.1 «Продолжить тренировку»).

type Ended = Pick<Workout, 'id' | 'finishedAt'>;

/**
 * When the workout ended, of the `last` one of the history alone, as HISTORY_ORDER has it. Null: a later one is there, or its end is
 * not known, so that how long it stood cannot be taken off its time.
 */
export const endOfLast = (
  { id, finishedAt }: Ended,
  last: Pick<HistoryPlace, 'id'> | null,
): string | null => (last?.id === id ? finishedAt : null);

type Now = {
  readonly last: Pick<HistoryPlace, 'id'> | null;
  /** Whether another workout runs. */
  readonly isAnyRunning: boolean;
  /** The day it is on the phone. */
  readonly today: string;
  readonly zone: ZoneOffset;
};

/** Whether the workout may run again: it is the last one, it ended today, whenever it began, and none runs. */
export const canRunAgain = (workout: Ended, { last, isAnyRunning, today, zone }: Now): boolean => {
  const end = endOfLast(workout, last);
  return !isAnyRunning && end !== null && localDayOf(new Date(end), zone) === today;
};
