import { z } from 'zod';

import { placeSchemaOf, uuidSchema } from './row-fields';
import { filledTextSchema } from './table-shape/scalar-domain';

// The programs of the user and the workouts of each, gone through in a circle (requirements 6). Which program
// is active and which workout is next are marks on their own rows, so no two rows name each other
// (decisions/data-model.md, "Which is active and which is next are marks").

/** Of the name of a program and of a workout in it (requirements 6.1). */
export const PROGRAM_NAME_MAX_LENGTH = 40;

const WRONG_PROGRAM_MESSAGE = { Name: 'wrong_program_name', Place: 'wrong_program_place' } as const;

/** What a program and a workout of it have alike: a name, and a place in the list each stands in. */
const nameAndPlaceShape = {
  name: filledTextSchema({ maxLength: PROGRAM_NAME_MAX_LENGTH }, WRONG_PROGRAM_MESSAGE.Name),
  position: placeSchemaOf(WRONG_PROGRAM_MESSAGE.Place),
};

/** A program: its name is as the user typed it, or as the app gave it in the language of that moment. */
export const programSchema = z.object({
  id: uuidSchema,
  ...nameAndPlaceShape,
  /** «Сегодня» offers its next workout. While there is a program, exactly one is active. */
  isActive: z.boolean(),
});
export type Program = z.infer<typeof programSchema>;

/** A workout of a program; its place is in the circle of that program. */
export const programWorkoutSchema = z.object({
  id: uuidSchema,
  programId: uuidSchema,
  ...nameAndPlaceShape,
  /** «Следующая». Of the workouts of a program exactly one is. */
  isNext: z.boolean(),
});
export type ProgramWorkout = z.infer<typeof programWorkoutSchema>;
