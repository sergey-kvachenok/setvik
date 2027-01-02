import { COMMAND_KIND } from '@setvik/shared/commands';
import { placeAfterRemoved, type SetField } from '@setvik/shared/exercise';
import type { WorkoutSet } from '@setvik/shared/model';
import { useState } from 'react';

import { useSettledTap } from '@/components/ui';
import { goToRestored, goToWorkout } from '@/features/workout';
import { useGesture } from '@/lib/store/use-gesture';

import { useRepeatWorkout } from './use-repeat-workout';

/** The exercise whose sets are shown, and the open one of them. */
type OpenPast = { readonly cardId: string; readonly setId: string | null };

/**
 * What the user does to a workout of the history (requirements 7.1 «Поправить прошлую тренировку»), and what is open in it.
 * Once it is gone and only still drawn, nothing is done to it.
 */
export const usePastGestures = (workoutId: string, isGone: boolean) => {
  const [open, setOpen] = useState<OpenPast | null>(null);
  const gesture = useGesture();
  const settledTap = useSettledTap();
  const begin = useRepeatWorkout(workoutId);
  const tap = (act: () => void) => {
    if (!isGone) settledTap(act);
  };
  /** An «Отменить» changes what is open only in the exercise it is of, and only while that one is open. */
  const openInstead = (cardId: string, next: OpenPast | null) => {
    setOpen((now) => (now?.cardId === cardId ? next : now));
  };
  return {
    open,
    openSet: (cardId: string, setId: string | null) => {
      tap(() => {
        setOpen({ cardId, setId });
      });
    },
    fold: () => {
      tap(() => {
        setOpen(null);
      });
    },
    /** False: the change was not made. */
    change: (id: string, field: SetField, value: number | null): boolean =>
      !isGone && gesture({ kind: COMMAND_KIND.EditPastSet, payload: { id, [field]: value } }),
    add: (cardId: string) => {
      tap(() => {
        let added = '';
        const isAdded = gesture({
          kind: COMMAND_KIND.AddPastSet,
          payload: ({ newId }) => {
            added = newId();
            return { id: added, workoutExerciseId: cardId };
          },
        });
        if (isAdded) setOpen({ cardId, setId: added });
      });
    },
    /** One of the `sets` the exercise shows; the next one opens, or the last. */
    remove: (cardId: string, sets: readonly WorkoutSet[], setId: string) => {
      tap(() => {
        const left = sets.filter(({ id }) => id !== setId);
        const next =
          left[
            placeAfterRemoved(
              sets.findIndex(({ id }) => id === setId),
              left,
            )
          ];
        const isDeleted = gesture(
          { kind: COMMAND_KIND.DeletePastSet, payload: { id: setId } },
          {
            onUndone: () => {
              // An exercise that had left with its last set comes back closed.
              openInstead(cardId, next === undefined ? null : { cardId, setId });
            },
          },
        );
        // Without a next one the exercise is gone, or the whole workout, which is drawn as it was until the screen has left.
        if (isDeleted && next !== undefined) setOpen({ cardId, setId: next.id });
      });
    },
    /** «Повторить тренировку»: the new workout opens over this one. */
    repeat: () => {
      tap(() => {
        if (begin()) goToWorkout();
      });
    },
    /** «Продолжить тренировку», while `mayGoOn` says so: the running workout opens in place of this screen. */
    goOn: (mayGoOn: () => boolean) => {
      tap(() => {
        if (!mayGoOn()) return;
        const goesOn = gesture({
          kind: COMMAND_KIND.ReopenWorkout,
          payload: ({ now }) => ({ id: workoutId, reopenedAt: now }),
        });
        if (goesOn) goToRestored(workoutId);
      });
    },
    /** «Удалить тренировку»: the screen leaves by itself, for the workout is gone then. */
    removeWorkout: () => {
      tap(() => {
        gesture({ kind: COMMAND_KIND.DeleteWorkout, payload: { id: workoutId } });
      });
    },
  };
};
export type PastGestures = ReturnType<typeof usePastGestures>;
