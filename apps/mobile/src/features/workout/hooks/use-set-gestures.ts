import { COMMAND_KIND } from '@setvik/shared/commands';
import { placeAfterRemoved, type SetField } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { WorkoutExercise } from '@setvik/shared/model';
import { isCardDone } from '@setvik/shared/workout';
import { useCallback, useContext } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';
import { showDone } from '@/lib/store/show-message';
import { readAppState } from '@/lib/store/use-app-store';

import { readSets } from '../lib/read-workout';
import { passTurnAfter } from './pass-turn-after';
import { useCardGesture } from './use-card-gesture';
import { openSet } from './workout-ui-store';

/** What the user does to the open set of a workout. */
export const useSetGestures = (
  { id: cardId, workoutId }: Pick<WorkoutExercise, 'id' | 'workoutId'>,
  setId: string,
) => {
  const gesture = useCardGesture(cardId);
  // «Готово» of the next set comes under the finger: a second fast tap was not meant for it.
  const oneAtATime = useContext(OneAtATimeContext);
  const change = useCallback(
    (field: SetField, value: number | null): boolean =>
      gesture({
        kind: COMMAND_KIND.EditWorkoutSet,
        payload: { id: setId, [field]: value },
      }),
    [gesture, setId],
  );
  const complete = useCallback(() => {
    oneAtATime(() => {
      if (!takeFocusedField()) return;
      const isCompleted = gesture({
        kind: COMMAND_KIND.CompleteWorkoutSet,
        payload: ({ now }) => ({ id: setId, doneAt: now }),
      });
      if (isCompleted) passTurnAfter({ id: cardId, workoutId });
    });
  }, [cardId, gesture, oneAtATime, setId, workoutId]);
  const save = useCallback((number: number) => {
    // Each change is written by then: what is left is the number that is being typed.
    if (takeFocusedField()) showDone({ key: MESSAGE_KEY.ToastSetSaved, params: { number } });
  }, []);
  const remove = useCallback(() => {
    oneAtATime(() => {
      if (!takeFocusedField()) return;
      const sets = readAppState((state) => readSets(state, cardId));
      const at = sets.findIndex(({ id }) => id === setId);
      const isDeleted = gesture(
        { kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: setId } },
        {
          onUndone: () => {
            openSet({ cardId, setId });
          },
        },
      );
      if (!isDeleted) return;
      const left = readAppState((state) => readSets(state, cardId));
      // Without the last one to do the exercise is done, as after «Готово».
      const isFinished = !isCardDone(sets) && isCardDone(left);
      const next = isFinished ? undefined : left[placeAfterRemoved(at, left)];
      openSet({ cardId, setId: next?.id ?? null });
    });
  }, [cardId, gesture, oneAtATime, setId]);
  return { change, complete, save, remove };
};
