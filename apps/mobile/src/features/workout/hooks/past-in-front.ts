import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

// The screen of a past workout must not stand under that workout once it runs again, and must not leave by itself then: its
// way back closes every screen over «История», the running workout too. So who opens the workout closes it first (goToRestored).

type PastInFront = { readonly id: string; readonly close: () => void };
let inFront: PastInFront | null = null;

/** For the screen of a past workout: what closes it, while it is in front. */
export const usePastInFront = (id: string, close: () => void): void => {
  useFocusEffect(
    useCallback(() => {
      const shown = { id, close };
      inFront = shown;
      return () => {
        if (inFront === shown) inFront = null;
      };
    }, [id, close]),
  );
};

/** Closes the screen of that past workout, when it is the one in front. */
export const closePast = (id: string): void => {
  if (inFront?.id === id) inFront.close();
};
