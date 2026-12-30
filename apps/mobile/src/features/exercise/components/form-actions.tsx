import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_TEST_ID } from '@setvik/shared/model';

import { ICON, OutlinedButton } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';

import type { ExerciseFormModel } from '../hooks/use-exercise-form';
import type { OpenedForm } from '../lib/exercise-draft';
import { DeleteButton } from './delete-button';
import { HistoryAction } from './history-action';

type Props = {
  readonly opened: OpenedForm;
  readonly form: ExerciseFormModel;
};

/** Under the form: the history of the exercise, and what else than a save may be done with it; each only when it may. */
export const FormActions = ({ opened: { origin, draft }, form }: Props) => {
  const t = useMessages();
  const { takeLibrary, reset, archive, remove } = form;
  return (
    <>
      {origin.kind === 'own' || origin.kind === 'catalog' ? (
        <HistoryAction workouts={origin.workouts} />
      ) : null}
      {takeLibrary === null ? null : (
        <OutlinedButton
          testID={EXERCISE_TEST_ID.TakeLibrary}
          label={t(MESSAGE_KEY.ExerciseTakeLibrary)}
          icon={ICON.Restore}
          onPress={takeLibrary}
        />
      )}
      {reset === null ? null : (
        <OutlinedButton
          testID={EXERCISE_TEST_ID.Reset}
          label={t(MESSAGE_KEY.ResetEdits)}
          icon={ICON.Restore}
          onPress={reset}
        />
      )}
      {archive === null ? null : (
        <OutlinedButton
          testID={EXERCISE_TEST_ID.Archive}
          label={t(MESSAGE_KEY.ExerciseArchive)}
          icon={ICON.Box}
          tone="warning"
          onPress={archive}
        />
      )}
      {remove === null ? null : <DeleteButton id={draft.id} name={draft.name} onDelete={remove} />}
    </>
  );
};
