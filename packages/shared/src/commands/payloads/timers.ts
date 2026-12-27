import { z } from 'zod';

import { CURRENT_TIMER_RULES, currentTimerSchema } from '../../model/current-timer';
import { endedRestSchema } from '../../model/ended-rest';
import { keepsRowRules } from '../../model/table-shape/row-rules';

// What an «Отменить» brings back of the timer and of the ended rest that went with a set.

/** The rows as they were stored; null: none was of the sets that went. */
export const storedTimersShape = {
  timer: z
    .strictObject(currentTimerSchema.shape)
    .superRefine(keepsRowRules(CURRENT_TIMER_RULES))
    .nullable(),
  endedRest: z.strictObject(endedRestSchema.shape).nullable(),
};
export type StoredTimers = Readonly<z.infer<z.ZodObject<typeof storedTimersShape>>>;

export const WRONG_TIMER_MESSAGE = 'timer_of_another_set';

/** Whether each of the rows is of one of the sets. */
export const isOfSets = (
  { timer, endedRest }: StoredTimers,
  sets: readonly { readonly id: string }[],
): boolean =>
  [timer, endedRest].every((row) => row === null || sets.some(({ id }) => id === row.setId));
