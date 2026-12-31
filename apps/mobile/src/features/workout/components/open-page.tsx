import { hasTime } from '@setvik/shared/exercise';
import { setOfCountMessage } from '@setvik/shared/i18n';
import type { WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import {
  isDone,
  isOnlyWorkingSet,
  isSetHeldUp,
  isSetLocked,
  setPlaceOf,
} from '@setvik/shared/workout';
import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

import { type SetFieldLook, useSetTitle } from '@/features/exercise';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectIsLocked, selectRestingSetId, selectRunningSet } from '../lib/read-workout';
import { CurrentSet, type Typing } from './current-set';
import { LockedNote } from './locked-note';
import { LockedSetNote } from './locked-set-note';
import { RestingNote } from './resting-note';
import { TimedSet } from './timed-set';

type Props = {
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** The open one. */
  readonly set: WorkoutSet;
  /** Of this set, in the kind it is recorded in. */
  readonly looks: readonly SetFieldLook[];
  /** As those of CurrentSet. */
  readonly typing: Typing | null;
  readonly onTyping: (typing: Typing | null) => void;
  readonly isInSuperset: boolean;
  /** The exercise whose timer runs; null: none does. */
  readonly timedId: string | null;
  readonly onOpenCard: (id: string) => void;
  /** Opens a set of the card, by its place. */
  readonly onOpenSet: (at: number) => void;
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/** The open set of the open exercise: what is done with it now, or why it waits. */
export const OpenPage = ({
  card,
  sets,
  set,
  looks,
  typing,
  onTyping,
  isInSuperset,
  timedId,
  onOpenCard,
  onOpenSet,
  frame,
}: Props) => {
  const format = useFormatMessage();
  const titleOf = useSetTitle();
  const running = useAppStore(selectRunningSet);
  const restingSetId = useAppStore(selectRestingSetId);
  const isLocked = useAppStore((state) => selectIsLocked(state, card.id));
  const place = setPlaceOf(sets, set.id);
  if (place === null) return null;
  const isReadOnly = isLocked || isSetLocked(set, running);
  // One of the same superset may be prepared while another one runs, and done once that is over.
  const isWaiting = isReadOnly || (!isDone(set) && isSetHeldUp(set.id, running?.id ?? null));
  const runningAt = sets.findIndex(({ id }) => id === running?.id);
  const waitingNote =
    !isWaiting || timedId === null ? null : restingSetId !== null ? (
      <RestingNote card={card} restingId={timedId} setId={restingSetId} onOpen={onOpenCard} />
    ) : timedId !== card.id ? (
      <LockedNote timedId={timedId} onOpen={onOpenCard} />
    ) : (
      <LockedSetNote
        number={runningAt + 1}
        onOpen={() => {
          onOpenSet(runningAt);
        }}
      />
    );
  // In a superset the exercises go in turns, so it says how far it is in its own (requirements 5.6).
  const title = isInSuperset ? format(setOfCountMessage(place)) : titleOf(place, false);
  if (hasTime(card) && !isDone(set) && waitingNote === null)
    return (
      <TimedSet
        key={set.id}
        card={card}
        set={set}
        place={place}
        title={title}
        looks={looks}
        frame={frame}
      />
    );
  return (
    // Another set is another gesture: nothing typed or held goes over to it.
    <CurrentSet
      key={set.id}
      card={card}
      set={set}
      place={place}
      title={title}
      looks={looks}
      typing={typing}
      onTyping={onTyping}
      isOnly={isOnlyWorkingSet(sets, set)}
      waitingNote={waitingNote}
      isReadOnly={isReadOnly}
      onOpenCard={onOpenCard}
      frame={frame}
    />
  );
};
