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
const open = () => {
  m = mount(
    <TitleField testID="title" label="Name" initial="Split" maxLength={40} onTyped={onTyped} />,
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

  it('opened from a sheet waits until the window of the sheet is gone', () => {
    tellWindow('blur');
    open();
    expect(hasFocus()).toBe(false);
    tellWindow('focus');
    expect(hasFocus()).toBe(true);
    m.unmount();
  });
});
