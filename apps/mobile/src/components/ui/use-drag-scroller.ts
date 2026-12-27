import { type ComponentRef, type RefObject, useMemo, useRef, useState } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollViewInstance,
  View,
} from 'react-native';

import { SCROLL_EVENT_MS } from '@/lib/theme/tokens';

import type { DragScroller } from './drag-scroller';
import { offsetUnder } from './edge-scroll';

type Scrolling = {
  /** What is seen of the list: of its height, wherever it is in the window. */
  readonly frame: RefObject<Pick<ComponentRef<typeof View>, 'measureInWindow'> | null>;
  readonly scroll: RefObject<Pick<ScrollViewInstance, 'scrollTo'> | null>;
  /** An element is held no more. */
  readonly onLetGo?: () => void;
};

/**
 * What a list that scrolls is to a drag in it: `scroller` for the drag, and `events` for the ScrollView, by
 * which it knows how far it is scrolled.
 */
export const useDragScroller = ({ frame, scroll, onLetGo }: Scrolling) => {
  const seen = useRef({ offset: 0, height: 0, contentHeight: 0 });
  /** While an element is held: where the top edge is, null until it is measured. */
  const held = useRef<{ top: number | null } | null>(null);
  const [scroller] = useState((): DragScroller => ({
    offset: () => seen.current.offset,
    isHeld: () => held.current !== null,
    hold: () => {
      const drag: { top: number | null } = { top: null };
      held.current = drag;
      // In the window, as the place of the finger is.
      frame.current?.measureInWindow((_x, top) => {
        drag.top = top;
      });
    },
    letGo: () => {
      held.current = null;
      onLetGo?.();
    },
    scrollUnder: (finger, elapsedMs) => {
      if (held.current === null) return false;
      const { top } = held.current;
      if (top === null) return true;
      const { offset, height, contentHeight } = seen.current;
      const edges = { top, bottom: top + height };
      const end = Math.max(0, contentHeight - height);
      const next = offsetUnder(finger, edges, { offset, end }, elapsedMs);
      if (next === offset) return false;
      seen.current.offset = next;
      scroll.current?.scrollTo({ y: next, animated: false });
      return true;
    },
  }));
  const events = useMemo(() => {
    // During a drag these say where the list was some frames ago: the drag knows where it is.
    const follow = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (held.current === null) seen.current.offset = nativeEvent.contentOffset.y;
    };
    return {
      scrollEventThrottle: SCROLL_EVENT_MS,
      onScroll: follow,
      onScrollEndDrag: follow,
      onMomentumScrollEnd: follow,
      onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
        seen.current.height = nativeEvent.layout.height;
      },
      onContentSizeChange: (_width: number, contentHeight: number) => {
        const { offset, height } = seen.current;
        // A list that got lower is moved back to its new end.
        const end = Math.max(0, contentHeight - height);
        seen.current = { height, contentHeight, offset: Math.min(offset, end) };
      },
    };
  }, []);
  return { scroller, events };
};
