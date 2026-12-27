import type { ViewStyle } from 'react-native';

import type { Theme } from '@/lib/theme/tokens';

/** The box of a card that stands alone on a screen, whether all of it is one button or it has its own. */
export const tileLook = ({ layout: { tapCard, border }, colors, radii }: Theme): ViewStyle => ({
  gap: tapCard.gap,
  padding: tapCard.padding,
  borderWidth: border,
  borderColor: colors.text,
  borderRadius: radii.tile,
});
