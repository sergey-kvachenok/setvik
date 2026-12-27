import { MESSAGE_KEY } from '@tally/shared/i18n';
import { isStanding, WORKOUT_TEST_ID, type WorkoutExercise } from '@tally/shared/model';
import { View } from 'react-native';

import { ICON, NoteBox, OutlinedButton, Sheet, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useCard, useCardName, useCardNote } from '../hooks/use-card';
import { useMenuGestures } from '../hooks/use-menu-gestures';
import { NumberChoice } from './number-choice';

type Props = {
  readonly cardId: string;
  readonly onClose: () => void;
  /** «Заменить упражнение»: the sheet of the library comes in the place of this one. */
  readonly onReplace: (cardId: string) => void;
};

const Menu = ({
  card,
  onClose,
  onReplace,
}: Omit<Props, 'cardId'> & { readonly card: WorkoutExercise }) => {
  const t = useMessages();
  const { menu } = useTheme().theme.layout.workout;
  const name = useCardName(card.id);
  const note = useCardNote(card.id);
  const { take, editInLibrary, remove } = useMenuGestures(card, onClose);
  return (
    <Sheet testID={WORKOUT_TEST_ID.MenuSheet} closeLabel={t(MESSAGE_KEY.Close)} onClose={onClose}>
      <UiText size="sheetTitle" weight="heading" heading>
        {name}
      </UiText>
      {note === null ? null : (
        <View style={{ marginTop: menu.noteTop }}>
          <NoteBox testID={WORKOUT_TEST_ID.MenuNote} text={note} />
        </View>
      )}
      <NumberChoice card={card} onTake={take} />
      <View style={{ gap: menu.actions.gap }}>
        <OutlinedButton
          testID={WORKOUT_TEST_ID.Replace}
          label={t(MESSAGE_KEY.WorkoutReplace)}
          icon={ICON.Merge}
          onPress={() => {
            onReplace(card.id);
          }}
        />
        <OutlinedButton
          testID={WORKOUT_TEST_ID.EditInLibrary}
          label={t(MESSAGE_KEY.WorkoutEditInLibrary)}
          icon={ICON.Pen}
          onPress={editInLibrary}
        />
        <UiText
          size="caption"
          tone="textSecondary"
          style={{ marginBottom: menu.actions.hintBottom }}
        >
          {t(MESSAGE_KEY.WorkoutEditInLibraryHint)}
        </UiText>
        <OutlinedButton
          testID={WORKOUT_TEST_ID.Remove}
          label={t(MESSAGE_KEY.WorkoutRemove)}
          icon={ICON.Trash}
          tone="warning"
          onPress={remove}
        />
      </View>
    </Sheet>
  );
};

/** «⋯» of an exercise in the running workout (requirements 5.5); nothing once it was taken out of it. */
export const ExerciseMenu = ({ cardId, ...rest }: Props) => {
  const rows = useCard(cardId);
  return rows === undefined || !isStanding(rows.card) ? null : <Menu card={rows.card} {...rest} />;
};
