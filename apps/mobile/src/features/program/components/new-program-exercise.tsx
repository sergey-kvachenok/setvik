import { APP_ROUTES } from '@setvik/shared/model';
import { useMemo } from 'react';

import { type ExercisePlace, NewExercise } from '@/features/exercise';
import type { EntryPlace } from '@/features/exercise-list';

import { useEnterProgram } from '../hooks/use-enter-program';

type Props = {
  readonly programWorkoutId: string;
  /** What was typed in the search. */
  readonly name: string;
  readonly entry: EntryPlace;
};

/** The form of a new exercise for a program workout: it goes to the library and there (requirements 6.2). */
export const NewProgramExercise = ({ programWorkoutId, name, entry }: Props) => {
  const { add, create } = useEnterProgram(programWorkoutId, entry);
  const place = useMemo<ExercisePlace>(
    () => ({ path: APP_ROUTES.programWorkout(programWorkoutId), create, put: add }),
    [programWorkoutId, add, create],
  );
  return <NewExercise name={name} group={null} place={place} />;
};
