import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import type { IconName } from './icon-shapes';
import { TapArea } from './tap-area';
import { UiText } from './ui-text';

const LOOK = {
  accent: { ground: 'accent', text: 'onAccent' },
  accentSecondary: { ground: 'accentSecondary', text: 'onAccentSecondary' },
} as const;

type Props = {
  readonly icon: IconName;
  readonly label: string;
  /** What TalkBack says, when it is more than the label. */
  readonly accessibilityLabel?: string;
  readonly look: keyof typeof LOOK;
  readonly onPress: () => void;
  /** It takes no tap: something it needs is missing. */
  readonly isInactive?: boolean;
  readonly testID: string;
};

/** A round button as high as an action, with an icon before its label: the one thing to tap in its box. */
export const ActionPill = ({
  icon,
  label,
  accessibilityLabel = label,
  look,
  onPress,
  isInactive = false,
  testID,
}: Props) => {
  const { colors, layout, radii } = useTheme().theme;
  const { height, minWidth, side, gap } = layout.actionPill;
  const tone = isInactive ? 'textSecondary' : LOOK[look].text;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={isInactive}
      style={{
        minHeight: height,
        // Beside the buttons of a narrow phone it gives way: its sides, not its label.
        flexShrink: 1,
        alignItems: 'center',
        paddingHorizontal: side,
        borderRadius: radii.chip,
        backgroundColor: isInactive ? colors.surfaceRaised : colors[LOOK[look].ground],
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap,
          minWidth: minWidth - 2 * side,
        }}
      >
        <Icon name={icon} color={colors[tone]} size="boxed" />
        <UiText size="mark" weight="bold" tone={tone}>
          {label}
        </UiText>
      </View>
    </TapArea>
  );
};
