import type { ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

/**
 * The lime edge of the exercise whose rest or set runs, open or closed (requirements 5.2). A shadow takes no room, so what
 * is in the card stays where it is, and it follows round corners. Android 9 and older draw none: the bar of a
 * rest names the exercise there too.
 */
export const useTimerEdge = (): ViewStyle => {
  const { colors, layout } = useTheme().theme;
  return { boxShadow: `inset ${layout.workout.timerEdge}px 0px 0px ${colors.accentSecondary}` };
};
