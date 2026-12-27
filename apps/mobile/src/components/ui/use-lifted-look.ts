import type { ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

/** The look of an element of a list while a finger holds it; what border it has then is its own. */
export const useLiftedLook = (): ViewStyle => {
  const { colors, layout } = useTheme().theme;
  const { scale, shadowTop, shadowBlur } = layout.lifted;
  return {
    transform: [{ scale }],
    boxShadow: `0px ${shadowTop}px ${shadowBlur}px ${colors.shadow}`,
    backgroundColor: colors.background,
  };
};
