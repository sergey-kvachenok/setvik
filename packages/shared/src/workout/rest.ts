import { MS_PER_SECOND, REST_NONE_SEC } from '../model/constants';
import type { CurrentRest } from '../model/current-rest';
import { ONLY_ROW, takenRestSchema } from '../model/row-fields';
import { NO_REST_BEFORE, type SetDone, type WorkoutSet } from '../model/workout';

// The rest between two sets (requirements 5.3): how it begins, what is recorded of it and what it locks.

/** `at` moved by some seconds. */
const movedBy = (at: string, seconds: number): string =>
  new Date(Date.parse(at) + seconds * MS_PER_SECOND).toISOString();

/** The rest after a set that was just done; null: a planned rest of none is no rest. */
export const restAfter = (setId: string, doneAt: string, restSec: number): CurrentRest | null =>
  restSec === REST_NONE_SEC
    ? null
    : { id: ONLY_ROW.Phone, setId, endsAt: movedBy(doneAt, restSec), endedAt: null };

/** «−15 с» or «+15 с»: only the end of this rest moves, also past now and back. */
export const withRestMoved = (rest: CurrentRest, bySec: number): CurrentRest => ({
  ...rest,
  endsAt: movedBy(rest.endsAt, bySec),
});

/** Whether its time is over at `now`, in ms. It may run on: only «Начать подход» and «Готово» end it. */
export const isRestOver = ({ endsAt }: Pick<CurrentRest, 'endsAt'>, now: number): boolean =>
  Date.parse(endsAt) <= now;

/** Whether it still runs, also past its plan; «Начать подход» ends it. */
export const isRestRunning = ({ endedAt }: Pick<CurrentRest, 'endedAt'>): boolean =>
  endedAt === null;

type SetOf<F extends keyof WorkoutSet> = (id: string) => Pick<WorkoutSet, F> | null | undefined;

/** When a rest began: with the «Готово» of the set it follows. `setOf` finds a set by its id. */
export const restBeganAt = (
  rest: Pick<CurrentRest, 'setId'> | null,
  setOf: SetOf<'doneAt'>,
): string | null => (rest === null ? null : (setOf(rest.setId)?.doneAt ?? null));

type RestBefore = Omit<SetDone, 'doneAt'>;

/**
 * What a set done at `doneAt` keeps of the rest before it: exact when «Начать подход» ended it, and
 * otherwise up to «Готово», with the set itself in it. `beganAt`: restBeganAt. A
 * clock set back since then gives no rest: how long it was is not known.
 */
export const restBefore = (
  rest: Pick<CurrentRest, 'endedAt'>,
  beganAt: string,
  doneAt: string,
): RestBefore => {
  const ms = Date.parse(rest.endedAt ?? doneAt) - Date.parse(beganAt);
  const taken = takenRestSchema.safeParse(Math.round(ms / MS_PER_SECOND));
  return ms < 0 || !taken.success
    ? NO_REST_BEFORE
    : { restBeforeSec: taken.data, isRestApproximate: isRestRunning(rest) };
};

/** The card whose rest runs; null: none does. `setOf` finds a set by its id. */
export const restingCardId = (
  rest: CurrentRest | null,
  setOf: SetOf<'workoutExerciseId'>,
): string | null =>
  rest === null || !isRestRunning(rest) ? null : (setOf(rest.setId)?.workoutExerciseId ?? null);

/**
 * Whether a card is only to be looked at (requirements 5.2 «Пока идёт отдых»): the rest of another one
 * runs. The screen and the commands ask this one.
 */
export const isLockedByRest = (cardId: string, restingId: string | null): boolean =>
  restingId !== null && restingId !== cardId;
