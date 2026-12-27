import { act, createRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { expect, it } from 'vitest';

import { mount } from '@/testing/render-harness';

import { useDragScroller } from './use-drag-scroller';

const NO_VIEW = { frame: createRef<never>(), scroll: createRef<never>() };

it('knows during a drag that a list at its end moves back as it shows more or gets lower', () => {
  let list: ReturnType<typeof useDragScroller> | undefined;
  const List = () => {
    list = useDragScroller(NO_VIEW);
    return null;
  };
  const m = mount(<List />);
  if (list === undefined) throw new Error('not mounted');
  const { scroller, events } = list;
  const isHigh = (height: number) => {
    events.onLayout({ nativeEvent: { layout: { height } } } as LayoutChangeEvent);
  };
  act(() => {
    isHigh(400);
    events.onContentSizeChange(300, 1000);
    events.onScroll({
      nativeEvent: { contentOffset: { x: 0, y: 600 } },
    } as NativeSyntheticEvent<NativeScrollEvent>);
    scroller.hold();
  });
  expect(scroller.offset()).toBe(600);
  // What stood under the list went away.
  isHigh(500);
  expect(scroller.offset()).toBe(500);
  events.onContentSizeChange(300, 900);
  expect(scroller.offset()).toBe(400);
  m.unmount();
});
