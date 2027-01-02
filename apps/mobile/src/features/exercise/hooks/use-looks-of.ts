import { areSidesApart } from '@setvik/shared/exercise';
import { SIDES, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { cardOfSet, unitsOfCard } from '@setvik/shared/workout';

import type { SetFieldLook } from '../lib/set-fields';
import { useSetLooks } from './use-set-field-looks';

/**
 * The numbers of each set of a card in the kind it is recorded in (requirements «5.2б»): a card may have done sets of the
 * other one. The list of a kind is the same one until what the card shows or its units change.
 */
export const useLooksOf = (
  card: WorkoutExercise,
): ((set: WorkoutSet) => readonly SetFieldLook[]) => {
  const units = unitsOfCard(card);
  const together = useSetLooks({ ...card, sides: SIDES.Together }, units);
  const apart = useSetLooks({ ...card, sides: SIDES.Apart }, units);
  return (set) => (areSidesApart(cardOfSet(card, set)) ? apart : together);
};
