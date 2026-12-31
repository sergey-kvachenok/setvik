import { MESSAGE_KEY, supersetLetter } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { type ComponentRef, memo, type RefObject } from 'react';
import { View } from 'react-native';

import { EdgeLine } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';

import { useCard, useCardName } from '../hooks/use-card';
import { useCardTimer } from '../hooks/use-card-timer';
import { useStackGestures } from '../hooks/use-stack-gestures';
import { useIsSpread } from '../hooks/workout-ui-store';
import { MemberLine } from './member-line';
import { OpenCard } from './open-card';

/** `row`: its superset is closed; `beside`: another one of it is the open exercise; `open`: it is this one. */
export type MemberLook = 'row' | 'beside' | 'open';

type Props = {
  readonly id: string;
  readonly workoutId: string;
  /** Its place in the workout, for its testIDs, and in the superset, for its letter. */
  readonly place: number;
  readonly index: number;
  readonly look: MemberLook;
  /** The exercise over it in the superset, and whether that is the open one; null: it is the first. */
  readonly overId: string | null;
  readonly isUnderOpen: boolean;
  readonly onOpen: (id: string) => void;
  readonly onMenu: (id: string) => void;
  /** Of the open set. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * An exercise of a superset (requirements 5.6). In an open one the exercise whose turn it is looks as any open
 * one; another is a line that spreads its sets out where it stands, and the open set stays in sight.
 */
export const SupersetMember = memo(function SupersetMember({
  id,
  workoutId,
  place,
  index,
  look,
  overId,
  isUnderOpen,
  onOpen,
  onMenu,
  frame,
}: Props) {
  useRenderProbe('SupersetMember');
  const t = useMessages();
  const rows = useCard(id);
  const name = useCardName(id);
  const { timedId, timerKey } = useCardTimer(id, look === 'open');
  const isSpread = useIsSpread(id);
  const isUnderSpread = useIsSpread(overId);
  const { spread } = useStackGestures({ id, workoutId });
  if (rows === undefined) return null;
  const { card, sets } = rows;
  const letter = supersetLetter(t(MESSAGE_KEY.SupersetLetters), index);
  const isOpen = look === 'open';
  if (!isOpen && !(look === 'beside' && isSpread)) {
    return (
      <MemberLine
        place={place}
        letter={letter}
        name={name}
        card={card}
        sets={sets}
        isSpreadable={look === 'beside'}
        timerKey={timerKey}
        onPress={() => {
          if (look === 'beside') spread();
          else onOpen(id);
        }}
      />
    );
  }
  return (
    <View testID={EXERCISE_LIST_TEST_ID.card(place)} importantForAccessibility="no">
      {/* A line over it says where the sets of the one before end. */}
      {isUnderOpen || isUnderSpread ? <EdgeLine look="dashed" color="line" /> : null}
      <OpenCard
        place={place}
        name={name}
        card={card}
        sets={sets}
        member={{ letter, isOpen }}
        timedId={timedId}
        onOpenCard={onOpen}
        onMenu={onMenu}
        frame={frame}
      />
    </View>
  );
});
