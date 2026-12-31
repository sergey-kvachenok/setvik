import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import { foldIconOf, type IconName } from './icon-shapes';
import { TapArea } from './tap-area';
import { UiText } from './ui-text';

type Props = {
  readonly label: string;
  /** What TalkBack says, when it is more than the label. */
  readonly accessibilityLabel?: string;
  readonly icon?: IconName;
  /** `warning`: what it does takes something away. */
  readonly tone?: 'text' | 'warning';
  /** Whether what it unfolds under it is open: an arrow says it at the end. Left out: it unfolds nothing. */
  readonly isOpen?: boolean;
  /** Without it the button is inactive. */
  readonly onPress?: () => void;
  readonly testID: string;
};

/** An action beside the main one: a border and no fill, across its container. */
export const OutlinedButton = ({
  label,
  accessibilityLabel = label,
  icon,
  tone = 'text',
  isOpen,
  onPress,
  testID,
}: Props) => {
  const { theme } = useTheme();
  const { outlinedButton, border } = theme.layout;
  const isInactive = onPress === undefined;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      {...(onPress === undefined ? {} : { onPress })}
      disabled={isInactive}
      {...(isOpen === undefined ? {} : { accessibilityState: { expanded: isOpen } })}
      pressedStyle={{ backgroundColor: theme.colors.surface }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: outlinedButton.gap,
        minHeight: outlinedButton.minHeight,
        paddingHorizontal: outlinedButton.side,
        paddingVertical: theme.spacing.sm,
        borderWidth: border,
        borderColor: theme.colors[tone],
        borderRadius: theme.radii.button,
        opacity: isInactive ? theme.opacity.inactive : 1,
      }}
    >
      {icon === undefined ? null : (
        <View style={{ flexShrink: 0 }}>
          <Icon name={icon} color={theme.colors[tone]} />
        </View>
      )}
      <UiText
        size="outlined"
        weight="bold"
        tone={tone}
        style={{ flexShrink: 1, textAlign: 'center' }}
      >
        {label}
      </UiText>
      {isOpen === undefined ? null : (
        <View style={{ flexShrink: 0 }}>
          <Icon name={foldIconOf(isOpen)} color={theme.colors[tone]} />
        </View>
      )}
    </TapArea>
  );
};
