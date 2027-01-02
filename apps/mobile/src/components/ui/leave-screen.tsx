import { useFocusEffect } from 'expo-router';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** A stable function: it is called once. */
  readonly onLeave: () => void;
  /** It stands in the screen, which goes on showing what it had: nothing is drawn. */
  readonly isInside?: boolean;
};

/**
 * In place of a screen once what it is of is gone, or was never there: it leaves by itself. Until the one before it is there it
 * has the background of the theme, and not the one of the navigator.
 */
export const LeaveScreen = ({ onLeave, isInside = false }: Props) => {
  const { theme } = useTheme();
  useFocusEffect(onLeave);
  return isInside ? null : <View style={{ flex: 1, backgroundColor: theme.colors.background }} />;
};
