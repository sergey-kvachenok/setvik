import { z } from 'zod';

import { onlyRowKeySchema, timestampSchema, uuidSchema } from './row-fields';

/**
 * The rest that «Начать подход» or «Старт» ended, until the next set done records it (requirements 5.3).
 * There is one at most, and the phone alone keeps it. It has a row of its own because a set may run meanwhile.
 */
export const endedRestSchema = z.object({
  id: onlyRowKeySchema,
  /** The done set it followed; it goes with that one. */
  setId: uuidSchema,
  endedAt: timestampSchema,
});
export type EndedRest = z.infer<typeof endedRestSchema>;
