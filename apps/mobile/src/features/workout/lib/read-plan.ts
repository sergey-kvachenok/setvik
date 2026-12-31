import type { WorkoutExercise } from '@setvik/shared/model';
import { programRowOf, type SetsOfEach } from '@setvik/shared/program';

import type { AppState } from '@/lib/store/app-state';
import { readExercises, readSetsOfEach } from '@/lib/store/program-selectors';
import { selectRunningWorkout } from '@/lib/store/selectors';

/** What the program says of the exercise of a card now; null: the card is of none that it has. */
export const readPlan = (state: AppState, card: WorkoutExercise): SetsOfEach | null => {
  const programWorkoutId = selectRunningWorkout(state)?.programWorkoutId ?? '';
  const row = programRowOf(card, readExercises(state, programWorkoutId));
  return row === null ? null : readSetsOfEach(state, row.id);
};
