import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';
import { View, type ViewProps } from 'react-native';
import {
  GestureDetector,
  type PanGestureConfig,
  usePanGesture,
} from 'react-native-gesture-handler';

import type { TouchRoom } from './touch-growth';

type Grip = {
  /** The touch that drags the element. */
  readonly pan: PanGestureConfig;
  /** The grip is there no more: the phone tells it nothing of the finger that may have held it. */
  readonly onGone: () => void;
};

/** Of the element of a sortable list around it; outside of one there is nothing to drag. */
export const GripContext = createContext<Grip>({
  pan: { enabled: false },
  onGone: () => undefined,
});

type Props = Pick<
  ViewProps,
  'style' | 'testID' | 'accessible' | 'accessibilityLabel' | 'children'
> & {
  readonly children: ReactNode;
  /** How far the touch zone goes over the edges of what is drawn. */
  readonly growth?: TouchRoom;
};

/** What the element is lifted by: the whole of it, or a handle in it. A touch beside it is not the drag's. */
export const SortableGrip = ({ growth, ...drawn }: Props) => {
  const { pan: touch, onGone } = useContext(GripContext);
  useEffect(() => onGone, [onGone]);
  // The same object between renders: a new one would configure the native gesture anew during its drag.
  const config = useMemo(
    () => (growth === undefined ? touch : { ...touch, hitSlop: growth }),
    [touch, growth],
  );
  const pan = usePanGesture(config);
  return (
    <GestureDetector gesture={pan}>
      <View collapsable={false} {...drawn} />
    </GestureDetector>
  );
};
