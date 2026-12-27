import { COMMAND_KIND } from '@tally/shared/commands';
import { numbersFromMessage } from '@tally/shared/i18n';
import {
  APP_ROUTES,
  exerciseKeyOf,
  type NumbersFrom,
  type WorkoutExercise,
} from '@tally/shared/model';
import { givenSets, type PastTime } from '@tally/shared/workout';
import { router } from 'expo-router';
import { useContext } from 'react';

import { OneAtATimeContext } from '@/components/ui';
import { showDone } from '@/lib/store/show-message';
import { useGesture } from '@/lib/store/use-gesture';

import { openOtherCard } from './open-other-card';
import { useCardGesture } from './use-card-gesture';
import { useSupersetGestures } from './use-superset-gestures';
import { openSet } from './workout-ui-store';

/**
 * What the user does to an exercise in its «⋯». The sheet goes away before each: what is said of one that is
 * refused would stand under it.
 */
export const useMenuGestures = (card: WorkoutExercise, onClose: () => void) => {
  const { id, workoutId } = card;
  const gesture = useGesture();
  const cardGesture = useCardGesture(id);
  const { leave: leaveSuperset } = useSupersetGestures(workoutId);
  // The sheet goes away under the finger: a second fast tap is not for the workout.
  const oneAtATime = useContext(OneAtATimeContext);
  return {
    /** «Как в прошлый раз», «Как в лучший раз»: at once and without «Отменить», for another choice undoes it. */
    take: (from: NumbersFrom, time: PastTime) => {
      oneAtATime(() => {
        onClose();
        const isTaken = cardGesture(
          {
            kind: COMMAND_KIND.TakeWorkoutNumbers,
            payload: ({ newId }) => ({ id, numbersFrom: from, sets: givenSets(time.sets, newId) }),
          },
          { undoable: false },
        );
        if (!isTaken) return;
        // At the set to go on with: the one it was open at may be gone.
        openSet({ cardId: id, setId: null });
        showDone(numbersFromMessage(from));
      });
    },
    /** «Изменить в библиотеке»: its form over the workout. */
    editInLibrary: () => {
      const key = exerciseKeyOf(card);
      if (key === null) return;
      oneAtATime(() => {
        onClose();
        router.push(APP_ROUTES.workoutExercise(key));
      });
    },
    /** «Убрать из суперсета»: the exercise stays open. */
    leave: () => {
      oneAtATime(() => {
        onClose();
        leaveSuperset(id);
      });
    },
    /** «Убрать из тренировки»; the card opened next is the one whose turn it is. */
    remove: () => {
      oneAtATime(() => {
        onClose();
        gesture(
          { kind: COMMAND_KIND.RemoveWorkoutExercise, payload: { id } },
          {
            onUndone: () => {
              openOtherCard(workoutId, id);
            },
          },
        );
      });
    },
  };
};
