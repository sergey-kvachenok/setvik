import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { type ComponentRef, memo, type RefObject } from 'react';
import { View } from 'react-native';

import { useRenderProbe } from '@/lib/perf/render-probe';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useCard, useCardName } from '../hooks/use-card';
import { useTimerEdge } from '../hooks/use-timer-edge';
import { selectRunningSetId, selectTimedId } from '../lib/read-workout';
import { ClosedCard } from './closed-card';
import { OpenCard } from './open-card';

type Props = {
  readonly id: string;
  /** Its place in the workout, for its testID. */
  readonly place: number;
  readonly isOpen: boolean;
  readonly onOpen: (id: string) => void;
  /** «⋯» of the open one. */
  readonly onMenu: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/** An exercise of the workout. A number that changed or a set that was done renders only its card. */
export const WorkoutCard = memo(function WorkoutCard({
  id,
  place,
  isOpen,
  onOpen,
  onMenu,
  frame,
}: Props) {
  useRenderProbe('WorkoutCard');
  const { colors, layout, radii } = useTheme().theme;
  const edge = useTimerEdge();
  const rows = useCard(id);
  const name = useCardName(id);
  // Of a closed card only whether the timer is its own: the others do not render when one begins.
  const timedId = useAppStore((state) => {
    const timed = selectTimedId(state);
    return isOpen || timed === id ? timed : null;
  });
  const isSetTimed = useAppStore((state) => timedId === id && selectRunningSetId(state) !== null);
  if (rows === undefined) return null;
  const { card, sets } = rows;
  const testID = WORKOUT_TEST_ID.card(place);
  const isTimed = timedId === id;
  if (!isOpen) {
    return (
      <ClosedCard
        testID={testID}
        name={name}
        type={card.type}
        sets={sets}
        timerKey={
          isTimed ? (isSetTimed ? MESSAGE_KEY.WorkoutSetRuns : MESSAGE_KEY.WorkoutRestRuns) : null
        }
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
        ...(isTimed && edge),
      }}
    >
      <OpenCard
        name={name}
        card={card}
        sets={sets}
        timedId={timedId}
        onOpenCard={onOpen}
        onMenu={onMenu}
        frame={frame}
      />
    </View>
  );
});
