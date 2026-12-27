import { COMMAND_KIND, type PayloadOf } from '@tally/shared/commands';
import type { Recording } from '@tally/shared/exercise';
import { MESSAGE_KEY, type MessageKey, type MessageRef, replacedMessage } from '@tally/shared/i18n';
import { FALLBACK_LOCALE, type SetValues } from '@tally/shared/model';
import { setsLeftOf, startSets } from '@tally/shared/workout';
import { useMemo } from 'react';

import { exerciseIn } from '@/features/library';
import type { DispatchInput } from '@/lib/store/dispatch-types';
import { dispatchGroup } from '@/lib/store/dispatcher-registry';
import { knowNoPastTimes, readPastTimes } from '@/lib/store/history-reader';
import { readCatalogEditSets, readNamedExercise, readOwnSets } from '@/lib/store/selectors';
import { showDone } from '@/lib/store/show-message';
import { readAppState, readShownCatalog } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { readSets, selectCard } from '../lib/read-workout';
import { openOtherCard } from './open-other-card';
import { useCardName } from './use-card';

type NewExercise = PayloadOf<typeof COMMAND_KIND.CreateExercise>;
type Card = PayloadOf<typeof COMMAND_KIND.AddWorkoutExercise>;
type Entry =
  | DispatchInput<typeof COMMAND_KIND.AddWorkoutExercise>
  | DispatchInput<typeof COMMAND_KIND.ReplaceWorkoutExercise>;
/** What the toast of a replacement says, and what its «Отменить» does on the screen. */
type Undo = { readonly message: MessageRef; readonly onUndone: () => void };

/** What is left to do of a replaced exercise, as `exercise` may take it. */
const leftOf = (replacedId: string, exercise: Recording): readonly SetValues[] =>
  readAppState((state) => {
    const card = selectCard(state, replacedId);
    return card === undefined ? [] : setsLeftOf({ card, sets: readSets(state, card.id) }, exercise);
  });

type Entering = { readonly workoutId: string; readonly replacedId: string | null };

/**
 * The card of an exercise as the library has it at this moment. The numbers it starts with are chosen here,
 * by the gesture, and the command writes these: decisions/commands.md, "A workout is written by its gestures".
 */
const cardOf = (
  { workoutId, replacedId }: Entering,
  exerciseId: string,
  newId: () => string,
): Card => {
  const state = readAppState((now) => now);
  const named = readNamedExercise(state, exerciseId);
  const library =
    named.exerciseId === null
      ? readCatalogEditSets(state, exerciseId)
      : readOwnSets(state, exerciseId);
  const exercise = exerciseIn(readShownCatalog() ?? [], state, exerciseId, FALLBACK_LOCALE);
  // Its history cannot be asked for then, which is not the same as «never done»: nothing is written.
  if (exercise === undefined)
    throw new Error(`the screen does not know the exercise ${exerciseId}`);
  const past = readPastTimes(exerciseId, exercise);
  const replaced = replacedId === null ? [] : leftOf(replacedId, exercise);
  return {
    id: newId(),
    workoutId,
    ...named,
    ...startSets({ past, library, replaced }, newId),
  };
};

/**
 * How an exercise enters a workout (requirements 5.5): at its end, with a message; or instead of the card
 * `replacedId`, with an «Отменить» that opens that one again. The new one is open. False when it could not
 * enter, which is said.
 */
export const useEnterWorkout = (workoutId: string, replacedId: string | null) => {
  const gesture = useGesture();
  const replacedName = useCardName(replacedId ?? '');
  return useMemo(() => {
    const enter = (
      { id, name }: { readonly id: string; readonly name: string },
      addedKey: MessageKey,
      write: (entry: Entry, undo: Undo | null) => boolean,
    ): boolean => {
      let cardId = '';
      // Made when its turn comes: in a group the command before it has created the exercise by then.
      const card = (newId: () => string): Card => {
        const made = cardOf({ workoutId, replacedId }, id, newId);
        cardId = made.id;
        return made;
      };
      const isWritten =
        replacedId === null
          ? write(
              { kind: COMMAND_KIND.AddWorkoutExercise, payload: ({ newId }) => card(newId) },
              null,
            )
          : write(
              {
                kind: COMMAND_KIND.ReplaceWorkoutExercise,
                payload: ({ newId }) => ({ ...card(newId), replacedId }),
              },
              {
                message: replacedMessage(replacedName, name),
                onUndone: () => {
                  openOtherCard(workoutId, replacedId);
                },
              },
            );
      if (!isWritten) return false;
      openOtherCard(workoutId, cardId);
      if (replacedId === null) showDone({ key: addedKey, params: { name } });
      return true;
    };
    return {
      /** One of the library. */
      add: (id: string, name: string): boolean =>
        enter({ id, name }, MESSAGE_KEY.ToastWorkoutAdded, (entry, undo) =>
          // The union of the two joins Dispatch's generic; each is one kind's own shape.
          gesture(entry as DispatchInput, undo ?? { undoable: false }),
        ),
      /**
       * A new one, created in the library in the same gesture: both are written, or neither. «Отменить» of a
       * replacement leaves it in the library.
       */
      create: (exercise: NewExercise): boolean =>
        enter(exercise, MESSAGE_KEY.ToastWorkoutCreated, (entry, undo) => {
          knowNoPastTimes(exercise.id, exercise);
          const created = { kind: COMMAND_KIND.CreateExercise, payload: exercise };
          return dispatchGroup(
            [created, entry],
            undo === null ? { undoable: false } : { ...undo, stays: created.kind },
          ).every(({ ok }) => ok);
        }),
    };
  }, [gesture, replacedId, replacedName, workoutId]);
};
