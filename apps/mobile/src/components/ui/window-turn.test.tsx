import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { tellWindow } from '@/testing/android-window';
import { mount, type Mounted } from '@/testing/render-harness';

// The order of the events only: whether Android then shows the keyboard, a device says.

vi.mock('react-native', async (original) => ({
  ...(await original<object>()),
  ...(await import('@/testing/android-window')).ANDROID_WINDOW,
}));

const { useWindowTurn } = await import('./window-turn');

const onShown = vi.fn();
const Probe = ({ hasField }: { readonly hasField: boolean }) => {
  const { isVisible, onShow } = useWindowTurn(hasField, onShown);
  return `${isVisible ? 'shown' : 'waits'}${onShow === onShown ? ', asks Modal' : ''}`;
};

let m: Mounted;
const said = () => m.container.textContent;
beforeEach(() => {
  tellWindow('focus');
  onShown.mockReset();
});
afterEach(() => {
  m.unmount();
});

describe('a window with a field', () => {
  it('is shown at once, and is ready when the window of the app has lost the focus', () => {
    m = mount(<Probe hasField />);
    expect(said()).toBe('shown');
    expect(onShown).not.toHaveBeenCalled();
    tellWindow('blur');
    expect(onShown).toHaveBeenCalledOnce();
  });

  it('after another window waits until the app has the focus again', () => {
    tellWindow('blur');
    m = mount(<Probe hasField />);
    expect(said()).toBe('waits');
    tellWindow('focus');
    expect(said()).toBe('shown');
    expect(onShown).not.toHaveBeenCalled();
    tellWindow('blur');
    expect(said()).toBe('shown');
    expect(onShown).toHaveBeenCalledOnce();
  });
});

it('a window without a field waits for nothing', () => {
  tellWindow('blur');
  m = mount(<Probe hasField={false} />);
  expect(said()).toBe('shown, asks Modal');
});
