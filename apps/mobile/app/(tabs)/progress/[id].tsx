import { useLocalSearchParams } from 'expo-router';

import { PastWorkoutScreen } from '@/features/history';

export default function TabPastWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // What was read is of one workout.
  return <PastWorkoutScreen key={id} id={id} />;
}
