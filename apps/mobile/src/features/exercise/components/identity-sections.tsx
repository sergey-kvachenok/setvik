import { isCardio } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  type CardioField,
  EXERCISE_NAME_MAX_LENGTH,
  EXERCISE_TEST_ID,
  type ExerciseType,
} from '@setvik/shared/model';
import { View } from 'react-native';

import { takeFocusedField, TextField } from '@/components/ui';
import { Lookalike } from '@/features/library';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import type { ExerciseFormModel } from '../hooks/use-exercise-form';
import { FieldsSection } from './fields-section';
import { TypeSection } from './type-section';

type Props = {
  readonly form: ExerciseFormModel;
  /** Typing of the name begins at once. */
  readonly isUnnamed: boolean;
};

/** What the exercise is: its name, its type and what cardio records. Only its own form changes it. */
export const IdentitySections = ({ form, isUnnamed }: Props) => {
  const t = useMessages();
  const { lookalike } = useTheme().theme.layout;
  const { draft } = form.state;
  const chooseType = (type: ExerciseType) => {
    if (takeFocusedField()) form.chooseType(type);
  };
  const toggleField = (field: CardioField) => {
    if (takeFocusedField()) form.toggleField(field);
  };
  return (
    <>
      <View style={{ gap: lookalike.top }}>
        <TextField
          testID={EXERCISE_TEST_ID.Name}
          look="title"
          label={t(MESSAGE_KEY.ExerciseName)}
          placeholder={t(MESSAGE_KEY.ExerciseName)}
          maxLength={EXERCISE_NAME_MAX_LENGTH}
          value={draft.name}
          onChangeText={(name) => {
            form.edit((now) => ({ ...now, name }));
          }}
          autoFocus={isUnnamed}
        />
        {form.isNew ? <Lookalike name={draft.name} onPick={form.pickFound} /> : null}
      </View>
      <TypeSection selected={draft.type} onChoose={chooseType} />
      {isCardio(draft) ? <FieldsSection recorded={draft} onToggle={toggleField} /> : null}
    </>
  );
};
