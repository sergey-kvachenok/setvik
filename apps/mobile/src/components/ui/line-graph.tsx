import { useCallback, useMemo, useState } from 'react';
import { type AccessibilityActionEvent, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { useTheme } from '@/lib/theme/use-theme';

import { GraphBubble, type PointText } from './graph-bubble';
import { GraphEnds, GraphGreatest, GraphValues } from './graph-labels';
import { GraphChosen, GraphPicture } from './graph-picture';
import { graphPlaces, type GraphValue, nearestPlace } from './graph-places';
import { PART_TEST_ID } from './part-test-ids';
import { useFontGrowth } from './use-font-growth';
import { useGraphTouch } from './use-graph-touch';
import { useMeasuredPlace } from './use-measured-place';

export type GraphPoint = GraphValue & { readonly id: string };

type Props = {
  /** Two or more, the earliest first; the same array while they are the same. */
  readonly points: readonly GraphPoint[];
  /** Another text when it is another graph: no point of that one is chosen. */
  readonly of: string;
  /** The least difference between two values that is written. */
  readonly unit: number;
  /** A value at the side, and over the greatest point. */
  readonly write: (value: number) => string;
  /** What is said of the point that is chosen. */
  readonly tell: (index: number) => PointText;
  /** What stands under the first point and under the last one. */
  readonly ends: readonly [string, string];
  /** What the graph is of, for TalkBack. */
  readonly label: string;
  readonly testID: string;
};

const MORE = 'increment';
const LESS = 'decrement';

/** The chosen point of a graph: by a finger, and one after another by TalkBack, which begins at the last one. */
const useChosen = (points: readonly GraphPoint[], of: string) => {
  const [id, setId] = useState<string | null>(null);
  const [known, setKnown] = useState(of);
  if (known !== of) {
    setKnown(of);
    setId(null);
  }
  const index = points.findIndex((point) => point.id === id);
  const choose = (next: number) => {
    setId(points[Math.min(Math.max(next, 0), points.length - 1)]?.id ?? null);
  };
  const onAction = ({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
    if (index < 0) choose(points.length - 1);
    else choose(index + (actionName === MORE ? 1 : -1));
  };
  return { index: index < 0 ? null : index, setId, onAction };
};

/**
 * Values over time in one line (requirements 7.3 «График»): three of them at the side, the first and the last day under it, the
 * greatest and the last point marked. A tap or a finger along it says what the nearest point is, and it stays when the finger goes.
 */
export const LineGraph = ({ points, of, unit, write, tell, ends, label, testID }: Props) => {
  const { graph } = useTheme().theme.layout;
  const top = graph.top * useFontGrowth();
  const { ref, place, onLayout } = useMeasuredPlace(points);
  const width = Math.max((place?.width ?? 0) - graph.right, 0);
  const size = { width, height: graph.height };
  const drawn = useMemo(
    () => graphPlaces(points, { width, height: graph.height }, unit),
    [points, width, graph.height, unit],
  );
  const { index, setId, onAction } = useChosen(points, of);
  const onFinger = useCallback(
    (x: number) => {
      setId(points[nearestPlace(drawn.places, x)]?.id ?? null);
    },
    [points, drawn, setId],
  );
  const touch = useGraphTouch(onFinger);
  const at = index === null ? undefined : drawn.places[index];
  const greatest = drawn.places[drawn.greatestAt];
  const text = index === null ? null : tell(index);
  return (
    <View testID={testID} style={{ flexDirection: 'row' }}>
      <GraphValues grid={drawn.grid} write={write} top={top} testID={testID} />
      <View ref={ref} style={{ flex: 1 }} onLayout={onLayout}>
        <GestureDetector gesture={touch}>
          <View
            testID={PART_TEST_ID.line(testID)}
            collapsable={false}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={label}
            {...(text === null
              ? {}
              : { accessibilityValue: { text: `${text.value}, ${text.note}` } })}
            accessibilityActions={[{ name: LESS }, { name: MORE }]}
            onAccessibilityAction={onAction}
            style={{ paddingTop: top, height: top + graph.height }}
          >
            {width === 0 ? null : (
              <View style={size}>
                <GraphPicture {...drawn} {...size} />
                {greatest === undefined ? null : (
                  <GraphGreatest at={greatest} {...size} testID={testID}>
                    {write(points[drawn.greatestAt]?.value ?? 0)}
                  </GraphGreatest>
                )}
                {at === undefined ? null : <GraphChosen at={at} {...size} />}
              </View>
            )}
          </View>
        </GestureDetector>
        <GraphEnds ends={ends} testID={testID} />
      </View>
      {at === undefined || text === null || place === null ? null : (
        <GraphBubble {...text} x={place.x + at.x} width={place.x + place.width} testID={testID} />
      )}
    </View>
  );
};
