import { z } from 'zod';

import { onlyRowKeySchema, timestampSchema, uuidSchema } from './row-fields';

/**
 * The rest that runs, or that «Начать подход» ended and the next set done records (requirements 5.3). There
 * is one at most. It is not of the user's history: the phone alone keeps it. When it began is the «Готово»
 * of the set it follows, and what is left, how far it is and whose it is are counted from the rows.
 */
export const currentRestSchema = z.object({
  id: onlyRowKeySchema,
  /** The done set it follows; it goes with that one. */
  setId: uuidSchema,
  /** When it is over by the plan and by every «−15 с» and «+15 с» since. */
  endsAt: timestampSchema,
  /** When «Начать подход» ended it; null: it runs, also past its plan. */
  endedAt: timestampSchema.nullable(),
});
export type CurrentRest = z.infer<typeof currentRestSchema>;
