import type { Theme } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/use-theme';

import { TapArea } from './tap-area';
import type { TouchRoom } from './touch-growth';
import { typeStyle } from './type-style';
import { UiText } from './ui-text';

type Props = {
  readonly label: string;
  /** What TalkBack says, when it is more than the label. */
  readonly accessibilityLabel?: string;
  /** `tall`: not in a text, but the main action of what is on the screen; `beside`: at the end of a note, before its «✕». */
  readonly look?: keyof Theme['layout']['smallAction'];
  /** As of TapArea: another button is near. */
  readonly room?: TouchRoom | undefined;
  readonly onPress: () => void;
  readonly testID: string;
};

/** A small filled button in a box that says something: what the user can do about it. */
export const SmallAction = ({
  label,
  accessibilityLabel = label,
  look = 'inText',
  room,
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
      {...(room !== undefined && { room })}
      drawnHeight={typeStyle(theme.type.notice).lineHeight + 2 * padding}
      style={{
        // With a large font the label goes on in a second line, not out of the box.
        maxWidth: '100%',
        paddingHorizontal: side,
        paddingVertical: padding,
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
