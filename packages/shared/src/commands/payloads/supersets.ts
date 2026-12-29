import { z } from 'zod';

import { workoutExerciseSchema } from '../../model/workout';

const cardId = workoutExerciseSchema.shape.id;
type Id = typeof cardId;
type Place = ReturnType<typeof workoutExerciseSchema.shape.position.unwrap>;

/** The exercises of a superset in their order, as an «Отменить» finds it again; none: there was no superset. */
export const supersetSchema = z.array(cardId);

const WITH_ITSELF_MESSAGE = 'superset_with_itself';

/** Which exercise, and the one it is to be done in turns with, in a workout or in one of a program. */
export const joinPayloadOf = (id: Id) =>
  z
    .strictObject({ id, withId: id })
    .refine((payload) => payload.id !== payload.withId, { error: WITH_ITSELF_MESSAGE });

/** The exercise that came to another place, where it stood and the superset it was in. */
export const undoJoinPayloadOf = (id: Id, position: Place) =>
  z.strictObject({ id, position, superset: z.array(id) });

export const joinSupersetPayloadSchema = joinPayloadOf(cardId);
export const undoJoinSupersetPayloadSchema = undoJoinPayloadOf(
  cardId,
  workoutExerciseSchema.shape.position.unwrap(),
);

/** LeaveSuperset: which card. */
export const leaveSupersetPayloadSchema = z.strictObject({ id: cardId });
