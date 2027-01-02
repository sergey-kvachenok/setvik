import type { ViewStyle } from 'react-native';

import type { Theme } from '@/lib/theme/tokens';

/** The edge of every card of «История». */
export const cardLook = ({ layout, colors, radii }: Theme): ViewStyle => ({
  borderWidth: layout.border,
  borderColor: colors.line,
  borderRadius: radii.tile,
});
