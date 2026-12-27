import { act, Fragment, type ReactNode, useEffect, useState } from 'react';
import { Animated, Text } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { layOut, measured } from '@/testing/layout';
import { setReducedMotion } from '@/testing/reduced-motion';
import { mount, type Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';

import { DragHandle } from './drag-handle';
import { SortableColumn } from './sortable-column';

// Elements of very different heights, as the exercises of a workout are: «O» is the open one, 400 high, the
// others are 60. Between two low ones there is a line, 1 high. The page of the tests lays nothing out,
// so `seen` adds up where the layout of the phone would draw an element.

const OPEN = 'O';
let openHeight = 400;
const heightOf = (id: string): number => (id === OPEN ? openHeight : 60);

let m: Mounted;
const taken = vi.fn<(ids: readonly string[]) => boolean>(() => true);
const drawn = vi.fn();
const { byTestId, drag } = gesturesOn(() => m.container);
const handle = (id: string) => `handle-${id}`;

const isLined = (over: string, under: string) => over !== OPEN && under !== OPEN;
/** Draws one element another way, as an exercise is when it opens or closes: its handle is another one. */
let drawAnew: (id: string) => void;
const Drawn = ({ id, children }: { readonly id: string; readonly children: ReactNode }) => {
  const [anew, setAnew] = useState('');
  useEffect(() => {
    const before = drawAnew;
    drawAnew = (one) => {
      if (one === id) setAnew('anew');
      else before(one);
    };
  }, [id]);
  return <Fragment key={anew}>{children}</Fragment>;
};
const renderItem = (id: string, isLifted: boolean) => {
  drawn(id);
  return (
    <Drawn id={id}>
      <DragHandle testID={handle(id)} label="drag" gap={8} />
      <Text testID={id}>{isLifted ? `${id} lifted` : id}</Text>
    </Drawn>
  );
};

/** Another list than the one that is shown, as after a change behind it. */
let showOnly: (ids: string) => void;
const dropped = vi.fn();
/** Every element but «S» may be dropped onto another. */
const onto = {
  isFor: (id: string) => id !== 'S',
  onDrop: dropped,
  renderTarget: (id: string) => <Text testID="target">{id}</Text>,
};
const List = ({ first, isJoining }: { readonly first: string; readonly isJoining: boolean }) => {
  const [ids, setIds] = useState<readonly string[]>(() => first.split(''));
  useEffect(() => {
    showOnly = (next) => {
      setIds(next.split(''));
    };
  }, []);
  return (
    <SortableColumn
      ids={ids}
      renderItem={renderItem}
      isLined={isLined}
      onto={isJoining ? onto : undefined}
      onReorder={(next) => {
        if (taken(next)) setIds(next);
      }}
    />
  );
};

let layAgain: () => void;
const open = async (first: string, isJoining = false) => {
  m = mount(<List first={first} isJoining={isJoining} />);
  await measured();
  drawn.mockClear();
};

/** What a drag moves, and around it what the layout puts at a place. */
const cellOf = (id: string): HTMLElement => {
  const cell = byTestId(handle(id)).parentElement?.parentElement;
  if (!cell) throw new Error(`no cell of ${id}`);
  return cell;
};
const itemOf = (id: string): HTMLElement => {
  const item = cellOf(id).parentElement;
  if (item === null) throw new Error(`no item of ${id}`);
  return item;
};
const movedBy = (element: HTMLElement): number =>
  [...element.style.transform.matchAll(/translateY\((.+?)px\)/g)].reduce(
    (sum, [, by]) => sum + Number(by),
    0,
  );
/** Where the top of an element is drawn: the layout puts them one under another, and transforms move them. */
const seen = (id: string): number => {
  let top = 0;
  for (const text of m.container.querySelectorAll('[data-testid]:not([data-testid^="handle"])')) {
    const at = text.getAttribute('data-testid') ?? '';
    top += Number.parseFloat(itemOf(at).style.marginTop || '0');
    if (at === id) return top + movedBy(cellOf(id));
    top += heightOf(at);
  }
  throw new Error(`no ${id}`);
};
const allSeen = (ids: string) => ids.split('').map(seen);
const order = () => taken.mock.calls.map(([ids]) => ids.join(''));

beforeEach(() => {
  openHeight = 400;
  drawAnew = () => undefined;
  taken.mockReset().mockReturnValue(true);
  layAgain = layOut((element) => {
    const [text] = element.querySelectorAll('[data-testid]:not([data-testid^="handle"])');
    return { width: 300, height: heightOf(text?.getAttribute('data-testid') ?? '') };
  });
  setReducedMotion(true);
});
afterEach(() => {
  m.unmount();
  vi.restoreAllMocks();
});

it('stands as the layout puts it, with a line only between two low ones', async () => {
  await open('abOc');
  expect(allSeen('abOc')).toEqual([0, 61, 121, 521]);
});

it('lifts by the handle only, and a touch of the rest of the element is not the drag', async () => {
  await open('abOc');
  const beside = drag('a');
  beside.by(0, 100);
  beside.up();
  expect(taken).not.toHaveBeenCalled();
  const finger = drag(handle('a'));
  expect(byTestId('a').textContent).toBe('a lifted');
  finger.up();
  expect(taken).not.toHaveBeenCalled();
});

it('an element follows the finger and the others make room, over elements of any height', async () => {
  await open('abOc');
  const finger = drag(handle('a'));
  finger.by(0, 30);
  expect(allSeen('abOc')).toEqual([30, 61, 121, 521]);
  finger.by(0, 40);
  // Over «b» now: it goes up. The line stands between the two again.
  expect(allSeen('baOc')).toEqual([0, 70, 121, 521]);
  finger.by(0, 280);
  // Its middle is under the middle of the open one, which goes up by the height of a low one.
  expect(allSeen('bOac')).toEqual([0, 60, 350, 521]);
  finger.up();
  expect(order()).toEqual(['bOac']);
  expect(allSeen('bOac')).toEqual([0, 60, 460, 521]);
});

it('the open one is dragged as well, over the low ones', async () => {
  await open('abOc');
  const finger = drag(handle(OPEN));
  finger.by(0, -300);
  expect(allSeen('Oabc')).toEqual([-179, 400, 461, 522]);
  finger.up();
  expect(order()).toEqual(['Oabc']);
  expect(allSeen('Oabc')).toEqual([0, 400, 461, 522]);
});

it('at a drop nothing jumps: each element is drawn where it was in the same drawing as the new order', async () => {
  const animated = vi.spyOn(Animated, 'timing');
  setReducedMotion(false);
  await open('abOc');
  const finger = drag(handle('a'));
  finger.by(0, 350);
  const held = seen('a');
  // Nothing the animation does is there yet: only what is drawn with the new order.
  animated.mockReturnValue({ start: vi.fn(), stop: vi.fn(), reset: vi.fn() });
  const others = allSeen('bO');
  finger.up();
  expect(order()).toEqual(['bOac']);
  expect(seen('a')).toBe(held);
  expect(allSeen('bO')).toEqual(others);
});

it('one drag after another starts from what is seen', async () => {
  await open('abOc');
  const first = drag(handle('a'));
  first.by(0, 1000);
  first.up();
  expect(allSeen('bOca')).toEqual([0, 60, 460, 521]);
  const second = drag(handle('a'));
  second.by(0, -20);
  expect(seen('a')).toBe(501);
  second.by(0, -1000);
  second.up();
  expect(order()).toEqual(['bOca', 'abOc']);
  expect(allSeen('abOc')).toEqual([0, 61, 121, 521]);
});

it('a height that changes at rest moves nothing by itself, and the next drag knows it', async () => {
  await open('abOc');
  openHeight = 200;
  act(layAgain);
  await measured();
  expect(allSeen('abOc')).toEqual([0, 61, 121, 321]);
  const finger = drag(handle('c'));
  finger.by(0, -130);
  expect(allSeen('abcO')).toEqual([0, 61, 191, 182]);
  finger.up();
  expect(order()).toEqual(['abcO']);
});

it('a height that changes under the finger moves the others, and the drag goes on', async () => {
  await open('abOc');
  const finger = drag(handle('c'));
  finger.by(0, -10);
  openHeight = 200;
  act(layAgain);
  await measured();
  expect(byTestId('c').textContent).toBe('c lifted');
  // Under the finger still, and with the open one low it is past the end of it.
  expect(seen('c')).toBe(511);
  finger.by(0, -400);
  expect(allSeen('abcO')).toEqual([0, 61, 111, 182]);
  finger.up();
  expect(order()).toEqual(['abcO']);
  expect(allSeen('abcO')).toEqual([0, 61, 122, 182]);
});

it.each([330, 470])(
  'the held one getting %i high under a finger that does not move goes nowhere',
  async (height) => {
    await open('abOc');
    const finger = drag(handle(OPEN));
    openHeight = height;
    act(layAgain);
    await measured();
    expect(allSeen('abOc')).toEqual([0, 61, 121, 121 + height]);
    finger.up();
    expect(taken).not.toHaveBeenCalled();
  },
);

it('an order that was not taken goes back, and so does a drag the system took away', async () => {
  taken.mockReturnValue(false);
  await open('abOc');
  const refused = drag(handle('a'));
  refused.by(0, 70);
  refused.up();
  expect(taken).toHaveBeenCalledOnce();
  expect(allSeen('abOc')).toEqual([0, 61, 121, 521]);
  const lost = drag(handle('a'));
  lost.by(0, 70);
  lost.cancel();
  expect(taken).toHaveBeenCalledOnce();
  expect(allSeen('abOc')).toEqual([0, 61, 121, 521]);
});

it('an element that goes or comes under the finger ends the drag, and all stand at their places', async () => {
  await open('abOc');
  const finger = drag(handle('a'));
  finger.by(0, 70);
  act(() => {
    showOnly('aOc');
  });
  expect(byTestId('a').textContent).toBe('a');
  expect(allSeen('aOc')).toEqual([0, 60, 460]);
  finger.up();
  act(() => {
    showOnly('aOcb');
  });
  expect(allSeen('aOcb')).toEqual([0, 60, 460, 521]);
  expect(taken).not.toHaveBeenCalled();
});

it('an element drawn anew under the finger ends the drag of it, and the next drag works', async () => {
  await open('abOc');
  const finger = drag(handle('a'));
  finger.by(0, 70);
  act(() => {
    drawAnew('a');
  });
  expect(byTestId('a').textContent).toBe('a');
  expect(allSeen('abOc')).toEqual([0, 61, 121, 521]);
  expect(taken).not.toHaveBeenCalled();
  const next = drag(handle('a'));
  next.by(0, 70);
  next.up();
  expect(order()).toEqual(['baOc']);
});

it('another one drawn anew meanwhile does not end it', async () => {
  await open('abOc');
  const finger = drag(handle('a'));
  finger.by(0, 70);
  act(() => {
    drawAnew('c');
  });
  expect(byTestId('a').textContent).toBe('a lifted');
  finger.up();
  expect(order()).toEqual(['baOc']);
});

it('draws nothing while the finger moves over the same order, and no other element at all', async () => {
  await open('abOc');
  const finger = drag(handle('a'));
  expect(drawn.mock.calls).toEqual([['a']]);
  drawn.mockClear();
  for (let move = 0; move < 20; move += 1) finger.by(0, 1);
  expect(drawn).not.toHaveBeenCalled();
});

describe('a list where an element may be dropped onto another', () => {
  const target = () => m.container.querySelector('[data-testid="target"]');
  beforeEach(() => {
    dropped.mockReset();
  });

  it('marks the one the finger is over the middle of, which stands still, and drops onto it', async () => {
    await open('abc', true);
    const finger = drag(handle('a'));
    // At the near edge of «b» nothing changes.
    finger.by(0, 40);
    expect([allSeen('abc'), target()]).toEqual([[40, 61, 122], null]);
    finger.by(0, 20);
    expect(allSeen('abc')).toEqual([60, 61, 122]);
    expect(target()?.textContent).toBe('b');
    finger.up();
    expect(dropped).toHaveBeenCalledExactlyOnceWith('a', 'b');
    expect(taken).not.toHaveBeenCalled();
    expect([allSeen('abc'), target()]).toEqual([[0, 61, 122], null]);
  });

  it('past the middle the order changes, and the next one waits for the finger in its place', async () => {
    await open('abc', true);
    const finger = drag(handle('a'));
    finger.by(0, 80);
    expect([allSeen('bac'), target()]).toEqual([[0, 80, 122], null]);
    finger.by(0, 42);
    expect(target()?.textContent).toBe('c');
    expect(allSeen('bac')).toEqual([0, 122, 122]);
    finger.by(0, 20);
    finger.up();
    expect(order()).toEqual(['bca']);
    expect(dropped).not.toHaveBeenCalled();
  });

  it('upwards the same', async () => {
    await open('abc', true);
    const finger = drag(handle('c'));
    finger.by(0, -60);
    expect(target()?.textContent).toBe('b');
    finger.by(0, -20);
    finger.up();
    expect(order()).toEqual(['acb']);
  });

  it('a high one goes by the finger on its handle, not by its middle', async () => {
    // The finger comes down at 500 of the page, 22 under the top of the element.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 478, 300, 400),
    );
    await open('Oab', true);
    const finger = drag(handle(OPEN));
    await measured();
    finger.by(0, 255);
    expect([allSeen('Oab'), target()]).toEqual([[255, 400, 461], null]);
    // At 430 of the list, where the middle of «a» is.
    finger.by(0, 153);
    expect(target()?.textContent).toBe('a');
    finger.up();
    expect(dropped).toHaveBeenCalledExactlyOnceWith(OPEN, 'a');
  });

  it('one that is dropped onto nothing is dragged by its middle, as in a list without it', async () => {
    await open('Sab', true);
    const finger = drag(handle('S'));
    finger.by(0, 31);
    expect([allSeen('aSb'), target()]).toEqual([[0, 31, 122], null]);
    finger.up();
    expect(order()).toEqual(['aSb']);
  });
});
