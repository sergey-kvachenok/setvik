import { View } from 'react-native';

import { UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

/** «Следующая»: the lime mark of the workout «Сегодня» will offer of its program. */
export const NextBadge = ({ label }: { readonly label: string }) => {
  const { colors, layout, radii } = useTheme().theme;
  const { vertical, side } = layout.program.next;
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingVertical: vertical,
        paddingHorizontal: side,
        borderRadius: radii.chip,
        backgroundColor: colors.accentSecondary,
      }}
    >
      <UiText size="badge" weight="bold" tone="onAccentSecondary">
        {label}
      </UiText>
    </View>
  );
};
