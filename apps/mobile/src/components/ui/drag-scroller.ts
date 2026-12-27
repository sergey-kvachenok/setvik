import { createContext } from 'react';

/** What a drag asks of the list that scrolls around the dragged elements. */
export type DragScroller = {
  /** How far the list is scrolled. */
  readonly offset: () => number;
  /** Whether a drag goes on. */
  readonly isHeld: () => boolean;
  /** A drag begins: until it ends the drag alone scrolls. */
  readonly hold: () => void;
  readonly letGo: () => void;
  /** Scrolls for a finger that was at the height `finger` for `elapsedMs`; false: there is nowhere to go. */
  readonly scrollUnder: (finger: number, elapsedMs: number) => boolean;
};

/** Of what scrolls around the elements (DragScroll, FormScroll); without one a drag scrolls nothing. */
export const DragScrollerContext = createContext<DragScroller>({
  offset: () => 0,
  isHeld: () => false,
  hold: () => undefined,
  letGo: () => undefined,
  scrollUnder: () => false,
});
