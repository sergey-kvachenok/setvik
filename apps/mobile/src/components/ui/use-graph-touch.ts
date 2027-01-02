import { useMemo } from 'react';
import { useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';

import { useTheme } from '@/lib/theme/use-theme';

/** However long the finger rests before it goes up, it is a tap. */
const LONGEST_TAP_MS = 60_000;

type Finger = { readonly x: number };

/**
 * A tap on a graph, or a finger that goes along it: `onFinger` hears where it is from the left edge. A finger that goes up or down
 * first is the page's, which scrolls. Who gets it is decided on the native side, as of every drag (sortable-cell.tsx).
 */
export const useGraphTouch = (onFinger: (x: number) => void) => {
  const { drag } = useTheme().theme.layout.graph;
  // The same objects between renders: new ones would configure the native gestures anew during a drag. Only what joins the two
  // is new at each render (useCompetingGestures): the native side is then told again who gives way to whom, the same each time.
  const config = useMemo(() => {
    const show = ({ x }: Finger) => {
      onFinger(x);
    };
    const common = { disableReanimated: true, onActivate: show } as const;
    return {
      tap: { ...common, maxDistance: drag, maxDuration: LONGEST_TAP_MS },
      pan: {
        ...common,
        maxPointers: 1,
        activeOffsetX: [-drag, drag] as [number, number],
        failOffsetY: [-drag, drag] as [number, number],
        onUpdate: show,
      },
    };
  }, [drag, onFinger]);
  return useCompetingGestures(useTapGesture(config.tap), usePanGesture(config.pan));
};
