import type { ExerciseType } from '@tally/shared/model';
import { useMemo } from 'react';

import { useAppStore } from '@/lib/store/use-app-store';

import { readSuperset, readTurnCards, selectCard } from '../lib/read-workout';
import type { AppState } from '@/lib/store/app-state';

type Partner = {
  readonly id: string;
  /** Its place in the workout. */
  readonly place: number;
  readonly type: ExerciseType;
  /** Its place in the superset it is in, for its letter; null: it stands alone. */
  readonly index: number | null;
};

/** The exercises of the workout that one may be put in a superset with: all but its own superset. */
export const readPartners = (state: AppState, cardId: string): readonly Partner[] => {
  const card = selectCard(state, cardId);
  if (card === undefined) return [];
  const own = readSuperset(state, cardId).map(({ id }) => id);
  return readTurnCards(state, card.workoutId).flatMap(({ id }, place) => {
    const other = selectCard(state, id);
    if (other === undefined || id === cardId || own.includes(id)) return [];
    const at = readSuperset(state, id).findIndex((one) => one.id === id);
    return [{ id, place, type: other.type, index: at < 0 ? null : at }];
  });
};

/** The same, followed while the sheet is open. */
export const usePartners = (cardId: string): readonly Partner[] => {
  const text = useAppStore((state) => JSON.stringify(readPartners(state, cardId)));
  return useMemo(() => JSON.parse(text) as readonly Partner[], [text]);
};
