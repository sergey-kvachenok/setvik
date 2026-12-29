import { type ComponentRef, type RefObject, useEffect } from 'react';
import type { TextInput } from 'react-native';

import { useFocusWhen } from './use-focus-when';
import { tellsOfWindows, useIsAppInFront } from './window-turn';

/**
 * For a field that has the focus as soon as it is there: what this returns is its own `autoFocus`. Android asks
 * for the keyboard then when the field comes into the window. A `focus()` at the mount may run before that: the
 * field would have the focus, and the keyboard would not come. When a sheet that opened the field is a window over
 * the app still, the field waits for its turn instead.
 */
export const useFocusAtOnce = (
  input: RefObject<ComponentRef<typeof TextInput> | null>,
): boolean => {
  const startsFocused = useFocusWhen(input, useIsAppInFront());
  // A sheet of the web preview gives the focus back to what had it, later than `autoFocus`.
  useEffect(() => {
    if (!tellsOfWindows()) input.current?.focus();
  }, [input]);
  return startsFocused;
};
