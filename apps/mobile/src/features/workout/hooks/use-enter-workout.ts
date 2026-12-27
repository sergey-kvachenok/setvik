import { COMMAND_KIND, type PayloadOf } from '@tally/shared/commands';
import type { Recording } from '@tally/shared/exercise';
import {
  MESSAGE_KEY,
  type MessageKey,
  type MessageRef,
  replacedMessage,
  supersetMessage,
} from '@tally/shared/i18n';
import { exerciseKeyOf, FALLBACK_LOCALE, type Locale, type SetValues } from '@tally/shared/model';
import { setsLeftOf, startSets } from '@tally/shared/workout';
import { useMemo } from 'react';

import { NO_NUMBER } from '@/components/ui';
import { exerciseIn } from '@/features/library';
import { useLocale } from '@/lib/i18n/use-messages';
import type { AnyDispatchInput } from '@/lib/store/dispatch-types';
import { dispatchGroup } from '@/lib/store/dispatcher-registry';
import { knowNoPastTimes, readPastTimes } from '@/lib/store/history-reader';
import { readCatalogEditSets, readNamedExercise, readOwnSets } from '@/lib/store/selectors';
import { showDone } from '@/lib/store/show-message';
import { readAppState, readShownCatalog } from '@/lib/store/use-app-store';

import type { EntryPlace } from '../lib/entry-place';
import { readSets, readSuperset, selectCard } from '../lib/read-workout';
import { openOtherCard } from './open-other-card';
import { isNewSuperset, openJoined } from './use-superset-gestures';

type NewExercise = PayloadOf<typeof COMMAND_KIND.CreateExercise>;
type Card = PayloadOf<typeof COMMAND_KIND.AddWorkoutExercise>;
/** The commands of an entry, what the toast says, and what its «Отменить» does on the screen; null: it has none. */
type Entry = {
  readonly inputs: readonly AnyDispatchInput[];
  readonly undo: { readonly message: MessageRef; readonly onUndone: () => void } | null;
};

/** What is left to do of a replaced exercise, as `exercise` may take it. */
const leftOf = (replacedId: string, exercise: Recording): readonly SetValues[] =>
  readAppState((state) => {
    const card = selectCard(state, replacedId);
    return card === undefined ? [] : setsLeftOf({ card, sets: readSets(state, card.id) }, exercise);
  });

type Entering = Pick<EntryPlace, 'replacedId'> & { readonly workoutId: string };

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

/** The name of the exercise of a card, in the language of the screen. */
const nameOf = (cardId: string, locale: Locale): string =>
  readAppState((state) => {
    const card = selectCard(state, cardId);
    const key = card === undefined ? null : exerciseKeyOf(card);
    const exercise =
      key === null ? undefined : exerciseIn(readShownCatalog() ?? [], state, key, locale);
    return exercise?.name ?? NO_NUMBER;
  });

/** What is said of an exercise that comes to the end of the superset of a card, or makes one with it. */
const joinedMessage = (partnerId: string, name: string, locale: Locale): MessageRef => {
  const together = readAppState((state) => readSuperset(state, partnerId)).map(({ id }) => id);
  const ids = together.length > 0 ? together : [partnerId];
  return supersetMessage([...ids.map((id) => nameOf(id, locale)), name]);
};

/** The commands that write a card at its place in the workout, and the way back. */
const entryAt = (
  workoutId: string,
  { replacedId, partnerId }: EntryPlace,
  {
    card,
    cardId,
    name,
    locale,
  }: {
    readonly card: (newId: () => string) => Card;
    /** Of the card once it was made. */
    readonly cardId: () => string;
    readonly name: string;
    readonly locale: Locale;
  },
): Entry => {
  if (replacedId !== null) {
    return {
      inputs: [
        {
          kind: COMMAND_KIND.ReplaceWorkoutExercise,
          payload: ({ newId }) => ({ ...card(newId), replacedId }),
        },
      ],
      undo: {
        message: replacedMessage(nameOf(replacedId, locale), name),
        onUndone: () => {
          openOtherCard(workoutId, replacedId);
        },
      },
    };
  }
  const added = {
    kind: COMMAND_KIND.AddWorkoutExercise,
    payload: ({ newId }: { readonly newId: () => string }) => card(newId),
  };
  if (partnerId === null) return { inputs: [added], undo: null };
  return {
    inputs: [
      added,
      { kind: COMMAND_KIND.JoinSuperset, payload: () => ({ id: partnerId, withId: cardId() }) },
    ],
    undo: {
      message: joinedMessage(partnerId, name, locale),
      onUndone: () => {
        openOtherCard(workoutId, partnerId);
      },
    },
  };
};

/**
 * How an exercise enters a workout (requirements 5.5, 5.6): at its end, with a message; instead of another card,
 * or in a superset with one, with an «Отменить» that opens that one again. The new one is open, and of a
 * superset the exercise whose turn it is. False when it could not enter, which is said.
 */
export const useEnterWorkout = (workoutId: string, { replacedId, partnerId }: EntryPlace) => {
  const locale = useLocale();
  return useMemo(() => {
    const enter = (
      { id, name }: { readonly id: string; readonly name: string },
      addedKey: MessageKey,
      created: AnyDispatchInput | null,
    ): boolean => {
      let cardId = '';
      // Made when its turn comes: in a group the command before it has created the exercise by then.
      const card = (newId: () => string): Card => {
        const made = cardOf({ workoutId, replacedId }, id, newId);
        cardId = made.id;
        return made;
      };
      const { inputs, undo } = entryAt(
        workoutId,
        { replacedId, partnerId },
        { card, cardId: () => cardId, name, locale },
      );
      const isNew = partnerId !== null && isNewSuperset([partnerId]);
      const isWritten = dispatchGroup(
        created === null ? inputs : [created, ...inputs],
        undo === null ? { undoable: false } : { ...undo, stays: COMMAND_KIND.CreateExercise },
      ).every(({ ok }) => ok);
      if (!isWritten) return false;
      if (partnerId === null) openOtherCard(workoutId, cardId);
      else openJoined(workoutId, partnerId, isNew);
      if (undo === null) showDone({ key: addedKey, params: { name } });
      return true;
    };
    return {
      /** One of the library. */
      add: (id: string, name: string): boolean =>
        enter({ id, name }, MESSAGE_KEY.ToastWorkoutAdded, null),
      /**
       * A new one, created in the library in the same gesture: both are written, or neither. «Отменить» leaves
       * it in the library.
       */
      create: (exercise: NewExercise): boolean => {
        knowNoPastTimes(exercise.id, exercise);
        return enter(exercise, MESSAGE_KEY.ToastWorkoutCreated, {
          kind: COMMAND_KIND.CreateExercise,
          payload: exercise,
        });
      },
    };
  }, [locale, partnerId, replacedId, workoutId]);
};
