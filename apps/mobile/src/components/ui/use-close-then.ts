import { useCallback, useContext } from 'react';

import { OneAtATimeContext } from './use-one-at-a-time';

/**
 * What a line of a sheet does: the sheet goes away first, for what is said of a refused gesture would stand under it. It
 * goes from under the finger, so a second fast tap is not for the screen. `onClose` of the sheet; stable when it is.
 */
export const useCloseThen = (onClose: () => void): ((act: () => void) => void) => {
  const oneAtATime = useContext(OneAtATimeContext);
  return useCallback(
    (act) => {
      oneAtATime(() => {
        onClose();
        act();
      });
    },
    [oneAtATime, onClose],
  );
};
