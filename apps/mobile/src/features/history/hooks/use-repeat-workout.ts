import { COMMAND_KIND, type PayloadOf } from '@setvik/shared/commands';
import { exerciseKeyOf } from '@setvik/shared/model';
import { START_FROM, startSets } from '@setvik/shared/workout';

import { readLibraryExercise } from '@/features/library';
import { readPastTimesOf } from '@/lib/store/history-reader';
import { readPastCards } from '@/lib/store/past-workouts';
import { readLibrarySets } from '@/lib/store/selectors';
import { readAppState } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

type Cards = PayloadOf<typeof COMMAND_KIND.RepeatWorkout>['cards'];

/**
 * A card for each exercise of the past workout, with the numbers and the warm-up of its last time, whichever workout that was
 * (requirements 3.2 «Повторить тренировку»). They are chosen here, by the gesture; when the history or the library cannot be read, it
 * throws and nothing begins, which is said.
 */
const cardsOf = (pastWorkoutId: string, newId: () => string): Cards =>
  readAppState((state) => {
    const asked = readPastCards(pastWorkoutId).map((card) => {
      const key = exerciseKeyOf(card) ?? '';
      return { card, key, exercise: readLibraryExercise(state, key) };
    });
    const times = readPastTimesOf(asked);
    return asked.flatMap(({ card, key }, at) => {
      const past = times[at];
      if (past === undefined) return [];
      const sources = { past, library: readLibrarySets(state, key) };
      const start = startSets(sources, newId, START_FROM.Repeated);
      return { id: newId(), pastCardId: card.id, ...start };
    });
  });

/** Begins a workout as one of the history was; false when it could not be begun, which is said. */
export const useRepeatWorkout = (pastWorkoutId: string): (() => boolean) => {
  const gesture = useGesture();
  return () =>
    gesture({
      kind: COMMAND_KIND.RepeatWorkout,
      payload: (at) => ({
        id: at.newId(),
        startedAt: at.now,
        localDay: at.today(),
        pastWorkoutId,
        cards: cardsOf(pastWorkoutId, at.newId),
      }),
    });
};
