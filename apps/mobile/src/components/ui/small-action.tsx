import { useTheme } from '@/lib/theme/use-theme';

import { TapArea } from './tap-area';
import { typeStyle } from './type-style';
import { UiText } from './ui-text';

type Props = {
  readonly label: string;
  /** What TalkBack says, when it is more than the label. */
  readonly accessibilityLabel?: string;
  /** `tall`: not in a text, but the main action of what is on the screen. */
  readonly look?: 'inText' | 'tall';
  readonly onPress: () => void;
  readonly testID: string;
};

/** A small filled button in a box that says something: what the user can do about it. */
export const SmallAction = ({
  label,
  accessibilityLabel = label,
  look = 'inText',
  onPress,
  testID,
}: Props) => {
  const { theme } = useTheme();
  const { side, padding } = theme.layout.smallAction[look];
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      drawnHeight={typeStyle(theme.type.notice).lineHeight + 2 * padding}
      style={{
        paddingHorizontal: side,
        borderRadius: theme.radii.chip,
        backgroundColor: theme.colors.accent,
      }}
    >
      <UiText size="notice" weight="bold" tone="onAccent">
        {label}
      </UiText>
    </TapArea>
  );
};
