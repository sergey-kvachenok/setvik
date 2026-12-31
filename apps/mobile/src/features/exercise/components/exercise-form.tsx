import type { InArchive } from '@setvik/shared/exercise';
import { MESSAGE_KEY, type MessageRef } from '@setvik/shared/i18n';
import { APP_ROUTES, EXERCISE_TEST_ID, isBlank, TAB } from '@setvik/shared/model';
import { router } from 'expo-router';
import { Keyboard } from 'react-native';

import { Footer, FormScroll, ICON, PrimaryButton, ReadOnly, Screen, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { type ExerciseFormModel, useExerciseForm } from '../hooks/use-exercise-form';
import type { OpenedForm } from '../lib/exercise-draft';
import { ArchivedHint } from './archived-hint';
import { FormActions } from './form-actions';
import { IdentitySections } from './identity-sections';
import { LibrarySections } from './library-sections';
import { TrainingSections } from './training-sections';

/** Back to where the form was opened from, or to `home` when nothing is under it; nothing is saved. */
const close = (home: string): void => {
  Keyboard.dismiss();
  if (router.canGoBack()) router.back();
  else router.replace(home);
};

const titleOf = (
  { workoutName, isNew }: ExerciseFormModel,
  inArchive: InArchive | null,
): MessageRef => {
  if (workoutName !== null) {
    return { key: MESSAGE_KEY.ExerciseInProgram, params: { workout: workoutName } };
  }
  if (inArchive !== null) return { key: MESSAGE_KEY.ExerciseArchived };
  return { key: isNew ? MESSAGE_KEY.ExerciseNew : MESSAGE_KEY.ExerciseEdit };
};

type Props = {
  readonly opened: OpenedForm;
  /** With what the exercise is in the archive: the form is only looked at then. */
  readonly inArchive: InArchive | null;
};

/**
 * The form of a new exercise, of the user's own one and of one of the catalog (requirements 4.6, 4.7); of one in the
 * archive to look at (4.9); of one of a program, whose name and what the library alone keeps are not changed there
 * (6.3).
 */
export const ExerciseForm = ({ opened, inArchive }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { top, side, bottom, gap } = useTheme().theme.layout.content;
  const form = useExerciseForm(opened, inArchive);
  const { draft } = form.state;
  const isOfLibrary = form.workoutName === null;
  const goBack = () => {
    close(opened.returnTo ?? APP_ROUTES.tab(TAB.Library));
  };
  return (
    <Screen
      testID={EXERCISE_TEST_ID.Screen}
      title={format(titleOf(form, inArchive))}
      back={{ label: t(MESSAGE_KEY.Close), icon: ICON.Close, onPress: goBack }}
    >
      <FormScroll
        contentContainerStyle={{
          gap,
          paddingTop: top,
          paddingHorizontal: side,
          paddingBottom: bottom,
        }}
        footer={
          <Footer>
            {inArchive === null ? (
              <PrimaryButton
                testID={EXERCISE_TEST_ID.Save}
                label={t(form.isNew ? MESSAGE_KEY.Create : MESSAGE_KEY.Save)}
                isInactive={isBlank(draft.name)}
                onPress={form.save}
              />
            ) : (
              <PrimaryButton
                testID={EXERCISE_TEST_ID.Return}
                label={t(
                  inArchive.kind === 'group' ? MESSAGE_KEY.GroupReturn : MESSAGE_KEY.ExerciseReturn,
                )}
                onPress={form.bringBack}
              />
            )}
          </Footer>
        }
      >
        {inArchive === null ? null : <ArchivedHint inArchive={inArchive} />}
        <ReadOnly isReadOnly={inArchive !== null}>
          {isOfLibrary ? (
            <IdentitySections form={form} isUnnamed={opened.draft.name === ''} />
          ) : (
            <UiText testID={EXERCISE_TEST_ID.Name} size="formName" weight="heading" heading>
              {draft.name}
            </UiText>
          )}
          <TrainingSections form={form} />
          {isOfLibrary ? <LibrarySections form={form} /> : null}
        </ReadOnly>
        <FormActions opened={opened} form={form} />
      </FormScroll>
    </Screen>
  );
};
