import { exerciseKeyOf } from '@tally/shared/model';
import { partnersOf } from '@tally/shared/workout';
import { useMemo } from 'react';

import type { ListedPartner } from '@/features/exercise-list';
import type { AppState } from '@/lib/store/app-state';
import { useAppStore } from '@/lib/store/use-app-store';

import { readCards, selectCard } from '../lib/read-workout';

/** The exercises of the workout that one may be put in a superset with: all but its own superset. */
export const readPartners = (state: AppState, cardId: string): readonly ListedPartner[] => {
  const card = selectCard(state, cardId);
  if (card === undefined) return [];
  return partnersOf(readCards(state, card.workoutId), cardId).map(({ row, ...where }) => ({
    ...where,
    id: row.id,
    type: row.type,
    exerciseKey: exerciseKeyOf(row),
  }));
};

/** The same, followed while the sheet is open. */
export const usePartners = (cardId: string): readonly ListedPartner[] => {
  const text = useAppStore((state) => JSON.stringify(readPartners(state, cardId)));
  return useMemo(() => JSON.parse(text) as readonly ListedPartner[], [text]);
};
