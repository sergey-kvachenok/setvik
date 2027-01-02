import { useCallback, useContext } from 'react';

import { takeFocusedField } from './focused-field';
import { OneAtATimeContext } from './use-one-at-a-time';

/**
 * A tap after which something else stands under the finger. What is being typed is taken first, and a refused text stays
 * there to be corrected in place of the gesture; a second fast tap does nothing.
 */
export const useSettledTap = (): ((gesture: () => void) => void) => {
  const oneAtATime = useContext(OneAtATimeContext);
  return useCallback(
    (gesture) => {
      oneAtATime(() => {
        if (takeFocusedField()) gesture();
      });
    },
    [oneAtATime],
  );
};
