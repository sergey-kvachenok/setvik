import { hasSides } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { isStanding, WORKOUT_TEST_ID, type WorkoutExercise } from '@setvik/shared/model';
import { View } from 'react-native';

import { NoteBox } from '@/components/ui';
import { ExerciseMenuSheet } from '@/features/exercise-list';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useCard, useCardName, useCardNote } from '../hooks/use-card';
import { useMenuGestures } from '../hooks/use-menu-gestures';
import { readSuperset } from '../lib/read-workout';
import { NumberChoice } from './number-choice';
import { SidesChoice } from './sides-choice';

type Props = {
  readonly cardId: string;
  readonly onClose: () => void;
  /** «Заменить упражнение»: the sheet of the library comes in the place of this one. */
  readonly onReplace: (cardId: string) => void;
  /** «Суперсет с…»: the exercises it may be done in turns with, in the place of this one. */
  readonly onSuperset: (cardId: string) => void;
};

const Menu = ({
  card,
  onClose,
  onReplace,
  onSuperset,
}: Omit<Props, 'cardId'> & { readonly card: WorkoutExercise }) => {
  const t = useMessages();
  const { menu } = useTheme().theme.layout.workout;
  const name = useCardName(card.id);
  const note = useCardNote(card.id);
  const { take, chooseSides, editInLibrary, leave, remove } = useMenuGestures(card, onClose);
  const isInSuperset = useAppStore((state) => readSuperset(state, card.id).length > 0);
  return (
    <ExerciseMenuSheet
      name={name}
      isInSuperset={isInSuperset}
      hint={t(MESSAGE_KEY.WorkoutEditInLibraryHint)}
      onClose={onClose}
      onSuperset={() => {
        onSuperset(card.id);
      }}
      onLeave={leave}
      onReplace={() => {
        onReplace(card.id);
      }}
      onEditInLibrary={editInLibrary}
      onRemove={remove}
    >
      {note === null ? null : (
        <View style={{ marginTop: menu.noteTop }}>
          <NoteBox testID={WORKOUT_TEST_ID.MenuNote} text={note} />
        </View>
      )}
      <NumberChoice card={card} onTake={take} />
      {hasSides(card) ? <SidesChoice selected={card.sides} onChoose={chooseSides} /> : null}
    </ExerciseMenuSheet>
  );
};

/** «⋯» of an exercise in the running workout (requirements 5.5); nothing once it was taken out of it. */
export const ExerciseMenu = ({ cardId, ...rest }: Props) => {
  const rows = useCard(cardId);
  return rows === undefined || !isStanding(rows.card) ? null : <Menu card={rows.card} {...rest} />;
};
