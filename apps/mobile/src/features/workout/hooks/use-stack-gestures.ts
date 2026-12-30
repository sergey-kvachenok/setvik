import { COMMAND_KIND } from '@setvik/shared/commands';
import type { WorkoutExercise } from '@setvik/shared/model';
import { useCallback, useContext } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';
import { readAppState } from '@/lib/store/use-app-store';

import { readSets } from '../lib/read-workout';
import { openOtherCard, openSetToDo, setToDoOf } from './open-other-card';
import { useCardGesture } from './use-card-gesture';
import { openSet, spreadCard } from './workout-ui-store';

/**
 * What the user does to the pages of an open card. What is being typed is taken first, and a refused
 * text keeps the page; other things come under the finger, so a second fast tap is not for them. A set that
 * is opened or added opens its exercise too: in a superset the spread one is not always the open one.
 */
export const useStackGestures = ({
  id: cardId,
  workoutId,
}: Pick<WorkoutExercise, 'id' | 'workoutId'>) => {
  const gesture = useCardGesture(cardId);
  const oneAtATime = useContext(OneAtATimeContext);
  const turnPage = useCallback(
    (turn: () => void) => {
      oneAtATime(() => {
        if (takeFocusedField()) turn();
      });
    },
    [oneAtATime],
  );
  const spread = useCallback(() => {
    turnPage(() => {
      spreadCard(cardId, true);
    });
  }, [cardId, turnPage]);
  const fold = useCallback(() => {
    turnPage(() => {
      openSetToDo(workoutId, cardId);
      spreadCard(cardId, false);
    });
  }, [cardId, turnPage, workoutId]);
  const openAt = useCallback(
    (index: number) => {
      turnPage(() => {
        const set = readAppState((state) => readSets(state, cardId)[index]);
        if (set === undefined) return;
        openOtherCard(workoutId, cardId);
        openSet({ cardId, setId: set.id });
        spreadCard(cardId, false);
      });
    },
    [cardId, turnPage, workoutId],
  );
  const add = useCallback(() => {
    turnPage(() => {
      // Asked before there is one more: the new one waits at the end.
      const waiting = setToDoOf(workoutId, cardId);
      let added = '';
      const isAdded = gesture({
        kind: COMMAND_KIND.AddWorkoutSet,
        payload: ({ newId }) => {
          added = newId();
          return { id: added, workoutExerciseId: cardId };
        },
      });
      if (!isAdded) return;
      openOtherCard(workoutId, cardId);
      openSet({ cardId, setId: waiting ?? added });
      spreadCard(cardId, true);
    });
  }, [cardId, gesture, turnPage, workoutId]);
  return { spread, fold, openAt, add };
};
