import { type ComponentRef, useCallback, useRef } from 'react';
import type { View } from 'react-native';

import { useReveal } from '@/components/ui';
import { type BlockIds, ExerciseFeed } from '@/features/exercise-list';
import { useAppStore } from '@/lib/store/use-app-store';

import { useBlocks } from '../hooks/use-blocks';
import { useOpenCard } from '../hooks/use-open-card';
import { useOpenPage } from '../hooks/use-open-page';
import { useOrderCards } from '../hooks/use-order-cards';
import { useSupersetGestures } from '../hooks/use-superset-gestures';
import { useOpenedId } from '../hooks/workout-ui-store';
import { selectOpenCardId } from '../lib/read-workout';
import { WorkoutBlock } from './workout-block';

type Props = {
  readonly workoutId: string;
  readonly onAdd: () => void;
  /** «⋯» of the open exercise. */
  readonly onMenu: (cardId: string) => void;
};

/** The exercises of the running workout and its supersets, one exercise open. */
export const WorkoutFeed = ({ workoutId, onAdd, onMenu }: Props) => {
  const openedId = useOpenedId();
  const blocks = useBlocks(workoutId);
  const openId = useAppStore((state) => selectOpenCardId(state, workoutId, openedId));
  const { setId, isSpread } = useOpenPage(workoutId, openId);
  const frame = useRef<ComponentRef<typeof View>>(null);
  // Spreading the sets out moves the open one too.
  useReveal(setId === null ? null : `${setId} ${String(isSpread)}`, frame);
  const open = useOpenCard(workoutId);
  const order = useOrderCards(workoutId);
  const { join } = useSupersetGestures(workoutId);
  const renderBlock = useCallback(
    (ids: BlockIds, place: number, isLifted: boolean) => (
      <WorkoutBlock
        ids={ids}
        workoutId={workoutId}
        place={place}
        openId={openId}
        isLifted={isLifted}
        onOpen={open}
        onMenu={onMenu}
        frame={frame}
      />
    ),
    [workoutId, openId, open, onMenu],
  );
  return (
    <ExerciseFeed
      blocks={blocks}
      cardId={openId}
      renderBlock={renderBlock}
      onOrder={order}
      onJoin={join}
      onAdd={onAdd}
    />
  );
};
