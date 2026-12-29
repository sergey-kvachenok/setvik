import type { BlockIds } from '@/features/exercise-list';
import { useAppValue } from '@/lib/store/use-app-store';

import { readBlocks } from '../lib/read-workout';

/** The exercises of a workout in their order, as they are done in turns; the same lists until that changes. */
export const useBlocks = (workoutId: string): readonly BlockIds[] =>
  useAppValue((state) => readBlocks(state, workoutId).map((block) => block.map(({ id }) => id)));
