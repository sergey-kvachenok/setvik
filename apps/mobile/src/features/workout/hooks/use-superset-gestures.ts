import { COMMAND_KIND } from '@tally/shared/commands';
import { MESSAGE_KEY } from '@tally/shared/i18n';
import { firstTurnInBlock } from '@tally/shared/workout';
import { useMemo } from 'react';

import { takeFocusedField } from '@/components/ui';
import { showDone } from '@/lib/store/show-message';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { readSuperset, readTurnCards } from '../lib/read-workout';
import { keepOpenCard } from './keep-open-card';
import { openExercise, openTurn } from './open-other-card';

/** Where the superset of a card is open once it was joined: a new one at its first exercise with a set to do. */
export const openJoined = (workoutId: string, cardId: string, isNew: boolean): void => {
  const first = isNew
    ? readAppState((state) => firstTurnInBlock(readTurnCards(state, workoutId), cardId))
    : null;
  if (first === null) openExercise(workoutId, cardId);
  else openTurn(workoutId, first);
};

/** Whether two exercises of the workout that are joined make a new superset. */
export const isNewSuperset = (ids: readonly string[]): boolean =>
  readAppState((state) => ids.every((id) => readSuperset(state, id).length === 0));

/** What makes a superset of the exercises of the workout, and takes it apart (requirements 5.6). */
export const useSupersetGestures = (workoutId: string) => {
  const gesture = useGesture();
  return useMemo(
    () => ({
      /** «Суперсет с…», and an exercise dragged onto another. */
      join: (id: string, withId: string): void => {
        // As an order that was dragged: a number that is refused is said, and they are joined all the same.
        takeFocusedField();
        const isNew = isNewSuperset([id, withId]);
        keepOpenCard(workoutId);
        const payload = { id, withId };
        if (gesture({ kind: COMMAND_KIND.JoinSuperset, payload })) openJoined(workoutId, id, isNew);
      },
      /** «Убрать из суперсета». */
      leave: (id: string): void => {
        keepOpenCard(workoutId);
        if (gesture({ kind: COMMAND_KIND.LeaveSuperset, payload: { id } }))
          showDone({ key: MESSAGE_KEY.ToastSupersetLeft });
      },
    }),
    [gesture, workoutId],
  );
};
