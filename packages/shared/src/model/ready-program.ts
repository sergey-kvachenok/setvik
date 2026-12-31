import { z } from 'zod';

import { catalogSlugSchema } from './catalog';
import { DUPLICATE_MESSAGE, hasNoDuplicates, inEveryLocale } from './catalog-seed';
import { setNumbersShape } from './exercise';
import { EXERCISE_SETS_MAX } from './exercise-constants';
import { programSchema, programWorkoutSchema } from './program';
import { PROGRAM_LEVEL } from './program-level';
import { isBlank } from './storable-text';

// Shape of packages/shared/src/catalog/ready-programs.json, the human-edited source of the ready programs
// (requirements 6.5). An exercise holds its sets and their repetitions or seconds, never a weight. That it is one of the
// catalog and records what its sets have: catalog/ready-programs.test.ts.

const DAYS_A_WEEK = 7;
const WRONG_TIMES_MESSAGE = 'wrong_times_a_week';
const timesSchema = z.int32().min(1).max(DAYS_A_WEEK);

const plannedShape = { slug: catalogSlugSchema, sets: z.int32().min(1).max(EXERCISE_SETS_MAX) };
const readyExerciseSchema = z.union([
  z.strictObject({ ...plannedShape, reps: setNumbersShape.reps.unwrap() }),
  z.strictObject({ ...plannedShape, timeSec: setNumbersShape.timeSec.unwrap() }),
]);

const readyProgramSchema = z.strictObject({
  /** What a list knows it by; nothing the user has names it. */
  slug: catalogSlugSchema,
  level: z.enum(PROGRAM_LEVEL),
  timesAWeek: z
    .strictObject({ min: timesSchema, max: timesSchema })
    .refine(({ min, max }) => min <= max, { error: WRONG_TIMES_MESSAGE }),
  names: inEveryLocale(programSchema.shape.name),
  about: inEveryLocale(z.string().refine((text) => !isBlank(text))),
  workouts: z
    .array(
      z.strictObject({
        names: inEveryLocale(programWorkoutSchema.shape.name),
        exercises: z.array(readyExerciseSchema).min(1),
      }),
    )
    .min(1),
});
export type ReadyProgram = z.infer<typeof readyProgramSchema>;

/** The programs stand in the order they are shown in. */
export const readyProgramsSchema = z.strictObject({
  programs: z
    .array(readyProgramSchema)
    .min(1)
    .refine((programs) => hasNoDuplicates(programs.map(({ slug }) => slug)), {
      error: DUPLICATE_MESSAGE,
    }),
});
