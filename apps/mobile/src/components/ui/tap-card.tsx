import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { pillLook } from './pill-look';
import { TapArea } from './tap-area';
import { tileLook } from './tile-look';
import { UiText } from './ui-text';

type Props = {
  /** What its tap does, on a pill under what it shows. */
  readonly label: string;
  /** What TalkBack says of the whole card. */
  readonly accessibilityLabel: string;
  readonly onPress: () => void;
  readonly children: ReactNode;
  readonly testID: string;
};

/** A card that is one button, with the name of its action drawn as a button in it. */
export const TapCard = ({ label, accessibilityLabel, onPress, children, testID }: Props) => {
  const { theme } = useTheme();
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={[tileLook(theme), { alignItems: 'flex-start' }]}
    >
      {children}
      <View style={[pillLook(theme, true), { minHeight: theme.layout.pill.height }]}>
        <UiText weight="bold" tone="onAccent">
          {label}
        </UiText>
      </View>
    </TapArea>
  );
};
