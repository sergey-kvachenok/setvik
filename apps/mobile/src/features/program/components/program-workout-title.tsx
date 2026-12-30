import { MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  PROGRAM_NAME_MAX_LENGTH,
  PROGRAM_TEST_ID,
  type ProgramWorkout,
} from '@setvik/shared/model';
import { useState } from 'react';

import { TapArea, TitleField, typeStyle, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useProgramGestures } from '../hooks/use-program-gestures';

type Props = {
  readonly workout: ProgramWorkout;
  /** It was just added: its name is a field at once. */
  readonly isNew: boolean;
};

/** The name of a program workout in the heading; a tap makes it a field in its place (requirements 6.2). */
export const ProgramWorkoutTitle = ({ workout: { id, name }, isNew }: Props) => {
  const t = useMessages();
  const { type } = useTheme().theme;
  const [isTyped, setTyped] = useState(isNew);
  const { renameWorkout } = useProgramGestures();
  if (isTyped)
    return (
      <TitleField
        testID={PROGRAM_TEST_ID.WorkoutNameField}
        label={t(MESSAGE_KEY.ProgramWorkoutName)}
        initial={name}
        maxLength={PROGRAM_NAME_MAX_LENGTH}
        size="innerTitle"
        onTyped={(typed) => {
          const isTaken = renameWorkout(id, typed);
          setTyped(false);
          return isTaken;
        }}
      />
    );
  return (
    <TapArea
      testID={PROGRAM_TEST_ID.WorkoutName}
      // The heading of the screen, which Android keeps apart from what takes a tap: TalkBack offers both.
      accessibilityRole="header"
      accessibilityLabel={`${name}. ${t(MESSAGE_KEY.Rename)}`}
      onPress={() => {
        setTyped(true);
      }}
      drawnHeight={typeStyle(type.innerTitle).lineHeight}
    >
      <UiText size="innerTitle" weight="heading">
        {name}
      </UiText>
    </TapArea>
  );
};
