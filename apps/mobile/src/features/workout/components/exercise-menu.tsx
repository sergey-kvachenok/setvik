import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise } from '@tally/shared/model';
import { View } from 'react-native';

import { ICON, NoteBox, OutlinedButton, Sheet, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useCard, useCardName, useCardNote } from '../hooks/use-card';
import { useMenuGestures } from '../hooks/use-menu-gestures';
import { NumberChoice } from './number-choice';

type Props = { readonly cardId: string; readonly onClose: () => void };

const Menu = ({ card, onClose }: Pick<Props, 'onClose'> & { readonly card: WorkoutExercise }) => {
  const t = useMessages();
  const { menu } = useTheme().theme.layout.workout;
  const name = useCardName(card.id);
  const note = useCardNote(card.id);
  const { take, remove } = useMenuGestures(card, onClose);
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

/** «⋯» of an exercise in the running workout (requirements 5.5); nothing once the workout has it no more. */
export const ExerciseMenu = ({ cardId, onClose }: Props) => {
  const rows = useCard(cardId);
  return rows === undefined ? null : <Menu card={rows.card} onClose={onClose} />;
};
