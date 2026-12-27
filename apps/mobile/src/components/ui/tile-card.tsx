import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { tileLook } from './tile-look';

type Props = {
  /** What TalkBack says of `children`, all at once. */
  readonly accessibilityLabel: string;
  readonly children: ReactNode;
  /** The buttons under them. */
  readonly actions: ReactNode;
  readonly testID: string;
};

/** The card of TapCard with buttons of its own: what it shows, and the actions one under another. */
export const TileCard = ({ accessibilityLabel, children, actions, testID }: Props) => {
  const { theme } = useTheme();
  const { tapCard } = theme.layout;
  return (
    <View testID={testID} style={tileLook(theme)}>
      <View accessible accessibilityLabel={accessibilityLabel} style={{ gap: tapCard.gap }}>
        {children}
      </View>
      <View style={{ gap: tapCard.actionGap }}>{actions}</View>
    </View>
  );
};
