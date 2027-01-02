import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/lib/theme/use-theme';

import type { Point, Size } from './frames-in-lines';
import type { GraphPlaces } from './graph-places';

/** A hundredth of a dp is finer than any screen, and a long line is a shorter text. */
const written = ({ x, y }: Point): string => `${x.toFixed(2)} ${y.toFixed(2)}`;
const acrossAt = (y: number, width: number): string => `M0 ${String(y)}H${String(width)}`;

/** What is drawn in the place of the line; a point at its edge goes over it. */
const usePlace = ({ width, height }: Size) => {
  const { outside } = useTheme().theme.layout.graph;
  const whole = { width: width + 2 * outside, height: height + 2 * outside };
  return {
    ...whole,
    viewBox: `${String(-outside)} ${String(-outside)} ${String(whole.width)} ${String(whole.height)}`,
    style: [styles.place, { left: -outside, top: -outside }],
    fill: 'none',
    pointerEvents: 'none',
  } as const;
};

const Dot = ({ at, isChosen = false }: { readonly at: Point; readonly isChosen?: boolean }) => {
  const { theme } = useTheme();
  const { radius, chosenRadius, stroke } = theme.layout.graph.point;
  return (
    <Circle
      cx={at.x}
      cy={at.y}
      r={isChosen ? chosenRadius : radius}
      fill={theme.colors.accentSecondary}
      stroke={theme.colors.text}
      strokeWidth={stroke}
    />
  );
};

/** The grid, one line through all the points, however many, and the two that are marked: the greatest and the last. */
export const GraphPicture = memo(({ places, grid, greatestAt, ...size }: GraphPlaces & Size) => {
  const { colors, layout } = useTheme().theme;
  const marked = [places[greatestAt], places.at(-1)].filter((at) => at !== undefined);
  return (
    <Svg {...usePlace(size)}>
      {grid.map(({ share }) => (
        <Path
          key={share}
          d={acrossAt(share * size.height, size.width)}
          stroke={colors.line}
          strokeWidth={layout.hairline}
        />
      ))}
      <Path
        d={`M${places.map(written).join('L')}`}
        stroke={colors.text}
        strokeWidth={layout.graph.stroke}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {marked.map((at, index) => (
        <Dot key={index} at={at} />
      ))}
    </Svg>
  );
});
GraphPicture.displayName = 'GraphPicture';

/** The point that is chosen, on a dashed line from the top to the bottom. Apart, so that the long line is not drawn again. */
export const GraphChosen = ({ at, ...size }: Size & { readonly at: Point }) => {
  const { colors, layout } = useTheme().theme;
  return (
    <Svg {...usePlace(size)}>
      <Path
        d={`M${String(at.x)} 0V${String(size.height)}`}
        stroke={colors.textSecondary}
        strokeWidth={layout.hairline}
        strokeDasharray={layout.graph.dash}
      />
      <Dot at={at} isChosen />
    </Svg>
  );
};

const styles = StyleSheet.create({ place: { position: 'absolute' } });
