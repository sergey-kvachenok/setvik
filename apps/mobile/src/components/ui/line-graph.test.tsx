import { act } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import { LAYOUT } from '@/lib/theme/tokens';
import { layOut } from '@/testing/layout';
import { mount, type Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';

import { LineGraph } from './line-graph';
import { PART_TEST_ID } from './part-test-ids';

// What a graph draws by its width is there at once. jsdom lays nothing out: here a view that is asked says its width, and no layout is
// told until `tellLayout`. That the phone answers before it draws is seen only on it.

const BESIDE = 47;
const ID = 'graph';
let m: Mounted;
let width: number;
const { byTestId } = gesturesOn(() => m.container);

afterEach(() => {
  m.unmount();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const pictureWidth = (): number => {
  const greatest = byTestId(PART_TEST_ID.greatest(ID));
  return Number.parseFloat(greatest.parentElement?.style.width ?? '');
};

it('is drawn before its layout is told, and again at another width', () => {
  vi.useFakeTimers();
  width = 200;
  const tellLayout = layOut(() => ({ width: width + LAYOUT.graph.right, height: 100 }));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => ({ left: BESIDE, width: width + LAYOUT.graph.right }) as DOMRect,
  );
  m = mount(
    <LineGraph
      testID={ID}
      label="Graph"
      of="all"
      points={[
        { id: 'a', at: 0, value: 1 },
        { id: 'b', at: 1, value: 2 },
      ]}
      unit={1}
      write={String}
      tell={() => ({ value: '', note: '' })}
      ends={['', '']}
    />,
  );
  expect(pictureWidth()).toBe(200);
  width = 300;
  act(() => {
    tellLayout();
    vi.runAllTimers();
  });
  expect(pictureWidth()).toBe(300);
});
