import { useContext, useEffect, useMemo, useRef, useState } from 'react';

import { useOnLeave } from '@/lib/navigation/use-on-leave';
import { EDGE_SCROLL } from '@/lib/theme/tokens';

import { DragScrollerContext } from './drag-scroller';
import { type Drop, dropUnder } from './drop-under';
import { createEdgeScrolling } from './edge-scrolling';
import {
  type Frame,
  framesInLines,
  type Measured,
  orderUnder,
  type Point,
} from './frames-in-lines';
import type { LiftedTile, SortableTouch } from './sortable-cell';

type Held = {
  readonly id: string;
  /** The order it was lifted in. Another one by now: the list changed under the finger, and the drag is over. */
  readonly from: readonly string[];
  /** The order if the finger went up now. */
  readonly order: readonly string[];
  /** What it would be dropped onto then, instead of that order. */
  readonly onto: string | null;
  /** The highest the list was since: were it lower, what scrolls it could move it under the finger. */
  readonly height: number;
};

/** A drag as the touches and the frames know it. */
type Drag = Held & {
  /** Where the element was lifted from. */
  readonly frame: Frame;
  readonly tile: LiftedTile;
  readonly start: { readonly finger: Point; readonly offset: number };
  /** How far under the top of the element the finger took it; null until the phone has said it. */
  readonly grip: number | null;
  readonly finger: Point;
  /** Further than a mere touch: only then the list may scroll by itself. */
  readonly hasMoved: boolean;
};

/** How far the element is from where it was lifted: as far as the finger went, and the list under it. */
const travelOf = ({ start, finger }: Drag, offset: number): Point => ({
  x: finger.x - start.finger.x,
  y: finger.y - start.finger.y + offset - start.offset,
});

export type Onto = {
  readonly isFor: (id: string) => boolean;
  readonly onDrop: (id: string, onto: string) => void;
};

type Sorting = {
  readonly ids: readonly string[];
  readonly measured: Measured;
  readonly onReorder: (ids: readonly string[], draggedId: string) => void;
  /** Which elements may be dropped onto another, and what that does; without it a drag only orders. */
  readonly onto?: Onto | undefined;
  /** Where the layout draws an element that is not moved; without it every one at the start of the list. */
  readonly drawnAt?: (id: string) => Point;
};

const AT_START: Point = { x: 0, y: 0 };

const isSameOrder = (a: readonly string[], b: readonly string[]): boolean =>
  a.every((id, at) => id === b[at]);

/**
 * What a release now would do. An element that may be dropped onto another goes by the finger, which is what
 * the user points with, and by its middle until the phone has said where the finger took it; any other goes
 * by its middle.
 */
const dropOf = (
  { id, from, grip }: Pick<Drag, 'id' | 'from' | 'grip'>,
  { top, middle }: { readonly top: number; readonly middle: Point },
  { measured, onto }: Pick<Sorting, 'measured' | 'onto'>,
): Drop =>
  onto?.isFor(id) === true
    ? dropUnder(from, { id, y: grip === null ? middle.y : top + grip }, measured)
    : { order: orderUnder(from, { id, middle }, measured), onto: null };

/**
 * A drag in a list: which element is lifted, and where every one is meanwhile. The state changes when the
 * order does, not when the finger moves or the list scrolls. `onReorder` is called once, when the finger
 * goes up over another order, or `onto.onDrop` over another element; after it the list shows `ids` again,
 * which are the new order only when it was taken. An element that gets another size meanwhile moves the others, and the drag goes on.
 */
export const useSorting = ({ ids, measured, onReorder, onto, drawnAt }: Sorting) => {
  const [held, setHeld] = useState<Held | null>(null);
  const lifted = held?.from === ids ? held : null;
  const order = lifted?.order ?? ids;
  const laid = useMemo(() => framesInLines(order, measured), [order, measured]);
  const height = Math.max(laid.height, lifted?.height ?? 0);

  const latest = useRef({ ids, measured, onReorder, onto, drawnAt, laid });
  useEffect(() => {
    latest.current = { ids, measured, onReorder, onto, drawnAt, laid };
  });
  // The same drag for the touches and the frames, which may come faster than it is drawn.
  const drag = useRef<Drag | null>(null);
  const scroller = useContext(DragScrollerContext);

  const [touch] = useState((): SortableTouch & { readonly settle: () => boolean } => {
    /** Puts the element under the finger and the others in the order that means; false: the drag is over. */
    const settle = (): boolean => {
      const now = drag.current;
      if (now?.from !== latest.current.ids) return false;
      const { id, from, frame } = now;
      const travel = travelOf(now, scroller.offset());
      const place = { x: frame.x + travel.x, y: frame.y + travel.y };
      const drawn = latest.current.drawnAt?.(id) ?? AT_START;
      now.tile.show({ x: place.x - drawn.x, y: place.y - drawn.y });
      // As large as it is by now: it may have changed since it was lifted.
      const size = framesInLines(from, latest.current.measured).frames.get(id) ?? frame;
      const middle = { x: place.x + size.width / 2, y: place.y + size.height / 2 };
      const { order: next, onto } = dropOf(now, { top: place.y, middle }, latest.current);
      if (!isSameOrder(next, now.order) || onto !== now.onto) {
        const tall = framesInLines(next, latest.current.measured).height;
        const height = Math.max(now.height, tall);
        drag.current = { ...now, order: next, onto, height };
        setHeld({ id, from, order: next, onto, height });
      }
      return true;
    };
    const edge = createEdgeScrolling(scroller);
    const follow = (finger: Point) => {
      if (drag.current === null) return;
      drag.current = { ...drag.current, finger };
      settle();
    };
    const end = () => {
      edge.stop();
      scroller.letGo();
      drag.current?.tile.land();
      drag.current = null;
      setHeld(null);
    };
    return {
      settle,
      lift: (id, finger, tile) => {
        // A second finger, on another element.
        if (drag.current !== null) {
          end();
          return;
        }
        const { ids: from, laid } = latest.current;
        const frame = laid.frames.get(id);
        if (frame === undefined) return;
        const start = { finger, offset: scroller.offset() };
        const lifted: Held = { id, from, order: from, onto: null, height: laid.height };
        const held: Drag = { ...lifted, frame, tile, start, grip: null, finger, hasMoved: false };
        drag.current = held;
        tile.measure((top) => {
          // Of this drag only: the answer may come after another one began.
          if (drag.current?.start === start)
            drag.current = { ...drag.current, grip: finger.y - top };
        });
        scroller.hold();
        setHeld(lifted);
      },
      follow: (finger) => {
        follow(finger);
        const now = drag.current;
        if (now === null) return;
        const { x, y } = now.start.finger;
        const hasMoved =
          now.hasMoved || Math.hypot(finger.x - x, finger.y - y) >= EDGE_SCROLL.after;
        drag.current = { ...now, hasMoved };
        if (hasMoved) edge.follow(finger.y, settle);
      },
      release: (finger) => {
        follow(finger);
        const done = drag.current;
        end();
        if (done?.from !== latest.current.ids) return;
        const { onReorder, onto } = latest.current;
        if (done.onto !== null) onto?.onDrop(done.id, done.onto);
        else if (!isSameOrder(done.order, done.from)) onReorder(done.order, done.id);
      },
      cancel: end,
      loseGrip: (id) => {
        if (drag.current?.id === id) end();
      },
    };
  });
  // The list is another one now, under the finger: the drag was of the one before.
  useEffect(() => {
    if (drag.current !== null && drag.current.from !== ids) touch.cancel();
  }, [ids, touch]);
  // An element is higher or lower now: the others moved, and the lifted one stays under the finger.
  useEffect(() => {
    if (drag.current !== null) touch.settle();
  }, [measured, touch]);
  // The app leaves the foreground, or the screen its place in front.
  useOnLeave(touch.cancel);
  return {
    order,
    frames: laid.frames,
    height,
    liftedId: lifted?.id ?? null,
    ontoId: lifted?.onto ?? null,
    touch,
  };
};
