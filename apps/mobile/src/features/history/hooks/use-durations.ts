import type { Period } from '@setvik/shared/workout';

import { type HistoryAnswer, type PeriodDurations, readDurations } from '@/lib/store/past-workouts';

import { useHistoryRead } from './use-history-read';

type Asked = {
  readonly read: HistoryAnswer<PeriodDurations>;
  /** Another text for another period, or another day. */
  readonly of: string;
};

/** How long the workouts of the period took, as the history has them now. */
export const useDurations = (period: Period, today: string): Asked => {
  const of = JSON.stringify([period, today]);
  return { read: useHistoryRead(() => readDurations(period, today), of), of };
};
