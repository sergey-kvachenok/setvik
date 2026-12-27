import { z } from 'zod';

import { workoutExerciseSchema } from '../../model/workout';

const cardId = workoutExerciseSchema.shape.id;

/** The exercises of a superset in their order, as an «Отменить» finds it again; none: there was no superset. */
export const supersetSchema = z.array(cardId);

const WITH_ITSELF_MESSAGE = 'superset_with_itself';

/** JoinSuperset: which card, and the one it is to be done in turns with. */
export const joinSupersetPayloadSchema = z
  .strictObject({ id: cardId, withId: cardId })
  .refine(({ id, withId }) => id !== withId, { error: WITH_ITSELF_MESSAGE });

/** LeaveSuperset: which card. */
export const leaveSupersetPayloadSchema = z.strictObject({ id: cardId });

/** UndoJoinSuperset: the card that came to another place, where it stood and the superset it was in. */
export const undoJoinSupersetPayloadSchema = z.strictObject({
  id: cardId,
  position: workoutExerciseSchema.shape.position.unwrap(),
  superset: supersetSchema,
});
