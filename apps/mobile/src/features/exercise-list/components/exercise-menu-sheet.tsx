import { MESSAGE_KEY } from '@tally/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@tally/shared/model';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { ICON, OutlinedButton, Sheet, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** Of the exercise. */
  readonly name: string;
  readonly isInSuperset: boolean;
  /** What stands under «Изменить в библиотеке». */
  readonly hint: string;
  /** Between the name and the actions. */
  readonly children?: ReactNode;
  readonly onClose: () => void;
  readonly onSuperset: () => void;
  readonly onLeave: () => void;
  readonly onReplace: () => void;
  readonly onEditInLibrary: () => void;
  readonly onRemove: () => void;
};

/** «⋯» of an exercise in a list, of the running workout or of a program (requirements 5.5, 6.2). */
export const ExerciseMenuSheet = ({
  name,
  isInSuperset,
  hint,
  children,
  onClose,
  onSuperset,
  onLeave,
  onReplace,
  onEditInLibrary,
  onRemove,
}: Props) => {
  const t = useMessages();
  const { menu } = useTheme().theme.layout.workout;
  return (
    <Sheet
      testID={EXERCISE_LIST_TEST_ID.MenuSheet}
      closeLabel={t(MESSAGE_KEY.Close)}
      onClose={onClose}
    >
      <UiText size="sheetTitle" weight="heading" heading>
        {name}
      </UiText>
      {children}
      <View
        style={{ gap: menu.actions.gap, marginTop: children === undefined ? menu.actions.top : 0 }}
      >
        <OutlinedButton
          testID={EXERCISE_LIST_TEST_ID.SupersetWith}
          label={t(MESSAGE_KEY.SupersetWith)}
          icon={ICON.Link}
          onPress={onSuperset}
        />
        {isInSuperset ? (
          <OutlinedButton
            testID={EXERCISE_LIST_TEST_ID.SupersetLeave}
            label={t(MESSAGE_KEY.SupersetLeave)}
            icon={ICON.Unlink}
            onPress={onLeave}
          />
        ) : null}
        <OutlinedButton
          testID={EXERCISE_LIST_TEST_ID.Replace}
          label={t(MESSAGE_KEY.WorkoutReplace)}
          icon={ICON.Merge}
          onPress={onReplace}
        />
        <OutlinedButton
          testID={EXERCISE_LIST_TEST_ID.EditInLibrary}
          label={t(MESSAGE_KEY.WorkoutEditInLibrary)}
          icon={ICON.Pen}
          onPress={onEditInLibrary}
        />
        <UiText
          size="caption"
          tone="textSecondary"
          style={{ marginBottom: menu.actions.hintBottom }}
        >
          {hint}
        </UiText>
        <OutlinedButton
          testID={EXERCISE_LIST_TEST_ID.Remove}
          label={t(MESSAGE_KEY.WorkoutRemove)}
          icon={ICON.Trash}
          tone="warning"
          onPress={onRemove}
        />
      </View>
    </Sheet>
  );
};
