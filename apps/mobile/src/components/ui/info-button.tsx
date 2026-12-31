import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import { ICON } from './icon-shapes';
import { TapArea } from './tap-area';

type Props = {
  /** What TalkBack says: what it explains. */
  readonly label: string;
  readonly onPress: () => void;
  /** How far over and under the sign its touch zone may go. */
  readonly room: { readonly top: number; readonly bottom: number };
  readonly testID: string;
};

/** ⓘ after a small text: it opens the explanation of the text. No higher than the line, so the line keeps its height. */
export const InfoButton = ({ label, onPress, room, testID }: Props) => {
  const { theme } = useTheme();
  const { infoButton, icon } = theme.layout;
  const { width, left, right, vertical } = infoButton;
  const side = (theme.touch.minDp - width) / 2;
  return (
    <TapArea
      testID={testID}
      accessibilityLabel={label}
      onPress={onPress}
      drawnHeight={icon.size.end}
      room={{ ...room, left: side, right: side }}
      style={{
        width,
        alignItems: 'center',
        marginLeft: left,
        marginRight: right,
        marginVertical: vertical,
      }}
    >
      <Icon name={ICON.Info} color={theme.colors.textSecondary} size="end" />
    </TapArea>
  );
};
