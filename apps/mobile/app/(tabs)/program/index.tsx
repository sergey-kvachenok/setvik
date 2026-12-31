import { NEW_PROGRAM } from '@setvik/shared/model';
import { useLocalSearchParams } from 'expo-router';

import { ProgramScreen } from '@/features/program';

export default function TabProgramScreen() {
  const { [NEW_PROGRAM]: newId } = useLocalSearchParams<{ [NEW_PROGRAM]?: string }>();
  return <ProgramScreen newId={newId} />;
}
