import { exerciseKeyOf, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';

import { useExerciseName } from '@/features/exercise-list';
import { useExerciseField } from '@/features/library';
import { useAppRows, useAppStore } from '@/lib/store/use-app-store';

import { readSets, selectCard } from '../lib/read-workout';

type CardRows = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
};

/** A card and its sets in their order; undefined once it is gone. */
export const useCard = (id: string): CardRows | undefined => {
  const card = useAppStore((state) => selectCard(state, id));
  const sets = useAppRows((state) => readSets(state, id));
  return card && { card, sets };
};

/** What the library lists the exercise of a card under; null: there is no such card. */
export const useCardKey = (id: string): string | null =>
  useAppStore((state) => {
    const card = selectCard(state, id);
    return card === undefined ? null : exerciseKeyOf(card);
  });

/** The name the exercise of a card has in the library now. */
export const useCardName = (id: string): string => useExerciseName(useCardKey(id));

/** The note it has there now; null: none. */
export const useCardNote = (id: string): string | null =>
  useExerciseField(useCardKey(id) ?? '', 'note') ?? null;
