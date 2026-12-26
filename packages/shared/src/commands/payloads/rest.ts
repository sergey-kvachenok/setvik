import { z } from 'zod';

import { REST_STEP_SEC } from '../../model/constants';
import { currentRestSchema } from '../../model/current-rest';

/** A rest is named by the set it follows, so that a late tap is never on the rest after it. */
const whichRest = currentRestSchema.pick({ setId: true }).shape;

/** MoveRestEnd: «−15 с» or «+15 с» of the rest that runs. */
export const moveRestEndPayloadSchema = z.strictObject({
  ...whichRest,
  bySec: z.literal([-REST_STEP_SEC, REST_STEP_SEC]),
});

/** EndRest: «Начать подход», and the time of the tap. */
export const endRestPayloadSchema = z.strictObject({
  ...whichRest,
  endedAt: currentRestSchema.shape.endedAt.unwrap(),
});

/** What an «Отменить» brings back of the rest that went with a set; null: none followed it. */
export const storedRestSchema = z.strictObject(currentRestSchema.shape).nullable();
