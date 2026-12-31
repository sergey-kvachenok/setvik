import { hasWeight, type SetField } from '@setvik/shared/exercise';
import { WORKOUT_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { canBeDone, cardOfSet, editedNumbers, isDone, type SetPlace } from '@setvik/shared/workout';
import type { ComponentRef, ReactNode, RefObject } from 'react';
import { View } from 'react-native';

import { OpenSet, type SetFieldLook } from '@/features/exercise';
import { useAppStore } from '@/lib/store/use-app-store';

import { useSetGestures } from '../hooks/use-set-gestures';
import { selectBegunId } from '../lib/read-workout';
import { BegunReminder } from './begun-reminder';
import { CardWeightStep } from './card-weight-step';
import { DoneButton } from './done-button';

export type Typing = { readonly field: SetField; readonly value: number | null };

type Props = {
  readonly card: WorkoutExercise;
  readonly set: WorkoutSet;
  readonly place: SetPlace;
  /** As the head of it says. */
  readonly title: string;
  readonly looks: readonly SetFieldLook[];
  /** A number of it that is being typed; null: none is. */
  readonly typing: Typing | null;
  readonly onTyping: (typing: Typing | null) => void;
  /** The only set of its card stays. */
  readonly isOnly: boolean;
  /** Why it waits for a timer, in place of «Готово»; null: it does not wait. */
  readonly waitingNote: ReactNode;
  /** Its numbers wait too. */
  readonly isReadOnly: boolean;
  readonly onOpenCard: (id: string) => void;
  /** What the screen brings into view when another set is opened, and when the sets are spread or stacked. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * The open set: its numbers, the weight step of its exercise, and «Готово» once it can be done with them. A
 * done one is corrected: «Сохранить», and no number of it is emptied. While it waits it has no
 * button, and a read-only one is only looked at.
 */
export const CurrentSet = ({
  card,
  set,
  place,
  title,
  looks,
  typing,
  onTyping,
  isOnly,
  waitingNote,
  isReadOnly,
  onOpenCard,
  frame,
}: Props) => {
  const { change, complete, save, remove } = useSetGestures(card, set.id);
  const begunId = useAppStore((state) => selectBegunId(state, card.workoutId, card.id));
  // A number that is being typed counts before it is taken: «Готово» takes it.
  const numbers = typing === null ? set : { ...set, [typing.field]: typing.value };
  const isSaving = isDone(set);
  // As the stored set is: a field that is emptied or typed changes no kind of it.
  const recorded = cardOfSet(card, set);
  return (
    // The edges of the other sets lie in its margins, and a tap there is theirs.
    <View ref={frame} collapsable={false} pointerEvents="box-none">
      <OpenSet
        testID={WORKOUT_TEST_ID.Set}
        set={set}
        title={title}
        looks={looks}
        onChange={({ field }, value) => change(field, value)}
        onTyping={(field, value) => {
          onTyping(value === undefined ? null : { field, value });
        }}
        isRequired={(field) => editedNumbers(recorded, set, { [field]: null }) === null}
        onRemove={isOnly || isReadOnly ? undefined : remove}
        isLocked={isReadOnly}
      >
        {isReadOnly || !hasWeight(card) ? null : <CardWeightStep card={card} />}
        {waitingNote ?? (
          <>
            {begunId === null || isSaving ? null : (
              <BegunReminder id={begunId} onOpen={onOpenCard} />
            )}
            <DoneButton
              isSaving={isSaving}
              isInactive={!canBeDone(recorded, numbers)}
              onPress={() => {
                if (isSaving) save(place);
                else complete();
              }}
            />
          </>
        )}
      </OpenSet>
    </View>
  );
};
