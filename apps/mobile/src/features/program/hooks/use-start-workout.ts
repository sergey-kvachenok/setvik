import { COMMAND_KIND, type PayloadOf } from '@tally/shared/commands';
import { exerciseKeyOf } from '@tally/shared/model';
import { programSets } from '@tally/shared/program';
import { useCallback } from 'react';

import { readLibrarySets } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { readExercises } from '../lib/read-program-workout';

type Cards = PayloadOf<typeof COMMAND_KIND.StartProgramWorkout>['cards'];

/** A card for each exercise, with the sets its row says (requirements 6.2). */
const cardsOf = (programWorkoutId: string, newId: () => string): Cards =>
  readAppState((state) =>
    readExercises(state, programWorkoutId).map((row) => ({
      id: newId(),
      programExerciseId: row.id,
      sets: [...programSets(readLibrarySets(state, exerciseKeyOf(row) ?? ''), newId)],
    })),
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
