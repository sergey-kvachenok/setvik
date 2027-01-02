import { type ComponentRef, useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { LayoutChangeEvent, View } from 'react-native';

/** Where a view begins in its parent, and how wide it is. */
type Place = { readonly x: number; readonly width: number };

/**
 * The place of a view for what is drawn by its width: null until it is known. It is measured before anything is drawn, when the
 * view comes and when `of`, what stands in it and beside it, changes; and told by `onLayout` when it changes by itself (the
 * phone is turned, the font grows). A view that is not laid out has no width: the last one known stays.
 */
export const useMeasuredPlace = (of: unknown) => {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [place, setPlace] = useState<Place | null>(null);
  const take = useCallback(({ x, width }: Place) => {
    if (width <= 0) return;
    setPlace((known) => (known?.x === x && known.width === width ? known : { x, width }));
  }, []);
  useLayoutEffect(() => {
    const parent = ref.current?.parentElement;
    if (ref.current === null || parent === null || parent === undefined) return;
    const { left, width } = ref.current.getBoundingClientRect();
    take({ x: left - parent.getBoundingClientRect().left, width });
  }, [of, take]);
  const onLayout = useCallback(
    ({ nativeEvent }: LayoutChangeEvent) => {
      take(nativeEvent.layout);
    },
    [take],
  );
  return { ref, place, onLayout };
};
