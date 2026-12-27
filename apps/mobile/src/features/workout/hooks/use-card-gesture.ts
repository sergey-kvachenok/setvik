import { useCallback } from 'react';

import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { selectCard } from '../lib/read-workout';
import { keepOpenCard } from './keep-open-card';

/**
 * One command of a gesture in a card, which leaves the open one open (keepOpenCard). It is not always this card: a
 * button still held here gives its number once another card was opened.
 */
export const useCardGesture = (cardId: string): ReturnType<typeof useGesture> => {
  const gesture = useGesture();
  return useCallback(
    (input, options) => {
      const workoutId = readAppState((state) => selectCard(state, cardId)?.workoutId);
      if (workoutId !== undefined) keepOpenCard(workoutId);
      return gesture(input, options);
    },
    [cardId, gesture],
  );
};
