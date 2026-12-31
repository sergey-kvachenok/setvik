import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import type { Locale, PlannedSet } from '@setvik/shared/model';
import { setsOfReplaced } from '@setvik/shared/program';
import { useMemo } from 'react';

import {
  type EntryPlace,
  type EntryWriter,
  readExerciseName,
  writeEntry,
} from '@/features/exercise-list';
import { readLibraryExercise } from '@/features/library';
import { useLocale } from '@/lib/i18n/use-messages';
import type { AppState } from '@/lib/store/app-state';
import { knowNoPastTimes, readPastTimes } from '@/lib/store/history-reader';
import { newUuid } from '@/lib/store/new-uuid';
import { readSetsOfEach, selectExerciseKey } from '@/lib/store/program-selectors';
import { readLibrarySets, readNamedExercise } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';

import { readSupersetOf } from '../lib/read-program-workout';

type NewExercise = PayloadOf<typeof COMMAND_KIND.CreateExercise>;

const nameOf = (id: string, locale: Locale): string =>
  readExerciseName(
    readAppState((state) => selectExerciseKey(state, id)),
    locale,
  );

/** The sets of its own that the exercise under `key` takes in the place of another one. */
const setsInPlaceOf = (
  state: AppState,
  replacedId: string,
  key: string,
  newId: () => string,
): readonly PlannedSet[] => {
  const replaced = {
    exercise: readLibraryExercise(state, selectExerciseKey(state, replacedId) ?? ''),
    sets: readSetsOfEach(state, replacedId),
  };
  const exercise = readLibraryExercise(state, key);
  const past = readPastTimes(key, exercise);
  return setsOfReplaced(replaced, { exercise, past, library: readLibrarySets(state, key) }, newId);
};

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
    // It takes the place and the superset of the other one, and its sets when it has none of anywhere.
    replace: (replacedId) => ({
      kind: COMMAND_KIND.ReplaceProgramExercise,
      payload: ({ newId }) => ({
        id,
        replacedId,
        ...named(),
        sets: [...readAppState((state) => setsInPlaceOf(state, replacedId, key, newId))],
      }),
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
      create: (exercise: NewExercise): boolean => {
        knowNoPastTimes(exercise.id, exercise);
        return enter(exercise.id, exercise.name, exercise);
      },
    };
  }, [locale, partnerId, programWorkoutId, replacedId]);
};
