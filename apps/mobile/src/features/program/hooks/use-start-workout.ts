import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import { exerciseKeyOf, type ProgramExercise } from '@setvik/shared/model';
import { programStart } from '@setvik/shared/program';
import { useCallback } from 'react';

import { readLibraryExercise } from '@/features/library';
import type { AppState } from '@/lib/store/app-state';
import { readPastTimes } from '@/lib/store/history-reader';
import { readExercises, readSetsOfEach, readTimesInProgram } from '@/lib/store/program-selectors';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

type Cards = PayloadOf<typeof COMMAND_KIND.StartProgramWorkout>['cards'];

/** The last time of an exercise of the workout there. It throws when the history or the library cannot be read. */
const lastOf = (state: AppState, row: ProgramExercise) => {
  const key = exerciseKeyOf(row) ?? '';
  const place = readTimesInProgram(state, row.programWorkoutId, row.id);
  return readPastTimes(key, readLibraryExercise(state, key), place).last;
};

/**
 * A card for each exercise, with the sets its row says and the numbers of the last time there (requirements 3.2). They
 * are chosen here, by the gesture; when they cannot be read, nothing begins, which is said.
 */
const cardsOf = (programWorkoutId: string, newId: () => string): Cards =>
  readAppState((state) =>
    readExercises(state, programWorkoutId).map((row) => {
      const { numbersFrom, sets } = programStart(
        readSetsOfEach(state, row.id),
        lastOf(state, row),
        newId,
      );
      return { id: newId(), programExerciseId: row.id, numbersFrom, sets: [...sets] };
    }),
  );

/** Begins a workout as one of the program has it; false when it could not be begun, which is said. */
export const useStartWorkout = (programWorkoutId: string): (() => boolean) => {
  const gesture = useGesture();
  return useCallback(
    () =>
      gesture({
        kind: COMMAND_KIND.StartProgramWorkout,
        payload: (at) => ({
          id: at.newId(),
          startedAt: at.now,
          localDay: at.today(),
          programWorkoutId,
          cards: cardsOf(programWorkoutId, at.newId),
        }),
      }),
    [gesture, programWorkoutId],
  );
};
