import { IS_NEW } from '@setvik/shared/model';
import { useLocalSearchParams } from 'expo-router';

import { ProgramWorkoutScreen } from '@/features/program';

export default function TabProgramWorkoutScreen() {
  const { id, [IS_NEW]: isNew } = useLocalSearchParams<{ id: string; [IS_NEW]?: string }>();
  // What is typed and open is of one workout.
  return <ProgramWorkoutScreen key={id} id={id} isNew={isNew !== undefined} />;
}
