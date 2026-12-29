import { act } from 'react';

// Tests only: stands in for what Android tells of the app's own window, which loses the focus to the window of a
// Modal and gets it back:
// vi.mock('react-native', async (original) => ({
//   ...(await original<object>()),
//   ...(await import('@/testing/android-window')).ANDROID_WINDOW,
// }));

const handlers: Record<string, () => void> = {};

export const ANDROID_WINDOW = {
  Platform: { OS: 'android' },
  AppState: {
    addEventListener: (event: string, handler: () => void) => {
      handlers[event] = handler;
      return { remove: () => undefined };
    },
  },
};

export const tellWindow = (event: 'focus' | 'blur'): void => {
  act(() => handlers[event]?.());
};
