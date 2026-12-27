import { useLocalSearchParams } from 'expo-router';

import { NewWorkoutExercise } from '@/features/workout';

export default function NewWorkoutExerciseScreen() {
  const { workoutId, name, replacedId } = useLocalSearchParams();
  return (
    <NewWorkoutExercise
      workoutId={typeof workoutId === 'string' ? workoutId : ''}
      name={typeof name === 'string' ? name : ''}
      replacedId={typeof replacedId === 'string' ? replacedId : null}
    />
  );
}
