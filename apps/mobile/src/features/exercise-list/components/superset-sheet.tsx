import { MESSAGE_KEY, supersetHintMessage, supersetLetter } from '@tally/shared/i18n';
import { type ExerciseType, EXERCISE_LIST_TEST_ID } from '@tally/shared/model';
import { useContext } from 'react';
import { View } from 'react-native';

import { AddButton, ICON, ListRow, OneAtATimeContext, Sheet, UiText } from '@/components/ui';
import { TYPE_ICON } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useExerciseName } from '../hooks/use-exercise-name';
import { LetterBox } from './letter-box';

/** An exercise of the list that another one may join. */
export type ListedPartner = {
  readonly id: string;
  /** What the library lists its exercise under. */
  readonly exerciseKey: string | null;
  /** Its place in the list. */
  readonly place: number;
  readonly type: ExerciseType;
  /** Its place in the superset it is in, for its letter; null: it stands alone. */
  readonly index: number | null;
};

type RowProps = {
  readonly partner: ListedPartner;
  readonly onPress: () => void;
};

const PartnerRow = ({ partner: { exerciseKey, place, type, index }, onPress }: RowProps) => {
  const t = useMessages();
  const name = useExerciseName(exerciseKey);
  const letter = index === null ? null : supersetLetter(t(MESSAGE_KEY.SupersetLetters), index);
  const note = letter === null ? undefined : t(MESSAGE_KEY.SupersetMember);
  return (
    <ListRow
      testID={EXERCISE_LIST_TEST_ID.partner(place)}
      sign={letter === null ? TYPE_ICON[type] : <LetterBox letter={letter} />}
      title={name}
      note={note}
      accessibilityLabel={letter === null ? name : `${letter}. ${name}, ${note}`}
      end={ICON.Plus}
      isLast={false}
      onPress={onPress}
    />
  );
};

type Props = {
  /** What the library lists the exercise under that the sheet is of. */
  readonly exerciseKey: string | null;
  readonly partners: readonly ListedPartner[];
  readonly onClose: () => void;
  readonly onJoin: (partnerId: string) => void;
  /** «+ Из библиотеки»: the sheet of the library comes in the place of this one. */
  readonly onLibrary: () => void;
};

/** «Суперсет с…» (requirements 5.6): the other exercises of the list, and the way to those of the library. */
export const SupersetSheet = ({ exerciseKey, partners, onClose, onJoin, onLibrary }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { sheet } = useTheme().theme.layout.workout.superset;
  const name = useExerciseName(exerciseKey);
  // The sheet goes away under the finger: a second fast tap is not for the list.
  const oneAtATime = useContext(OneAtATimeContext);
  return (
    <Sheet
      testID={EXERCISE_LIST_TEST_ID.SupersetSheet}
      closeLabel={t(MESSAGE_KEY.Close)}
      onClose={onClose}
    >
      <UiText size="sheetTitle" weight="heading" heading>
        {format({ key: MESSAGE_KEY.SupersetWithTitle, params: { name } })}
      </UiText>
      <UiText size="caption" tone="textSecondary" style={{ marginBottom: sheet.hintBottom }}>
        {format(supersetHintMessage(t(MESSAGE_KEY.SupersetLetters)))}
      </UiText>
      {partners.map((partner) => (
        <PartnerRow
          key={partner.id}
          partner={partner}
          onPress={() => {
            oneAtATime(() => {
              onClose();
              onJoin(partner.id);
            });
          }}
        />
      ))}
      <View style={{ marginTop: sheet.libraryTop }}>
        <AddButton
          testID={EXERCISE_LIST_TEST_ID.SupersetFromLibrary}
          place="list"
          label={t(MESSAGE_KEY.SupersetFromLibrary)}
          onPress={onLibrary}
        />
      </View>
    </Sheet>
  );
};
