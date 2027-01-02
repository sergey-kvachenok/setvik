import { useTheme } from '@/lib/theme/use-theme';
import type { Theme } from '@/lib/theme/tokens';

import { Icon } from './icon';
import type { IconName } from './icon-shapes';
import { TapArea } from './tap-area';
import type { TouchRoom } from './touch-growth';

type Props = {
  readonly icon: IconName;
  readonly label: string;
  readonly onPress: () => void;
  readonly testID: string;
  readonly size?: keyof Theme['layout']['iconButton'];
  readonly tone?: 'text' | 'textSecondary' | 'onAccentSecondary';
  /** The main action of its place: on a filled circle. */
  readonly isFilled?: boolean;
  /** Whether what it folds is open. Left out: it folds nothing. */
  readonly isOpen?: boolean;
  /** An arrow that leads no further from here: it is pale and takes no tap. */
  readonly disabled?: boolean;
  /** Where another control is near (TapArea). */
  readonly room?: TouchRoom;
};

/** A round button that is an icon alone; `label` is what TalkBack says. */
export const IconButton = ({
  icon,
  label,
  onPress,
  testID,
  size = 'alone',
  tone = 'text',
  isFilled = false,
  isOpen,
  disabled = false,
  room = {},
}: Props) => {
  const { theme } = useTheme();
  const side = theme.layout.iconButton[size];
  const c = theme.colors;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={label}
      {...(isOpen === undefined ? {} : { accessibilityState: { expanded: isOpen } })}
      onPress={onPress}
      drawnHeight={side}
      room={room}
      disabled={disabled}
      style={{
        width: side,
        alignItems: 'center',
        borderRadius: side / 2,
        backgroundColor: isFilled ? c.accent : undefined,
        opacity: disabled ? theme.opacity.noFurther : 1,
      }}
      // On a ground of its own the pressed look is the common one.
      {...(isFilled || tone === 'onAccentSecondary'
        ? {}
        : { pressedStyle: { backgroundColor: c.surface } })}
    >
      <Icon name={icon} color={isFilled ? c.onAccentIcon : c[tone]} />
    </TapArea>
  );
};
