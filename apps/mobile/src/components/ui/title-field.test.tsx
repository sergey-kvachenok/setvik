import { type ReactNode, useLayoutEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { tellWindow } from '@/testing/android-window';
import { mount, type Mounted } from '@/testing/render-harness';

// When the field asks for the keyboard; whether Android then shows it, a device says.

vi.mock('react-native', async (original) => ({
  ...(await original<object>()),
  ...(await import('@/testing/android-window')).ANDROID_WINDOW,
}));

const { TitleField } = await import('./title-field');

const onTyped = vi.fn(() => true);
let m: Mounted;
let isFocusedAsMounted = false;
/** Notes what has the focus when the field is there and no effect of it has run. */
const AsMounted = ({ children }: { readonly children: ReactNode }) => {
  useLayoutEffect(() => {
    isFocusedAsMounted = document.activeElement?.tagName === 'TEXTAREA';
  }, []);
  return children;
};
const open = () => {
  m = mount(
    <AsMounted>
      <TitleField testID="title" label="Name" initial="Split" maxLength={40} onTyped={onTyped} />
    </AsMounted>,
  );
};
const hasFocus = () => document.activeElement === m.container.querySelector('textarea');

afterEach(() => {
  tellWindow('focus');
  onTyped.mockClear();
});

describe('a title that is a field', () => {
  it('has the focus at once, and is taken once when it goes away', () => {
    open();
    expect(hasFocus()).toBe(true);
    m.unmount();
    expect(onTyped.mock.calls).toEqual([['Split']]);
  });

  it('has it from its own autoFocus alone: a call at the mount may come before the view is in the window', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    open();
    expect(isFocusedAsMounted).toBe(true);
    expect(focus).toHaveBeenCalledTimes(1);
    focus.mockRestore();
    m.unmount();
  });

  it('opened from a sheet waits until the window of the sheet is gone', () => {
    tellWindow('blur');
    open();
    expect(isFocusedAsMounted).toBe(false);
    expect(hasFocus()).toBe(false);
    tellWindow('focus');
    expect(hasFocus()).toBe(true);
    m.unmount();
  });
});
