import { z } from 'zod';

import { onlyRowKeySchema, timestampSchema, uuidSchema } from './row-fields';
import type { RowRule } from './table-shape/row-rules';

/**
 * The timer that runs: of a rest, or of a set with a time (requirements 5.3, 5.4). The table has one row, so
 * the database refuses a second one of either kind. It is not of the user's history: the phone alone keeps
 * it. What is left, how far it is, whose it is and what is planned are counted from the rows.
 */
export const currentTimerSchema = z.object({
  id: onlyRowKeySchema,
  /** The done set a rest follows, or the set that runs; the timer goes with it. */
  setId: uuidSchema,
  /** Of a rest: when it is over by the plan and by every «−15 с» and «+15 с» since. It may run on past it. */
  restEndsAt: timestampSchema.nullable(),
  /** Of a set: when its time begins, which is when the preparation is over. */
  setStartsAt: timestampSchema.nullable(),
  /**
   * Whether the timer goes on by itself (requirements 5.4 «По таймеру»): a rest leads to the next set of its
   * exercise, and a set that its timer ends to a rest that does. The rows cannot say it otherwise: a rest after
   * «Стоп» is stored as one after 0. The mode of the exercise has its say too, when the time comes
   * (workout/timer-chain.ts).
   */
  goesOn: z.boolean(),
});
export type CurrentTimer = z.infer<typeof currentTimerSchema>;

export const CURRENT_TIMER_RULES = [
  { exactlyOne: ['restEndsAt', 'setStartsAt'] },
] as const satisfies readonly RowRule<keyof CurrentTimer>[];

export type RestTimer = CurrentTimer & { readonly restEndsAt: string };
export type SetTimer = CurrentTimer & { readonly setStartsAt: string };

export const isRestTimer = (timer: CurrentTimer | null): timer is RestTimer =>
  timer !== null && timer.restEndsAt !== null;

export const isSetTimer = (timer: CurrentTimer | null): timer is SetTimer =>
  timer !== null && timer.setStartsAt !== null;
