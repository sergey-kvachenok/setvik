import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import { ICON } from './icon-shapes';
import { UiText } from './ui-text';

type Props = { readonly text: string; readonly testID: string };

/** What the user noted down, only to read. */
export const NoteBox = ({ text, testID }: Props) => {
  const { theme } = useTheme();
  const { noteBox } = theme.layout;
  return (
    <View
      testID={testID}
      style={{
        flexDirection: 'row',
        gap: noteBox.gap,
        paddingVertical: noteBox.vertical,
        paddingHorizontal: noteBox.side,
        borderRadius: noteBox.radius,
        backgroundColor: theme.colors.surface,
      }}
    >
      <View style={{ marginTop: noteBox.iconTop }}>
        <Icon name={ICON.Pen} color={theme.colors.textSecondary} size="value" />
      </View>
      <UiText size="note" style={{ flex: 1 }}>
        {text}
      </UiText>
    </View>
  );
};
