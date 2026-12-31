import type { Recording } from '../exercise/exercise-type';
import { newSet } from '../exercise/set-editor';
import type { Locale } from '../model/constants';
import type { ReadyProgram } from '../model/ready-program';
import { setsLeft } from './differences-left';

/**
 * A ready program as one of the user's own (requirements 6.5), with new ids and its names in `locale`. The sets of an
 * exercise are the program's own there, without a weight. `exerciseOf`: what the user's library has under a slug; of the
 * sets only what that records comes along.
 */
export const takenProgramOf = (
  { names, workouts }: ReadyProgram,
  locale: Locale,
  exerciseOf: (slug: string) => Recording,
  newId: () => string,
) => ({
  id: newId(),
  name: names[locale],
  workouts: workouts.map((workout) => ({
    id: newId(),
    name: workout.names[locale],
    exercises: workout.exercises.map(({ slug, sets: count, ...numbers }) => {
      const sets = Array.from({ length: count }, () => ({ ...newSet(newId()), ...numbers }));
      return { id: newId(), exerciseSlug: slug, sets: [...setsLeft(exerciseOf(slug), sets)] };
    }),
  })),
});
