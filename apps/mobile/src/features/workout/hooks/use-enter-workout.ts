import { COMMAND_KIND, type PayloadOf } from '@tally/shared/commands';
import type { Recording } from '@tally/shared/exercise';
import { exerciseKeyOf, FALLBACK_LOCALE, type Locale, type SetValues } from '@tally/shared/model';
import { setsLeftOf, startSets } from '@tally/shared/workout';
import { useMemo } from 'react';

import {
  type EntryPlace,
  type EntryWriter,
  readExerciseName,
  writeEntry,
} from '@/features/exercise-list';
import { exerciseIn } from '@/features/library';
import { useLocale } from '@/lib/i18n/use-messages';
import { knowNoPastTimes, readPastTimes } from '@/lib/store/history-reader';
import { readLibrarySets, readNamedExercise } from '@/lib/store/selectors';
import { readAppState, readShownCatalog } from '@/lib/store/use-app-store';

import { readSets, readSuperset, selectCard } from '../lib/read-workout';
import { openOtherCard } from './open-other-card';
import { isNewSuperset, openJoined } from './use-superset-gestures';

type NewExercise = PayloadOf<typeof COMMAND_KIND.CreateExercise>;
type Card = PayloadOf<typeof COMMAND_KIND.AddWorkoutExercise>;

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
  const library = readLibrarySets(state, exerciseId);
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
const nameOf = (cardId: string, locale: Locale): string => {
  const card = readAppState((state) => selectCard(state, cardId));
  return readExerciseName(card === undefined ? null : exerciseKeyOf(card), locale);
};

/** What writes a card into the workout: `card` makes it once, and `cardId` is its id by then. */
const writerOf = (
  workoutId: string,
  card: (newId: () => string) => Card,
  cardId: () => string,
  locale: Locale,
): EntryWriter => ({
  add: { kind: COMMAND_KIND.AddWorkoutExercise, payload: ({ newId }) => card(newId) },
  replace: (replacedId) => ({
    kind: COMMAND_KIND.ReplaceWorkoutExercise,
    payload: ({ newId }) => ({ ...card(newId), replacedId }),
  }),
  join: (partnerId) => ({
    kind: COMMAND_KIND.JoinSuperset,
    payload: () => ({ id: partnerId, withId: cardId() }),
  }),
  nameOf: (id) => nameOf(id, locale),
  namesWith: (id) =>
    readAppState((state) => readSuperset(state, id)).map((one) => nameOf(one.id, locale)),
  onUndone: (id) => {
    openOtherCard(workoutId, id);
  },
});

/**
 * How an exercise enters the running workout (writeEntry). The new one is open, and of a superset the exercise
 * whose turn it is; «Отменить» opens the one it replaced or joined. False when it could not enter, which is said.
 */
export const useEnterWorkout = (workoutId: string, { replacedId, partnerId }: EntryPlace) => {
  const locale = useLocale();
  return useMemo(() => {
    const enter = (id: string, name: string, created: NewExercise | null): boolean => {
      let cardId = '';
      // Made when its turn comes: in a group the command before it has created the exercise by then.
      const card = (newId: () => string): Card => {
        const made = cardOf({ workoutId, replacedId }, id, newId);
        cardId = made.id;
        return made;
      };
      const isNew = partnerId !== null && isNewSuperset([partnerId]);
      const writer = writerOf(workoutId, card, () => cardId, locale);
      if (!writeEntry({ replacedId, partnerId }, { name, created }, writer)) return false;
      if (partnerId === null) openOtherCard(workoutId, cardId);
      else openJoined(workoutId, partnerId, isNew);
      return true;
    };
    return {
      /** One of the library. */
      add: (id: string, name: string): boolean => enter(id, name, null),
      /** A new one, for the library too. */
      create: (exercise: NewExercise): boolean => {
        knowNoPastTimes(exercise.id, exercise);
        return enter(exercise.id, exercise.name, exercise);
      },
    };
  }, [locale, partnerId, replacedId, workoutId]);
};
