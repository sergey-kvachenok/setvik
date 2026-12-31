import type { WorkoutExercise } from '@setvik/shared/model';

import type { TimesInProgram } from '@/lib/store/history-reader';
import { readTimesInProgram } from '@/lib/store/program-selectors';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppValue } from '@/lib/store/use-app-store';

/**
 * Where the last and the best time of a card are looked for: in the workout of the program it was made of. Undefined:
 * in any workout, for a card of no exercise of the program (requirements 3.2, 5.5).
 */
export const useTimesInProgram = ({
  programExerciseId: rowId,
}: Pick<WorkoutExercise, 'programExerciseId'>): TimesInProgram | undefined => {
  const place = useAppValue((state) => {
    const programWorkoutId = selectRunningWorkout(state)?.programWorkoutId ?? null;
    return rowId === null || programWorkoutId === null
      ? null
      : readTimesInProgram(state, programWorkoutId, rowId);
  });
  return place ?? undefined;
};
