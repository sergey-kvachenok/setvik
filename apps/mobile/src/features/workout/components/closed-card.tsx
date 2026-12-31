import { type MessageKey, setsDoneMessage } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { isCardDone } from '@setvik/shared/workout';

import { SignBox, TapArea } from '@/components/ui';
import { RowFrame } from '@/features/exercise-list';
import { TYPE_ICON } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { progressOf } from '../lib/read-workout';
import { NameAndDots } from './name-and-dots';

type Props = {
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  readonly isLifted: boolean;
  /** What TalkBack says of its timer; null: none runs. */
  readonly timerKey: MessageKey | null;
  readonly onPress: () => void;
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
};

/** An exercise that is not open, as a row: its sign, its name and how far it is; one that is finished is muted. */
export const ClosedCard = ({ name, card, sets, isLifted, timerKey, onPress, place }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { closed } = useTheme().theme.layout.workout;
  const isFinished = isCardDone(sets);
  const said = `${name}, ${format(setsDoneMessage(progressOf(sets)))}`;
  return (
    <RowFrame place={place} isLifted={isLifted} isTimed={timerKey !== null}>
      <TapArea
        testID={EXERCISE_LIST_TEST_ID.card(place)}
        accessibilityLabel={timerKey === null ? said : `${said}, ${t(timerKey)}`}
        onPress={onPress}
        style={{
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: closed.gap,
          minHeight: closed.minHeight,
          paddingVertical: closed.vertical,
          paddingRight: closed.side,
        }}
      >
        <SignBox sign={isFinished ? 'done' : TYPE_ICON[card.type]} />
        <NameAndDots name={name} card={card} sets={sets} />
      </TapArea>
    </RowFrame>
  );
};
