import { useLocalSearchParams } from 'expo-router';

import { TodayScreen } from '@/features/today';

export default function TabTodayScreen() {
  const { asked, end } = useLocalSearchParams<{ asked?: string; end?: string }>();
  return <TodayScreen asked={asked} end={end} />;
}
