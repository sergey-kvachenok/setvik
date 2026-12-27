import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** What is inside its edge: the paddings, and how the content lies. */
  readonly style: StyleProp<ViewStyle>;
  readonly children: ReactNode;
  readonly testID: string;
};

/** The frame of the open set, wider than what is around it. */
export const OpenFrame = ({ style, children, testID }: Props) => {
  const { colors, layout } = useTheme().theme;
  const { vertical, outside, radius } = layout.setList.open;
  return (
    <View
      testID={testID}
      style={[
        {
          marginVertical: vertical,
          marginHorizontal: -outside,
          borderWidth: layout.border,
          borderColor: colors.text,
          borderRadius: radius,
          backgroundColor: colors.background,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};
