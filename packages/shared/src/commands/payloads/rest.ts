import { z } from 'zod';

import { REST_STEP_SEC } from '../../model/constants';
import { currentTimerSchema } from '../../model/current-timer';
import { endedRestSchema } from '../../model/ended-rest';

/** A rest is named by the set it follows, so that a late tap is never on the rest after it. */
const whichRest = currentTimerSchema.pick({ setId: true }).shape;

/** MoveRestEnd: «−15 с» or «+15 с» of the rest that runs. */
export const moveRestEndPayloadSchema = z.strictObject({
  ...whichRest,
  bySec: z.literal([-REST_STEP_SEC, REST_STEP_SEC]),
});

/** EndRest: «Начать подход», and the time of the tap. */
export const endRestPayloadSchema = z.strictObject({
  ...whichRest,
  endedAt: endedRestSchema.shape.endedAt,
});
