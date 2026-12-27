import { useMemo } from 'react';

import { useAppStore } from '@/lib/store/use-app-store';

import { readBlocks } from '../lib/read-workout';

/** Exercises by their ids: those of a superset, or one that stands alone. */
export type BlockIds = readonly string[];

/** The exercises of a workout in their order, as they are done in turns; the same lists until that changes. */
export const useBlocks = (workoutId: string): readonly BlockIds[] => {
  const text = useAppStore((state) =>
    JSON.stringify(readBlocks(state, workoutId).map((block) => block.map(({ id }) => id))),
  );
  return useMemo(() => JSON.parse(text) as readonly BlockIds[], [text]);
};
