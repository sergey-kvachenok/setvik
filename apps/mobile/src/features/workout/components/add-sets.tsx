import { hasRoomForSet } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { WARM_UP_OFFER, warmUpOffer, workingSetsOf } from '@setvik/shared/workout';

import { AddSetButton } from '@/features/exercise';
import { useMessages } from '@/lib/i18n/use-messages';

/** Why «+ Разминка» is inactive; null: it is not. */
const REASON = {
  [WARM_UP_OFFER.Ready]: null,
  [WARM_UP_OFFER.NoWeight]: MESSAGE_KEY.WarmUpNoWeight,
  [WARM_UP_OFFER.TooLight]: MESSAGE_KEY.WarmUpTooLight,
} as const;

type Props = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** The place of the open one among them; -1: none is. */
  readonly open: number;
  readonly onAdd: () => void;
  readonly onWarmUp: () => void;
  readonly testIdOf: (part: string) => string;
};

/**
 * What adds sets to an exercise, «+ Подход» and while it may have one «+ Разминка» (requirements 5.2, «5.2а»): under its
 * sets that are spread out, and right under the only one.
 */
export const AddSets = ({ card, sets, open, onAdd, onWarmUp, testIdOf }: Props) => {
  const t = useMessages();
  const { kind } = warmUpOffer(card, sets);
  const reason = kind === WARM_UP_OFFER.None ? null : REASON[kind];
  return (
    <AddSetButton
      testID={testIdOf(WORKOUT_TEST_ID.Rows)}
      hasRoom={hasRoomForSet(workingSetsOf(sets))}
      isUnderOpen={open === sets.length - 1}
      beside={
        kind === WARM_UP_OFFER.None
          ? null
          : {
              testID: testIdOf(WORKOUT_TEST_ID.AddWarmUp),
              label: t(MESSAGE_KEY.WarmUpAdd),
              accessibilityLabel: t(MESSAGE_KEY.WarmUpAddLabel),
              reason: reason === null ? null : t(reason),
              onPress: onWarmUp,
            }
      }
      onPress={onAdd}
    />
  );
};
