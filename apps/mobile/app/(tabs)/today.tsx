import { useLocalSearchParams } from 'expo-router';

import { TodayScreen } from '@/features/workout';

export default function TabTodayScreen() {
  const { asked } = useLocalSearchParams<{ asked?: string }>();
  return <TodayScreen asked={asked} />;
}
