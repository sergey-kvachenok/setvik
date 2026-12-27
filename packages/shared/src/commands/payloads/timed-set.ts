import { z } from 'zod';

import { currentTimerSchema } from '../../model/current-timer';
import { workoutExerciseSchema, workoutSetSchema } from '../../model/workout';

const whichSet = workoutSetSchema.pick({ id: true }).shape;
const timeOfTapSchema = currentTimerSchema.shape.setStartsAt.unwrap();

/** StartTimedSet: «Старт», and the time of the tap. */
export const startTimedSetPayloadSchema = z.strictObject({
  ...whichSet,
  startedAt: timeOfTapSchema,
});

/** EndTimedSet: which set, and the time of «Стоп», or the time at which 0 was seen. */
export const endTimedSetPayloadSchema = z.strictObject({ ...whichSet, endedAt: timeOfTapSchema });

/** DropTimedSet: which set does not run any more, with nothing recorded of it. */
export const dropTimedSetPayloadSchema = z.strictObject(whichSet);

/** ChangeWorkoutTimerMode: which card, what its timer does from now on, and the time of the tap. */
export const changeWorkoutTimerModePayloadSchema = z.strictObject({
  ...workoutExerciseSchema.pick({ id: true, timerMode: true }).shape,
  changedAt: timeOfTapSchema,
});
