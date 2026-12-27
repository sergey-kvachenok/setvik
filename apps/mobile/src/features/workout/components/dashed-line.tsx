import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

/** Between two exercises of a superset that both show their sets. */
export const DashedLine = () => {
  const { colors, layout } = useTheme().theme;
  const { hairline } = layout;
  return (
    // A phone draws dashes only around a whole view: this is the top of one.
    <View style={{ height: hairline, overflow: 'hidden' }}>
      <View
        style={{
          height: 4 * hairline,
          borderWidth: hairline,
          borderStyle: 'dashed',
          borderColor: colors.line,
        }}
      />
    </View>
  );
};
