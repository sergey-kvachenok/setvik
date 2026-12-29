import { useRef, useState } from 'react';

import { useFocusedField } from './focused-field';

/**
 * A field that lasts until it is left: `onTyped` gets its text then, trimmed and once, and says false when it
 * refuses it. `take` is for what else ends the typing.
 */
export const useTypedOnce = (initial: string, onTyped: (text: string) => boolean) => {
  const [text, setText] = useState(initial);
  const isTaken = useRef(false);
  const take = (): boolean => {
    if (isTaken.current) return true;
    isTaken.current = true;
    return onTyped(text.trim());
  };
  const { input, onFocus, onBlur } = useFocusedField(take);
  return { text, setText, take, input, onFocus, onBlur };
};
