import { z } from 'zod';

import { REST_STEP_SEC } from '../../model/constants';
import { currentTimerSchema } from '../../model/current-timer';
import { endedRestSchema } from '../../model/ended-rest';

/** A rest is named by the set it follows, so that a late tap is never on the rest after it. */
const whichRest = currentTimerSchema.pick({ setId: true }).shape;

/** MoveRestEnd: «−15 с» or «+15 с» of the rest that runs, and the time of the tap. */
export const moveRestEndPayloadSchema = z.strictObject({
  ...whichRest,
  bySec: z.literal([-REST_STEP_SEC, REST_STEP_SEC]),
  movedAt: endedRestSchema.shape.endedAt,
});

/**
 * EndRest: «Начать подход» or «Перейти к этому упражнению» and the time of the tap, or the time at which the end of
 * a chained rest was seen. `goesOn`: a rest in a chain leads to the next set; false: it stops here.
 */
export const endRestPayloadSchema = z.strictObject({
  ...whichRest,
  endedAt: endedRestSchema.shape.endedAt,
  goesOn: currentTimerSchema.shape.goesOn,
});

/** StopTimerChain: which timer goes on by itself no more, by the set it is of. */
export const stopTimerChainPayloadSchema = z.strictObject(whichRest);
