import { REST_NONE_SEC } from '../model/constants';
import type { RestTimer } from '../model/current-timer';
import type { EndedRest } from '../model/ended-rest';
import { ONLY_ROW, takenRestSchema } from '../model/row-fields';
import { NO_REST_BEFORE, type SetDone } from '../model/workout';
import type { SetOf } from './current-timer';
import { movedBy, secondsBetween } from './stored-times';

// The rest between two sets (requirements 5.3): how it begins, how it ends and what is recorded of it.

/** The rest after a set that was just done; null: a planned rest of none is no rest. */
export const restAfter = (setId: string, doneAt: string, restSec: number): RestTimer | null =>
  restSec === REST_NONE_SEC
    ? null
    : {
        id: ONLY_ROW.Phone,
        setId,
        restEndsAt: movedBy(doneAt, restSec),
        setStartsAt: null,
        goesOn: false,
      };

/** «−15 с» or «+15 с»: only the end of this rest moves, also past now and back. */
export const withRestMoved = (rest: RestTimer, bySec: number): RestTimer => ({
  ...rest,
  restEndsAt: movedBy(rest.restEndsAt, bySec),
});

/** Whether its time is over at `now`, in ms. It may run on: only a gesture ends it. */
export const isRestOver = ({ restEndsAt }: Pick<RestTimer, 'restEndsAt'>, now: number): boolean =>
  Date.parse(restEndsAt) <= now;

/** The rest that «Начать подход» or «Старт» ended at `endedAt`: it waits to be recorded. */
export const restEnded = ({ setId }: RestTimer, endedAt: string): EndedRest => ({
  id: ONLY_ROW.Phone,
  setId,
  endedAt,
});

/** When a rest began: with the «Готово» of the set it follows. `setOf` finds a set by its id. */
export const restBeganAt = (
  rest: Pick<RestTimer, 'setId'> | null,
  setOf: SetOf<'doneAt'>,
): string | null => (rest === null ? null : (setOf(rest.setId)?.doneAt ?? null));

type RestBefore = Omit<SetDone, 'doneAt'>;

/**
 * What a set done at `doneAt` keeps of the rest before it, which began at `beganAt` (restBeganAt): exact
 * when it ended at `endedAt`, and otherwise, null, up to «Готово», with the set itself in it. A clock set back
 * since then gives no rest: how long it was is not known.
 */
export const restBefore = (endedAt: string | null, beganAt: string, doneAt: string): RestBefore => {
  const sec = secondsBetween(beganAt, endedAt ?? doneAt);
  const taken = takenRestSchema.safeParse(Math.round(sec));
  return sec < 0 || !taken.success
    ? NO_REST_BEFORE
    : { restBeforeSec: taken.data, isRestApproximate: endedAt === null };
};
