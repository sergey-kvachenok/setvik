import { act, type ComponentRef, useContext, useRef } from 'react';
import { View } from 'react-native';
import { afterEach, expect, it, vi } from 'vitest';

import { layOut, measured } from '@/testing/layout';
import { setReducedMotion } from '@/testing/reduced-motion';
import { mount } from '@/testing/render-harness';

import { type DragScroller, DragScrollerContext } from './drag-scroller';
import { FormScroll } from './form-scroll';
import { RevealContext } from './use-reveal';

afterEach(() => {
  vi.restoreAllMocks();
});

it('what comes to be shown while an element is held is scrolled to once it is let go', async () => {
  let scroller: DragScroller | undefined;
  let show: () => void = () => undefined;
  const Below = () => {
    scroller = useContext(DragScrollerContext);
    const reveal = useContext(RevealContext);
    const place = useRef<ComponentRef<typeof View>>(null);
    show = () => {
      if (place.current !== null) reveal(place.current);
    };
    return <View ref={place} testID="below" />;
  };
  const isBelow = (element: HTMLElement) => element.dataset.testid === 'below';
  // It lies 500 under the top of the content and is 100 high, and 200 are seen.
  layOut((element) => ({ width: 300, height: isBelow(element) ? 100 : 200 }));
  vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return isBelow(this) ? 500 : 0;
  });
  setReducedMotion(true);
  const scrolled = vi.fn();
  Object.assign(HTMLElement.prototype, { scroll: scrolled });
  const m = mount(
    <FormScroll contentContainerStyle={{}}>
      <Below />
    </FormScroll>,
  );
  await measured();
  act(() => {
    scroller?.hold();
    show();
  });
  await measured();
  expect(scrolled).not.toHaveBeenCalled();
  act(() => {
    scroller?.letGo();
  });
  await act(() => new Promise((done) => requestAnimationFrame(done)));
  await measured();
  expect(scrolled.mock.calls).toEqual([[{ top: 400, left: 0, behavior: 'auto' }]]);
  m.unmount();
});
