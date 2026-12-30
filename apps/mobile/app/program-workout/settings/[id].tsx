import { useLocalSearchParams } from 'expo-router';

import { ExerciseInProgram } from '@/features/program';

export default function ExerciseInProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The form keeps what it was opened with: another exercise is another form.
  return <ExerciseInProgram key={id} id={id} />;
}
