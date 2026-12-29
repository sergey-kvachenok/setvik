import { COMMAND_KIND, type PayloadOf } from '@tally/shared/commands';
import type { Locale } from '@tally/shared/model';
import { useMemo } from 'react';

import {
  type EntryPlace,
  type EntryWriter,
  readExerciseName,
  writeEntry,
} from '@/features/exercise-list';
import { useLocale } from '@/lib/i18n/use-messages';
import { newUuid } from '@/lib/store/new-uuid';
import { readNamedExercise } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';

import { readSupersetOf, selectExerciseKey } from '../lib/read-program-workout';

type NewExercise = PayloadOf<typeof COMMAND_KIND.CreateExercise>;

const nameOf = (id: string, locale: Locale): string =>
  readExerciseName(
    readAppState((state) => selectExerciseKey(state, id)),
    locale,
  );

/** What writes the exercise the library has under `key` into a program workout, as the row `id`. */
const writerOf = (
  programWorkoutId: string,
  key: string,
  id: string,
  locale: Locale,
): EntryWriter => {
  // Asked when its turn comes: a new one is in the library by then.
  const named = () => readAppState((state) => readNamedExercise(state, key));
  return {
    add: {
      kind: COMMAND_KIND.AddProgramExercise,
      payload: () => ({ id, programWorkoutId, ...named() }),
    },
    // It takes the place and the superset of the other one; what it does is the library's (requirements 6.2).
    replace: (replacedId) => ({
      kind: COMMAND_KIND.ReplaceProgramExercise,
      payload: () => ({ id, replacedId, ...named() }),
    }),
    join: (partnerId) => ({
      kind: COMMAND_KIND.JoinProgramSuperset,
      payload: { id: partnerId, withId: id },
    }),
    nameOf: (row) => nameOf(row, locale),
    namesWith: (row) =>
      readAppState((state) => readSupersetOf(state, row)).map((one) => nameOf(one.id, locale)),
  };
};

/** How an exercise enters a program workout (writeEntry). False when it could not, which is said. */
export const useEnterProgram = (
  programWorkoutId: string,
  { replacedId, partnerId }: EntryPlace,
) => {
  const locale = useLocale();
  return useMemo(() => {
    const enter = (key: string, name: string, created: NewExercise | null): boolean =>
      writeEntry(
        { replacedId, partnerId },
        { name, created },
        writerOf(programWorkoutId, key, newUuid(), locale),
      );
    return {
      /** One of the library. */
      add: (key: string, name: string): boolean => enter(key, name, null),
      /** A new one, for the library too. */
      create: (exercise: NewExercise): boolean => enter(exercise.id, exercise.name, exercise),
    };
  }, [locale, partnerId, programWorkoutId, replacedId]);
};
