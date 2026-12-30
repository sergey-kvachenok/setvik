import { APP_ROUTES } from '@setvik/shared/model';
import { useMemo } from 'react';

import { type ExercisePlace, NewExercise } from '@/features/exercise';

import { useEnterWorkout } from '../hooks/use-enter-workout';
import type { EntryPlace } from '@/features/exercise-list';

type Props = {
  readonly workoutId: string;
  /** What was typed in the search. */
  readonly name: string;
  readonly entry: EntryPlace;
};

/** The form of a new exercise for the running workout: it goes to the library and there (requirements 5.5). */
export const NewWorkoutExercise = ({ workoutId, name, entry }: Props) => {
  const { add, create } = useEnterWorkout(workoutId, entry);
  const place = useMemo<ExercisePlace>(
    () => ({ path: APP_ROUTES.workout(), create, put: add }),
    [add, create],
  );
  return <NewExercise name={name} group={null} place={place} />;
};
