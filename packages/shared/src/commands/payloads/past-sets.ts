import { z } from 'zod';

import { keepsRowRules } from '../../model/table-shape/row-rules';
import { WORKOUT_SET_RULES, workoutSetSchema } from '../../model/workout';
import { supersetSchema } from './supersets';
import { storedCardSchema } from './workout';

// The commands on a set of a finished workout name what those of the running one do (EditWorkoutSet, AddWorkoutSet,
// DeleteWorkoutSet), and their payloads are the same.

/** RestorePastSet: a done set as it was stored. */
export const restorePastSetPayloadSchema = z
  .strictObject({ ...workoutSetSchema.shape, isDone: z.literal(true) })
  .superRefine(keepsRowRules(WORKOUT_SET_RULES));

/** RestorePastExercise: an exercise that went with its last done set, as it was stored, and the superset it was in. */
export const restorePastExercisePayloadSchema = z.strictObject({
  card: storedCardSchema,
  superset: supersetSchema,
});
