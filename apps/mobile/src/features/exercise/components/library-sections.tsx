import { hasGroup } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  EXERCISE_NOTE_MAX_LENGTH,
  EXERCISE_TEST_ID,
  groupFieldsOf,
  type GroupKey,
  groupKeyOf,
  NO_GROUP,
} from '@setvik/shared/model';

import { Section, takeFocusedField, TextField } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

import type { ExerciseFormModel } from '../hooks/use-exercise-form';
import { GroupSection } from './group-section';

/** What the library alone keeps of an exercise: its group and its note. */
export const LibrarySections = ({ form }: { readonly form: ExerciseFormModel }) => {
  const t = useMessages();
  const { draft } = form.state;
  const chooseGroup = (group: GroupKey) => {
    if (!takeFocusedField()) return;
    form.edit((now) => ({
      ...now,
      ...(groupKeyOf(now) === group ? NO_GROUP : groupFieldsOf(group)),
    }));
  };
  return (
    <>
      {hasGroup(draft) ? <GroupSection selected={draft} onChoose={chooseGroup} /> : null}
      <Section title={t(MESSAGE_KEY.Note)}>
        <TextField
          testID={EXERCISE_TEST_ID.Note}
          look="note"
          label={t(MESSAGE_KEY.Note)}
          placeholder={t(MESSAGE_KEY.NotePlaceholder)}
          maxLength={EXERCISE_NOTE_MAX_LENGTH}
          value={draft.note ?? ''}
          onChangeText={(note) => {
            form.edit((now) => ({ ...now, note }));
          }}
        />
      </Section>
    </>
  );
};
