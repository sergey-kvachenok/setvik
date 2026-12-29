import { z } from 'zod';

import type { RowRule } from './table-shape/row-rules';

// All that is stored of a superset, in a workout and in a program alike (requirements 5.6;
// decisions/data-model.md, "A superset is one mark on a card").

export const supersetMarkShape = {
  /**
   * It is done in turns with the exercise of the place before it: the two are of one superset. All else about
   * supersets is counted from this (workout/superset.ts).
   */
  isWithPrevious: z.boolean(),
};

/** There is one before it: it is neither the first nor without a place. */
export const SUPERSET_MARK_RULE = {
  when: 'isWithPrevious',
  field: 'position',
  above: 0,
} as const satisfies RowRule;
