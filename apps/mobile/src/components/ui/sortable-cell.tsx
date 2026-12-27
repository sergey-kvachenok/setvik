import {
  type ComponentRef,
  memo,
  type ReactNode,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { Animated, type View, type ViewStyle } from 'react-native';
import type { PanGestureConfig, PanGestureEvent } from 'react-native-gesture-handler';

import { MOVE_MS } from '@/lib/theme/tokens';

import type { Point } from './frames-in-lines';
import { GripContext } from './sortable-grip';

/** The element under the finger, as the drag reaches it past the rendering. */
export type LiftedTile = {
  /** Draws it this far from where the layout has it. */
  readonly show: (at: Point) => void;
  /** Tells where its top is in the window, as the place of the finger is told. */
  readonly measure: (tell: (top: number) => void) => void;
  /** The drag is over: it goes to the place it is rendered at. */
  readonly land: () => void;
};

/** What a list does with a touch of an element; the same functions while the list is there. */
export type SortableTouch = {
  readonly lift: (id: string, finger: Point, tile: LiftedTile) => void;
  readonly follow: (finger: Point) => void;
  /** The finger went up here, which may be further than its last move said. */
  readonly release: (finger: Point) => void;
  readonly cancel: () => void;
  /** What the element is held by went away, as when it is drawn another way: a drag of it is over. */
  readonly loseGrip: (id: string) => void;
};

type Props = {
  readonly id: string;
  readonly style?: ViewStyle;
  /**
   * A part of how far down it is drawn that is not animated: it changes in the same drawing as the layout does
   * (SortableColumn). In the transform of the same view, so that the view is where it is drawn: Android finds no
   * touch in a view that is moved out of the one around it.
   */
  readonly shift?: number;
  /** How far it is drawn from there. */
  readonly x: number;
  readonly y: number;
  readonly width?: number;
  readonly height?: number;
  readonly isLifted: boolean;
  readonly isMotionReduced: boolean;
  readonly touch: SortableTouch;
  /**
   * It holds a SortableGrip, by which the element is lifted. A view around the grip that looks otherwise once
   * the element is lifted has `collapsable={false}`: without it the phone keeps the children of a plain view in
   * the one around it, and a scale or a shadow would move the grip into the view, which ends its touch.
   */
  readonly renderItem: (id: string, isLifted: boolean) => ReactNode;
};

const fingerOf = ({
  absoluteX,
  absoluteY,
}: Pick<PanGestureEvent, 'absoluteX' | 'absoluteY'>): Point => ({
  x: absoluteX,
  y: absoluteY,
});

/**
 * An element of a sortable list at its place. A finger on its grip lifts it at once and it follows the
 * finger; one that is not lifted goes to its place. Only its animated value moves: nothing is rendered per
 * move.
 */
export const SortableCell = memo(function SortableCell({
  id,
  style,
  shift = 0,
  x,
  y,
  width,
  height,
  isLifted,
  isMotionReduced,
  touch,
  renderItem,
}: Props) {
  const cell = useRef<ComponentRef<typeof View>>(null);
  const [place] = useState(() => new Animated.ValueXY({ x, y }));
  // Another sum for another shift: the native side goes on with the old number of one that stays.
  const down = useMemo(() => Animated.add(place.y, shift), [place, shift]);
  // A drag that begins and ends before React renders changes nothing else here, and it has moved the element.
  const [landings, land] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (isLifted) return undefined;
    const duration = isMotionReduced ? 0 : MOVE_MS;
    const move = Animated.timing(place, { toValue: { x, y }, duration, useNativeDriver: true });
    move.start();
    return () => {
      move.stop();
    };
  }, [place, x, y, isLifted, isMotionReduced, landings]);
  const grip = useMemo(() => {
    const pan: PanGestureConfig = {
      ...AT_ONCE_WITH_ONE_FINGER,
      onBegin: (event) => {
        const show = (at: Point) => {
          place.setValue(at);
        };
        const measure: LiftedTile['measure'] = (tell) => {
          cell.current?.measureInWindow((_x, top) => {
            tell(top);
          });
        };
        touch.lift(id, fingerOf(event), { show, measure, land });
      },
      onUpdate: (event) => {
        touch.follow(fingerOf(event));
      },
      // Told also of a finger that went up without one move, for which the pan itself only fails.
      onTouchesUp: ({ changedTouches: [finger] }) => {
        if (finger !== undefined) touch.release(fingerOf(finger));
      },
      // After a release there is nothing left to cancel.
      onFinalize: touch.cancel,
    };
    const onGone = () => {
      touch.loseGrip(id);
    };
    return { pan, onGone };
  }, [id, touch, place]);
  return (
    <Animated.View
      ref={cell}
      pointerEvents="box-none"
      style={[
        style,
        {
          width,
          height,
          zIndex: isLifted ? 1 : 0,
          transform: [{ translateX: place.x }, { translateY: down }],
        },
      ]}
    >
      <GripContext value={grip}>{renderItem(id, isLifted)}</GripContext>
    </Animated.View>
  );
});

/**
 * The first move of the finger is the drag's: decided on the native side, before the list around takes it.
 * A second finger on an element ends it; one beside the elements does not, and the first drags on. The callbacks run in JS, with the rest of the drag.
 */
const AT_ONCE_WITH_ONE_FINGER = {
  minDistance: 0,
  maxPointers: 1,
  disableReanimated: true,
} as const;
