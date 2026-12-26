import type { ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

/**
 * The lime edge of the exercise that rests, open or closed (requirements 5.2). A shadow takes no room, so what
 * is in the card stays where it is, and it follows round corners. Android 9 and older draw none: the bar names
 * the exercise there too.
 */
export const useRestEdge = (): ViewStyle => {
  const { colors, layout } = useTheme().theme;
  return { boxShadow: `inset ${layout.workout.restEdge}px 0px 0px ${colors.accentSecondary}` };
};
