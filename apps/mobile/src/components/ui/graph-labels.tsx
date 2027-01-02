import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import type { Point, Size } from './frames-in-lines';
import { GRID_STEP, type GridLine } from './graph-places';
import { PART_TEST_ID } from './part-test-ids';
import { UiText } from './ui-text';

/** TalkBack hears the values from the graph, point by point, and not as numbers that stand around it. */
const NOT_SAID = {
  'aria-hidden': true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

type ValuesProps = {
  readonly grid: readonly GridLine[];
  readonly write: (value: number) => string;
  /** Over the place of the line. */
  readonly top: number;
  readonly testID: string;
};

/** At the left of the lines of the grid, each in the middle of its own; as wide as the longest of them needs. */
export const GraphValues = ({ grid, write, top, testID }: ValuesProps) => {
  const { height, values } = useTheme().theme.layout.graph;
  const box = GRID_STEP * height;
  const [first] = grid;
  return (
    <View
      testID={PART_TEST_ID.values(testID)}
      {...NOT_SAID}
      style={{
        minWidth: values.least,
        paddingRight: values.right,
        paddingTop: top + (first?.share ?? 0) * height - box / 2,
      }}
    >
      {grid.map(({ share, value }) => (
        <View key={share} style={{ height: box, justifyContent: 'center', alignItems: 'flex-end' }}>
          <UiText size="graphAxis" weight="semiBold" tone="textSecondary">
            {write(value)}
          </UiText>
        </View>
      ))}
    </View>
  );
};

type GreatestProps = Size & {
  readonly at: Point;
  readonly children: string;
  readonly testID: string;
};

/** The value of the greatest point, over it. */
export const GraphGreatest = ({ at, width, height, children, testID }: GreatestProps) => {
  const { colors, layout } = useTheme().theme;
  const { away, width: own, edge, halo } = layout.graph.greatest;
  const isAtEnd = at.x > width - edge;
  return (
    <View
      testID={PART_TEST_ID.greatest(testID)}
      {...NOT_SAID}
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: height - at.y + away,
        left: at.x - (isAtEnd ? own : own / 2),
        width: own,
        alignItems: isAtEnd ? 'flex-end' : 'center',
      }}
    >
      <UiText
        size="graphGreatest"
        weight="numbers"
        // Where the line goes behind it, it is still read.
        style={{ textShadowColor: colors.background, textShadowRadius: halo }}
      >
        {children}
      </UiText>
    </View>
  );
};

type EndsProps = { readonly ends: readonly [string, string]; readonly testID: string };

/** Under the line: when its first and its last point were. */
export const GraphEnds = ({ ends, testID }: EndsProps) => {
  const { ends: room, right } = useTheme().theme.layout.graph;
  return (
    <View
      testID={PART_TEST_ID.ends(testID)}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        columnGap: room.gap,
        marginTop: room.top,
        paddingRight: right,
      }}
    >
      {ends.map((end, index) => (
        <UiText key={index} size="graphAxis" weight="semiBold" tone="textSecondary">
          {end}
        </UiText>
      ))}
    </View>
  );
};
