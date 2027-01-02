import { exerciseKeyOf, type WorkoutExercise } from '@setvik/shared/model';
import { type DatedSet, datedDoneSets, strongestDated } from '@setvik/shared/workout';

import { readStrongest } from '@/lib/store/history-reader';
import { selectRunningWorkout } from '@/lib/store/selectors';
import { useAppValue } from '@/lib/store/use-app-store';
import { useShownHistory } from '@/lib/store/use-shown-history';

import { readSets } from '../lib/read-workout';

/**
 * The strongest set of the exercise over all time with its day, the done ones of the running workout too (requirements 5.2):
 * another one as soon as a set is done, changed, deleted or put back. Null: there is none yet, or the history cannot be read,
 * for the best of today alone is not that. The history is read once until it changes, not by a gesture.
 */
export const useStrongest = (card: WorkoutExercise): DatedSet | null => {
  const key = exerciseKeyOf(card) ?? '';
  const past = useShownHistory(() => readStrongest(key, card));
  return useAppValue((state) => {
    const workout = selectRunningWorkout(state);
    if (workout === null || past === null) return null;
    // A card that was taken out is here while it has done sets, which stay in the history.
    const cards = Object.values(state.workoutExercises).map((one) => ({
      card: one,
      sets: readSets(state, one.id),
    }));
    const today = datedDoneSets(key, card, workout, cards);
    return strongestDated(card, [...today, ...past]);
  });
};
