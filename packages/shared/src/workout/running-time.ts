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

/** How long a finished workout took, in whole seconds without its pauses; null: its end is not known. */
export const durationSecondsOf = ({
  finishedAt,
  ...workout
}: Pick<Workout, 'startedAt' | 'finishedAt' | 'pausedSec'>): number | null =>
  finishedAt === null ? null : runningSecondsOf(workout, Date.parse(finishedAt));

/** Those seconds in minutes, exact; less than one counts as one, for no workout took none. */
export const minutesIn = (seconds: number): number =>
  Math.max(1, (seconds * MS_PER_SECOND) / MS_PER_MINUTE);

/** Minutes as every screen shows them, of one workout and of an average alike: to the nearest one. */
export const wholeMinutes = (minutes: number): number => Math.round(minutes);

/** The minutes a finished workout took, as they are shown; null: not known, and then none are written (requirements 7.1). */
export const durationMinutesOf = (
  workout: Pick<Workout, 'startedAt' | 'finishedAt' | 'pausedSec'>,
): number | null => {
  const seconds = durationSecondsOf(workout);
  return seconds === null ? null : wholeMinutes(minutesIn(seconds));
};
