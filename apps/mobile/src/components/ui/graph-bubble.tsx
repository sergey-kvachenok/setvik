import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { PART_TEST_ID } from './part-test-ids';
import { UiText } from './ui-text';
import { useFontGrowth } from './use-font-growth';

/** What a graph says of a point: its value, and under it what it is of. */
export type PointText = { readonly value: string; readonly note: string };

type Props = PointText & {
  /** The point, from the left edge of all there is. */
  readonly x: number;
  /** How wide all there is is: the bubble stays in it. */
  readonly width: number;
  readonly testID: string;
};

/** Over the graph, in the middle over the chosen point where there is room. TalkBack hears the same from the graph. */
export const GraphBubble = ({ value, note, x, width, testID }: Props) => {
  const { colors, layout } = useTheme().theme;
  const { bubble } = layout.graph;
  const own = Math.min(bubble.width * useFontGrowth(), width);
  return (
    <View
      testID={PART_TEST_ID.bubble(testID)}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: Math.min(Math.max(x - own / 2, 0), width - own),
        width: own,
        paddingVertical: bubble.vertical,
        paddingHorizontal: bubble.side,
        borderWidth: layout.border,
        borderColor: colors.text,
        borderRadius: bubble.radius,
        backgroundColor: colors.background,
      }}
    >
      <UiText size="graphPoint" weight="numbers">
        {value}
      </UiText>
      <UiText size="graphNote" weight="semiBold" tone="textSecondary">
        {note}
      </UiText>
    </View>
  );
};
