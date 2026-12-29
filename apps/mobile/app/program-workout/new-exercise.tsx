import { useLocalSearchParams } from 'expo-router';

import { entryOfParams } from '@/features/exercise-list';
import { NewProgramExercise } from '@/features/program';

export default function NewProgramExerciseScreen() {
  const { programWorkoutId, name, ...params } = useLocalSearchParams();
  return (
    <NewProgramExercise
      programWorkoutId={typeof programWorkoutId === 'string' ? programWorkoutId : ''}
      name={typeof name === 'string' ? name : ''}
      entry={entryOfParams(params)}
    />
  );
}
