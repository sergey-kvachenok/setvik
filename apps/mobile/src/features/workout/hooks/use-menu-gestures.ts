import { COMMAND_KIND } from '@setvik/shared/commands';
import { numbersFromMessage } from '@setvik/shared/i18n';
import {
  APP_ROUTES,
  exerciseKeyOf,
  type NumbersFrom,
  type SetValues,
  type WorkoutExercise,
} from '@setvik/shared/model';
import { givenSets } from '@setvik/shared/workout';
import { router } from 'expo-router';

import { useCloseThen } from '@/components/ui';
import { showDone } from '@/lib/store/show-message';
import { useGesture } from '@/lib/store/use-gesture';

import { openOtherCard } from './open-other-card';
import { useCardGesture } from './use-card-gesture';
import { useSupersetGestures } from './use-superset-gestures';
import { openSet } from './workout-ui-store';

/** What the user does to an exercise in its «⋯»; the sheet is gone before each. */
export const useMenuGestures = (card: WorkoutExercise, onClose: () => void) => {
  const { id, workoutId } = card;
  const gesture = useGesture();
  const cardGesture = useCardGesture(id);
  const { leave } = useSupersetGestures(workoutId);
  const closeThen = useCloseThen(onClose);
  return {
    /** «Как в прошлый раз», «Как в программе»: at once and without «Отменить», for another choice undoes it. */
    take: (from: NumbersFrom | null, sets: readonly SetValues[]) => {
      closeThen(() => {
        const isTaken = cardGesture(
          {
            kind: COMMAND_KIND.TakeWorkoutNumbers,
            payload: ({ newId }) => ({ id, numbersFrom: from, sets: givenSets(sets, newId) }),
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
      if (key !== null) router.push(APP_ROUTES.workoutExercise(key));
    },
    /** «Убрать из суперсета»: the exercise stays open. */
    leave: () => {
      leave(id);
    },
    /** «Убрать из тренировки»; the card opened next is the one whose turn it is. */
    remove: () => {
      gesture(
        { kind: COMMAND_KIND.RemoveWorkoutExercise, payload: { id } },
        {
          onUndone: () => {
            openOtherCard(workoutId, id);
          },
        },
      );
    },
  };
};
