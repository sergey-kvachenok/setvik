import { APP_ROUTES } from '@setvik/shared/model';
import { useLocalSearchParams } from 'expo-router';

import { StoredExercise } from '@/features/exercise';

export default function ProgramExerciseScreen() {
  const { id, programWorkoutId } = useLocalSearchParams<{ id: string; programWorkoutId: string }>();
  // The form keeps what it was opened with: another exercise is another form.
  return <StoredExercise key={id} id={id} returnTo={APP_ROUTES.programWorkout(programWorkoutId)} />;
}
