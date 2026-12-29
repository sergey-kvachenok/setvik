import { useLocalSearchParams } from 'expo-router';

import { entryOfParams } from '@/features/exercise-list';
import { NewWorkoutExercise } from '@/features/workout';

export default function NewWorkoutExerciseScreen() {
  const { workoutId, name, ...params } = useLocalSearchParams();
  return (
    <NewWorkoutExercise
      workoutId={typeof workoutId === 'string' ? workoutId : ''}
      name={typeof name === 'string' ? name : ''}
      entry={entryOfParams(params)}
    />
  );
}
