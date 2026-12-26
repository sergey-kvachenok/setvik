import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { type ComponentRef, memo, type RefObject } from 'react';
import { View } from 'react-native';

import { useRenderProbe } from '@/lib/perf/render-probe';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useCard, useCardName } from '../hooks/use-card';
import { useRestEdge } from '../hooks/use-rest-edge';
import { selectRestingId } from '../lib/read-workout';
import { ClosedCard } from './closed-card';
import { OpenCard } from './open-card';

type Props = {
  readonly id: string;
  /** Its place in the workout, for its testID. */
  readonly place: number;
  readonly isOpen: boolean;
  readonly onOpen: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/** An exercise of the workout. A number that changed or a set that was done renders only its card. */
export const WorkoutCard = memo(function WorkoutCard({ id, place, isOpen, onOpen, frame }: Props) {
  useRenderProbe('WorkoutCard');
  const { colors, layout, radii } = useTheme().theme;
  const edge = useRestEdge();
  const rows = useCard(id);
  const name = useCardName(id);
  // Of a closed card only whether it is the one that rests: the others do not render when a rest begins.
  const restingId = useAppStore((state) => {
    const resting = selectRestingId(state);
    return isOpen || resting === id ? resting : null;
  });
  if (rows === undefined) return null;
  const { card, sets } = rows;
  const testID = WORKOUT_TEST_ID.card(place);
  const isResting = restingId === id;
  if (!isOpen) {
    return (
      <ClosedCard
        testID={testID}
        name={name}
        type={card.type}
        sets={sets}
        isResting={isResting}
        onPress={() => {
          onOpen(id);
        }}
      />
    );
  }
  return (
    <View
      testID={testID}
      style={{
        marginVertical: layout.workout.open.outside,
        borderWidth: layout.border,
        borderColor: colors.line,
        borderRadius: radii.tile,
        backgroundColor: colors.background,
        ...(isResting && edge),
      }}
    >
      <OpenCard
        name={name}
        card={card}
        sets={sets}
        restingId={restingId}
        onOpenCard={onOpen}
        frame={frame}
      />
    </View>
  );
});
