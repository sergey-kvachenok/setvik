import { memo, type ReactNode, useCallback, useMemo, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import type { Measured, Point } from './frames-in-lines';
import { framesInLines } from './frames-in-lines';
import { useIsMotionReduced } from './reduced-motion';
import { SortableCell, type SortableTouch } from './sortable-cell';
import { SortingContext } from './sorting-context';
import { type Onto, useSorting } from './use-sorting';

type Heights = ReadonlyMap<string, number>;

/** Each element is as wide as the list, so it has a line of its own; how wide that is decides nothing. */
const FULL_WIDTH = 100;

/** The line between an element and the one over it, in the room the list keeps for it. */
const LineOver = () => {
  const { colors, layout } = useTheme().theme;
  const { hairline } = layout;
  return (
    <View
      style={{
        position: 'absolute',
        top: -hairline,
        left: 0,
        right: 0,
        height: hairline,
        backgroundColor: colors.line,
      }}
    />
  );
};

type ItemProps = {
  readonly id: string;
  /** How far it is drawn from its place in the layout, together: `y` is animated, `shift` is not. */
  readonly shift: number;
  readonly y: number;
  /** The layout keeps the room of a line over it. */
  readonly hasRoomOver: boolean;
  /** The line is drawn there. */
  readonly hasLineOver: boolean;
  readonly isLifted: boolean;
  readonly isMotionReduced: boolean;
  readonly touch: SortableTouch;
  readonly onHeight: (id: string, height: number) => void;
  readonly renderItem: (id: string, isLifted: boolean) => ReactNode;
};

const Item = memo(function Item({
  id,
  shift,
  y,
  hasRoomOver,
  hasLineOver,
  isLifted,
  isMotionReduced,
  touch,
  onHeight,
  renderItem,
}: ItemProps) {
  const { hairline } = useTheme().theme.layout;
  const renderLined = useCallback(
    (item: string, isUp: boolean) => (
      <>
        {hasLineOver ? <LineOver /> : null}
        {renderItem(item, isUp)}
      </>
    ),
    [hasLineOver, renderItem],
  );
  return (
    <View
      // There while the element rests too: as SortableCell says of what is around a grip.
      collapsable={false}
      style={{
        marginTop: hasRoomOver ? hairline : 0,
        zIndex: isLifted ? 1 : 0,
      }}
      onLayout={({ nativeEvent }: LayoutChangeEvent) => {
        onHeight(id, nativeEvent.layout.height);
      }}
    >
      <SortableCell
        id={id}
        shift={shift}
        x={0}
        y={y}
        isLifted={isLifted}
        isMotionReduced={isMotionReduced}
        touch={touch}
        renderItem={renderLined}
      />
    </View>
  );
});

const placesIn = (order: readonly string[], measured: Measured): Heights => {
  const { frames } = framesInLines(order, measured);
  return new Map(order.map((id) => [id, frames.get(id)?.y ?? 0]));
};

/**
 * How far each element is moved from its place in the layout once and for all. When the layout takes a new
 * order, an element is there at once, while what a drag moved it by goes back a frame later: `shifts` moves it by
 * the difference in the same drawing, so that it stays where it was seen. What a drag moves it by
 * then rests at the same length the other way.
 */
const useShifts = (ids: readonly string[], measured: Measured): Heights => {
  const [laid, setLaid] = useState(() => ({ ids, shifts: new Map<string, number>() }));
  if (laid.ids === ids) return laid.shifts;
  const isReordered = ids.length === laid.ids.length && ids.every((id) => laid.ids.includes(id));
  const [before, now] = [placesIn(laid.ids, measured), placesIn(ids, measured)];
  const shiftOf = (id: string): number =>
    (laid.shifts.get(id) ?? 0) + (isReordered ? (before.get(id) ?? 0) - (now.get(id) ?? 0) : 0);
  const shifts = new Map(ids.map((id) => [id, shiftOf(id)]));
  setLaid({ ids, shifts });
  return shifts;
};

type Props = {
  /** The same array while the order is. */
  readonly ids: readonly string[];
  /** The same function between renders, or every element is drawn again. It holds a DragHandle. */
  readonly renderItem: (id: string, isLifted: boolean) => ReactNode;
  /** Whether a line stands between two neighbours; the same function while the answers are. */
  readonly isLined: (over: string, under: string) => boolean;
  /** A drag of one ended over another order. The list goes on showing `ids`: an order that is not taken goes back. */
  readonly onReorder: (ids: readonly string[], draggedId: string) => void;
  /** Which elements may be dropped onto another, what that does, and what is drawn over the one meant. */
  readonly onto?: (Onto & { readonly renderTarget: (id: string) => ReactNode }) | undefined;
};

/**
 * Elements one under another that the user puts in another order by the handle of each. The layout of the
 * phone puts them, so they may be of any heights, also of ones that change while the list is there or an element is
 * held; only a drag draws them elsewhere.
 */
export const SortableColumn = ({ ids, renderItem, isLined, onReorder, onto }: Props) => {
  const { hairline } = useTheme().theme.layout;
  // Nothing moves by itself before the phone has answered.
  const isMotionReduced = useIsMotionReduced() ?? true;
  const [heights, setHeights] = useState<Heights>(() => new Map());
  const onHeight = useCallback((id: string, height: number) => {
    setHeights((known) => (known.get(id) === height ? known : new Map(known).set(id, height)));
  }, []);
  const measured = useMemo(
    (): Measured => ({
      width: FULL_WIDTH,
      sizes: new Map(ids.map((id) => [id, { width: FULL_WIDTH, height: heights.get(id) ?? 0 }])),
      between: (over, under) => (isLined(over, under) ? hairline : 0),
    }),
    [ids, heights, isLined, hairline],
  );
  const shifts = useShifts(ids, measured);
  const places = useMemo(() => placesIn(ids, measured), [ids, measured]);
  const drawnAt = (id: string): Point => ({
    x: 0,
    y: (places.get(id) ?? 0) + (shifts.get(id) ?? 0),
  });
  const { order, frames, liftedId, ontoId, touch } = useSorting({
    ids,
    measured,
    onReorder,
    onto,
    drawnAt,
  });
  const target = ontoId === null ? undefined : frames.get(ontoId);
  const isLinedOver = (list: readonly string[], id: string): boolean => {
    const over = list[list.indexOf(id) - 1];
    return over !== undefined && isLined(over, id);
  };
  return (
    <SortingContext value={liftedId !== null}>
      {ids.map((id) => {
        const shift = shifts.get(id) ?? 0;
        return (
          <Item
            key={id}
            id={id}
            shift={shift}
            y={(frames.get(id)?.y ?? 0) - (places.get(id) ?? 0) - shift}
            hasRoomOver={isLinedOver(ids, id)}
            hasLineOver={id !== liftedId && isLinedOver(order, id)}
            isLifted={id === liftedId}
            isMotionReduced={isMotionReduced}
            touch={touch}
            onHeight={onHeight}
            renderItem={renderItem}
          />
        );
      })}
      {ontoId === null || target === undefined ? null : (
        <View
          pointerEvents="none"
          // Over the lifted element, which hides the one it is held over. The list is at the top of the view around it.
          style={{
            position: 'absolute',
            top: target.y,
            left: 0,
            right: 0,
            height: target.height,
            zIndex: 2,
          }}
        >
          {onto?.renderTarget(ontoId)}
        </View>
      )}
    </SortingContext>
  );
};
