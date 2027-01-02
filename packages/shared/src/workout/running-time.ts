import { MS_PER_SECOND } from '../model/constants';
import type { Workout } from '../model/workout';
import { MS_PER_MINUTE } from './local-day';
import { secondsBetween } from './stored-times';

/**
 * How long a workout has run at `until`, in ms of the clock: whole seconds from its start without its pauses. Of
 * one that is paused `until` is where its time stands, and of a finished one its end, which gives its duration
 * (requirements 3.2). A clock set back gives none, never less.
 */
export const runningSecondsOf = (
  { startedAt, pausedSec }: Pick<Workout, 'startedAt' | 'pausedSec'>,
  until: number,
): number => Math.max(0, Math.floor((until - Date.parse(startedAt)) / MS_PER_SECOND) - pausedSec);

/**
 * The pause of a workout that stood from one stored time to another: whole seconds, and never more than there were, so the
 * time that is shown does not go back. A clock set back between them gives none.
 */
export const pauseBetween = (from: string, to: string): number =>
  Math.max(0, Math.floor(secondsBetween(from, to)));

/**
 * The minutes a finished workout took, as every screen shows them: to the nearest one, and never none. Null: its end is not
 * known, and then no minutes are written (requirements 7.1).
 */
export const durationMinutesOf = ({
  finishedAt,
  ...workout
}: Pick<Workout, 'startedAt' | 'finishedAt' | 'pausedSec'>): number | null =>
  finishedAt === null
    ? null
    : Math.max(
        1,
        Math.round(
          (runningSecondsOf(workout, Date.parse(finishedAt)) * MS_PER_SECOND) / MS_PER_MINUTE,
        ),
      );
