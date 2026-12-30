import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { type ComponentRef, memo, type RefObject } from 'react';
import type { View } from 'react-native';

import { CardFrame } from '@/features/exercise-list';
import { useRenderProbe } from '@/lib/perf/render-probe';

import { useCard, useCardName } from '../hooks/use-card';
import { useCardTimer } from '../hooks/use-card-timer';
import { ClosedCard } from './closed-card';
import { OpenCard } from './open-card';

type Props = {
  readonly id: string;
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
  readonly isOpen: boolean;
  /** A finger drags it to another place. */
  readonly isLifted: boolean;
  readonly onOpen: (id: string) => void;
  /** «⋯» of the open one. */
  readonly onMenu: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/** An exercise that stands alone in the workout. A number that changed or a set that was done renders only its card. */
export const WorkoutCard = memo(function WorkoutCard({
  id,
  place,
  isOpen,
  isLifted,
  onOpen,
  onMenu,
  frame,
}: Props) {
  useRenderProbe('WorkoutCard');
  const rows = useCard(id);
  const name = useCardName(id);
  const { timedId, timerKey } = useCardTimer(id, isOpen);
  if (rows === undefined) return null;
  const { card, sets } = rows;
  if (!isOpen) {
    return (
      <ClosedCard
        place={place}
        name={name}
        type={card.type}
        sets={sets}
        isLifted={isLifted}
        timerKey={timerKey}
        onPress={() => {
          onOpen(id);
        }}
      />
    );
  }
  return (
    <CardFrame
      testID={EXERCISE_LIST_TEST_ID.card(place)}
      edge={timerKey === null ? null : 'timer'}
      isLifted={isLifted}
    >
      <OpenCard
        place={place}
        name={name}
        card={card}
        sets={sets}
        timedId={timedId}
        onOpenCard={onOpen}
        onMenu={onMenu}
        frame={frame}
      />
    </CardFrame>
  );
});
