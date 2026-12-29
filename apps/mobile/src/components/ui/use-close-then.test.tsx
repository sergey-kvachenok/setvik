import { act, useState } from 'react';
import { Pressable } from 'react-native';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { type Mounted, mount } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';

import { useCloseThen } from './use-close-then';
import { DOUBLE_TAP_MS, OneAtATimeContext, useOneAtATime } from './use-one-at-a-time';

const [LINE, OPEN] = ['line', 'open'];
const done: string[] = [];

const Line = ({ onClose }: { readonly onClose: () => void }) => {
  const closeThen = useCloseThen(onClose);
  return (
    <Pressable
      testID={LINE}
      onPress={() => {
        closeThen(() => {
          done.push('act');
        });
      }}
    />
  );
};
const Screen = () => {
  const oneAtATime = useOneAtATime();
  const [isOpen, setOpen] = useState(true);
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Pressable
        testID={OPEN}
        onPress={() => {
          setOpen(true);
        }}
      />
      {isOpen ? (
        <Line
          onClose={() => {
            done.push('close');
            setOpen(false);
          }}
        />
      ) : null}
    </OneAtATimeContext>
  );
};

let m: Mounted;
const { find, tap, tapTwice } = gesturesOn(() => m.container);

beforeEach(() => {
  vi.useFakeTimers();
  done.length = 0;
  m = mount(<Screen />);
});
afterEach(() => {
  m.unmount();
  vi.useRealTimers();
});

it('closes the sheet and then acts, once for two fast taps', () => {
  tapTwice(LINE);
  expect(done).toEqual(['close', 'act']);
  expect(find(LINE)).toBeNull();
});

it('acts again in a sheet that was opened later', () => {
  tap(LINE);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
  tap(OPEN);
  tap(LINE);
  expect(done).toEqual(['close', 'act', 'close', 'act']);
});
