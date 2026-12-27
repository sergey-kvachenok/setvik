import { MESSAGE_KEY, supersetHintMessage, supersetLetter } from '@tally/shared/i18n';
import { type ExerciseType, WORKOUT_TEST_ID } from '@tally/shared/model';
import { useContext } from 'react';
import { View } from 'react-native';

import { AddButton, ICON, ListRow, OneAtATimeContext, Sheet, UiText } from '@/components/ui';
import { TYPE_ICON } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useCardName } from '../hooks/use-card';
import { usePartners } from '../hooks/use-partners';
import { useSupersetGestures } from '../hooks/use-superset-gestures';
import { LetterBox } from './letter-box';

type RowProps = {
  readonly id: string;
  readonly place: number;
  readonly type: ExerciseType;
  /** Of the superset it is in; null: it stands alone. */
  readonly letter: string | null;
  readonly onPress: () => void;
};

const PartnerRow = ({ id, place, type, letter, onPress }: RowProps) => {
  const t = useMessages();
  const name = useCardName(id);
  const note = letter === null ? undefined : t(MESSAGE_KEY.SupersetMember);
  return (
    <ListRow
      testID={WORKOUT_TEST_ID.partner(place)}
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
  readonly workoutId: string;
  readonly cardId: string;
  readonly onClose: () => void;
  /** «+ Из библиотеки»: the sheet of the library comes in the place of this one. */
  readonly onLibrary: (cardId: string) => void;
};

/** «Суперсет с…» (requirements 5.6): the other exercises of the workout, and the way to those of the library. */
export const SupersetSheet = ({ workoutId, cardId, onClose, onLibrary }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { sheet } = useTheme().theme.layout.workout.superset;
  const name = useCardName(cardId);
  const partners = usePartners(cardId);
  const { join } = useSupersetGestures(workoutId);
  // The sheet goes away under the finger: a second fast tap is not for the workout.
  const oneAtATime = useContext(OneAtATimeContext);
  const letters = t(MESSAGE_KEY.SupersetLetters);
  return (
    <Sheet
      testID={WORKOUT_TEST_ID.SupersetSheet}
      closeLabel={t(MESSAGE_KEY.Close)}
      onClose={onClose}
    >
      <UiText size="sheetTitle" weight="heading" heading>
        {format({ key: MESSAGE_KEY.SupersetWithTitle, params: { name } })}
      </UiText>
      <UiText size="caption" tone="textSecondary" style={{ marginBottom: sheet.hintBottom }}>
        {format(supersetHintMessage(letters))}
      </UiText>
      {partners.map(({ id, index, ...partner }) => (
        <PartnerRow
          key={id}
          id={id}
          {...partner}
          letter={index === null ? null : supersetLetter(letters, index)}
          onPress={() => {
            oneAtATime(() => {
              onClose();
              join(cardId, id);
            });
          }}
        />
      ))}
      <View style={{ marginTop: sheet.libraryTop }}>
        <AddButton
          testID={WORKOUT_TEST_ID.SupersetFromLibrary}
          place="list"
          label={t(MESSAGE_KEY.SupersetFromLibrary)}
          onPress={() => {
            onLibrary(cardId);
          }}
        />
      </View>
    </Sheet>
  );
};
