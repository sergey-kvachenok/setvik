import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { type ComponentRef, memo, type RefObject } from 'react';
import type { View } from 'react-native';

import { useRenderProbe } from '@/lib/perf/render-probe';

import type { BlockIds } from '../hooks/use-blocks';
import { CardFrame } from './card-frame';
import { SupersetHead } from './superset-head';
import { SupersetMember } from './superset-member';

type Props = {
  /** Its exercises in the order of a round. */
  readonly ids: BlockIds;
  readonly workoutId: string;
  /** Of the first of them in the workout. */
  readonly place: number;
  /** The open exercise, when it is one of these; null: the superset is closed. */
  readonly openId: string | null;
  /** A finger drags it to another place. */
  readonly isLifted: boolean;
  readonly onOpen: (id: string) => void;
  readonly onMenu: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/** Exercises done in turns, in one card with a thick border and a lime edge (requirements 5.6). */
export const SupersetCard = memo(function SupersetCard({
  ids,
  workoutId,
  place,
  openId,
  isLifted,
  onOpen,
  onMenu,
  frame,
}: Props) {
  useRenderProbe('SupersetCard');
  const [firstId = ''] = ids;
  return (
    <CardFrame testID={WORKOUT_TEST_ID.superset(place)} edge="superset" isLifted={isLifted}>
      <SupersetHead firstId={firstId} place={place} onOpen={openId === null ? onOpen : null} />
      {ids.map((id, index) => (
        <SupersetMember
          key={id}
          id={id}
          workoutId={workoutId}
          place={place + index}
          index={index}
          look={openId === null ? 'row' : openId === id ? 'open' : 'beside'}
          overId={ids[index - 1] ?? null}
          isUnderOpen={index > 0 && ids[index - 1] === openId}
          onOpen={onOpen}
          onMenu={onMenu}
          frame={frame}
        />
      ))}
    </CardFrame>
  );
});
