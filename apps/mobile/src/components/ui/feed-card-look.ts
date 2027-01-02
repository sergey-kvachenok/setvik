import type { ViewStyle } from 'react-native';

import type { Theme } from '@/lib/theme/tokens';

/**
 * The box of a card in the feed of a screen: an exercise of a workout, a workout of a program, what «История» has. What is
 * lifted, one of a superset and the like change it where they are drawn.
 */
export const feedCardLook = ({ layout, colors, radii }: Theme) =>
  ({
    borderWidth: layout.border,
    borderColor: colors.line,
    borderRadius: radii.tile,
    backgroundColor: colors.background,
  }) satisfies ViewStyle;
