import { type MessageKey, setsDoneMessage } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@setvik/shared/model';
import { unitsOfCard } from '@setvik/shared/workout';
import { View } from 'react-native';

import { TapArea } from '@/components/ui';
import { useSetLooks } from '@/features/exercise';
import { LetterBox } from '@/features/exercise-list';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useSetsSaid } from '../hooks/use-sets-said';
import { progressOf } from '../lib/read-workout';
import { FoldArrow } from './fold-arrow';
import { NameAndDots } from './name-and-dots';
import { SetsInLine } from './sets-in-line';

type Props = {
  /** Its place in the workout, for its testIDs. */
  readonly place: number;
  readonly letter: string;
  readonly name: string;
  readonly card: WorkoutExercise;
  readonly sets: readonly WorkoutSet[];
  /** Its superset is open: the line has its sets too, and a tap spreads them out. */
  readonly isSpreadable: boolean;
  /** What TalkBack says of its timer; null: none runs. */
  readonly timerKey: MessageKey | null;
  readonly onPress: () => void;
};

/** An exercise of a superset as one row: its letter, its name and how far it is; grey once it is finished. */
export const MemberLine = ({
  place,
  letter,
  name,
  card,
  sets,
  isSpreadable,
  timerKey,
  onPress,
}: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const saidOf = useSetsSaid();
  const { line } = useTheme().theme.layout.workout.superset;
  const looks = useSetLooks(card, unitsOfCard(card));
  const said = [
    `${letter}. ${name}`,
    format(setsDoneMessage(progressOf(sets))),
    ...(timerKey === null ? [] : [t(timerKey)]),
  ].join(', ');
  return (
    <TapArea
      testID={EXERCISE_LIST_TEST_ID.card(place)}
      accessibilityLabel={isSpreadable ? `${said}. ${saidOf(sets, looks)}` : said}
      {...(isSpreadable && { accessibilityState: { expanded: false } })}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: line.gap,
        minHeight: line.minHeight,
        paddingVertical: line.vertical,
        paddingRight: line.right,
        paddingLeft: line.left,
      }}
    >
      <LetterBox letter={letter} />
      <NameAndDots name={name} card={card} sets={sets}>
        {isSpreadable ? (
          <View style={{ flexDirection: 'row' }}>
            <SetsInLine sets={sets} looks={looks} />
          </View>
        ) : null}
      </NameAndDots>
      {isSpreadable ? <FoldArrow isOpen={false} tone="text" /> : null}
    </TapArea>
  );
};
