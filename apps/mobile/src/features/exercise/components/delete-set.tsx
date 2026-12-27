import { MESSAGE_KEY } from '@tally/shared/i18n';
import { type StyleProp, useWindowDimensions, type ViewStyle } from 'react-native';

import { Icon, ICON, PART_TEST_ID, TapArea, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** What the set is called. */
  readonly title: string;
  readonly onPress: () => void;
  /** Where it stands. */
  readonly style?: StyleProp<ViewStyle>;
  /** Of the open set. */
  readonly testID: string;
};

/** «Удалить» of the open set, at its right top. */
export const DeleteSet = ({ title, onPress, style, testID }: Props) => {
  const label = useMessages()(MESSAGE_KEY.Delete);
  const { theme } = useTheme();
  const { remove } = theme.layout.setList;
  const { size, line } = theme.type.caption;
  const { fontScale } = useWindowDimensions();
  return (
    <TapArea
      testID={PART_TEST_ID.delete(testID)}
      accessibilityLabel={`${label}: ${title}`}
      onPress={onPress}
      // With its label as large as the system font makes it: over the open set are the edges of other sets.
      drawnHeight={size * line * fontScale + 2 * remove.padding}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: remove.gap,
          paddingVertical: remove.padding,
          paddingHorizontal: remove.side,
          marginRight: -remove.side,
          borderRadius: remove.radius,
        },
        style,
      ]}
    >
      <Icon name={ICON.Close} color={theme.colors.textSecondary} size="value" />
      <UiText size="caption" weight="semiBold" tone="textSecondary">
        {label}
      </UiText>
    </TapArea>
  );
};
