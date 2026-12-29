import type { Program, ProgramExercise, ProgramWorkout } from '../model/program';
import { TEST_ID } from './ids';

// Rows of the programs for tests and for the previews of the web.

/** The only program, which is active: «Мой сплит». */
export const makeProgram = (overrides: Partial<Program> = {}): Program => ({
  id: TEST_ID.Program,
  name: 'Мой сплит',
  position: 0,
  isActive: true,
  ...overrides,
});

/** Its first workout, which is the next one: «Ноги А». */
export const makeProgramWorkout = (overrides: Partial<ProgramWorkout> = {}): ProgramWorkout => ({
  id: TEST_ID.ProgramWorkout,
  programId: TEST_ID.Program,
  name: 'Ноги А',
  position: 0,
  isNext: true,
  ...overrides,
});

/** The workouts of a program, one for each name and in that order; the one at `next` is the next one. */
export const makeProgramWorkouts = (
  programId: string,
  ids: readonly string[],
  names: readonly string[],
  next = 0,
): readonly ProgramWorkout[] =>
  names.map((name, position) => {
    const id = ids[position];
    if (id === undefined) throw new Error(`no id for ${name}`);
    return makeProgramWorkout({ id, programId, name, position, isNext: position === next });
  });

/** The own exercise nobody set (makeExercise) as the first exercise of that workout. */
export const makeProgramExercise = (overrides: Partial<ProgramExercise> = {}): ProgramExercise => ({
  id: TEST_ID.ProgramExercise,
  programWorkoutId: TEST_ID.ProgramWorkout,
  position: 0,
  isWithPrevious: false,
  exerciseSlug: null,
  exerciseId: TEST_ID.Exercise,
  ...overrides,
});
