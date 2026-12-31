import { COMMAND_KIND } from '@setvik/shared/commands';
import type { WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import { offeredWeight } from '@setvik/shared/program';
import type { PastTime } from '@setvik/shared/workout';
import { useContext } from 'react';

import { OneAtATimeContext, takeFocusedField } from '@/components/ui';
import { useAppValue } from '@/lib/store/use-app-store';

import { readPlan } from '../lib/read-plan';
import { useCardGesture } from './use-card-gesture';
import { useNumbersLock } from './use-numbers-lock';

type Shown = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** Its last time, which the open card has read. */
  readonly last: PastTime | null;
};

/**
 * The hint of more weight on an open card (requirements 5.2): the weight its first set would get, null while there is
 * none or its numbers are locked, and what its two buttons do. The number that is being typed is taken first, so the
 * step goes to it too; a refused text is there to correct, and nothing is answered.
 */
export const useWeightHint = ({ card, sets, last }: Shown) => {
  const plan = useAppValue((state) => readPlan(state, card));
  const lock = useNumbersLock(card.id);
  const gesture = useCardGesture(card.id);
  const oneAtATime = useContext(OneAtATimeContext);
  const answer = (
    kind: typeof COMMAND_KIND.RaiseWorkoutWeights | typeof COMMAND_KIND.HideWeightHint,
  ) => {
    oneAtATime(() => {
      if (takeFocusedField()) gesture({ kind, payload: { id: card.id } });
    });
  };
  return {
    weight: lock === null ? offeredWeight({ card, sets }, plan, last) : null,
    take: () => {
      answer(COMMAND_KIND.RaiseWorkoutWeights);
    },
    hide: () => {
      answer(COMMAND_KIND.HideWeightHint);
    },
  };
};
