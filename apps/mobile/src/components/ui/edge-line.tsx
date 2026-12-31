import { View } from 'react-native';

import type { Palette } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly look: 'dashed' | 'dotted';
  readonly color: keyof Pick<Palette, 'line' | 'textSecondary'>;
};

/** A thin line that is not solid, as wide as what it is in. */
export const EdgeLine = ({ look, color }: Props) => {
  const { colors, layout } = useTheme().theme;
  const { hairline } = layout;
  return (
    // A phone draws dashes and dots only around a whole view: this is the top of one.
    <View style={{ height: hairline, overflow: 'hidden' }}>
      <View
        style={{
          height: 4 * hairline,
          borderWidth: hairline,
          borderStyle: look,
          borderColor: colors[color],
        }}
      />
    </View>
  );
};
