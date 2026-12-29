import { MESSAGE_KEY } from '@tally/shared/i18n';
import { PROGRAM_TEST_ID, type ProgramWorkout } from '@tally/shared/model';
import { useContext } from 'react';
import { View } from 'react-native';

import { ICON, OneAtATimeContext, OutlinedButton, Sheet, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useProgramGestures } from '../hooks/use-program-gestures';

type Props = {
  readonly workout: ProgramWorkout;
  /** It is the only one of its program: it is not deleted, so there is no line of it. */
  readonly isOnly: boolean;
  readonly onClose: () => void;
};

/** «⋯» of a program workout (requirements 6.2). Each says what it did, with «Отменить». */
export const ProgramWorkoutMenu = ({ workout: { id, name, isNext }, isOnly, onClose }: Props) => {
  const t = useMessages();
  const { menu } = useTheme().theme.layout.program;
  const { makeNext, removeWorkout } = useProgramGestures();
  const oneAtATime = useContext(OneAtATimeContext);
  const closing = (act: (id: string) => boolean) => () => {
    oneAtATime(() => {
      onClose();
      act(id);
    });
  };
  return (
    <Sheet testID={PROGRAM_TEST_ID.WorkoutMenu} closeLabel={t(MESSAGE_KEY.Close)} onClose={onClose}>
      <UiText size="sheetTitle" weight="heading" heading>
        {name}
      </UiText>
      <View style={{ gap: menu.gap, marginTop: menu.top }}>
        {isNext ? null : (
          <OutlinedButton
            testID={PROGRAM_TEST_ID.MakeNext}
            label={t(MESSAGE_KEY.ProgramWorkoutMakeNext)}
            icon={ICON.Clock}
            onPress={closing(makeNext)}
          />
        )}
        {isOnly ? null : (
          <OutlinedButton
            testID={PROGRAM_TEST_ID.DeleteWorkout}
            label={t(MESSAGE_KEY.ProgramWorkoutDelete)}
            icon={ICON.Trash}
            tone="warning"
            onPress={closing(removeWorkout)}
          />
        )}
      </View>
    </Sheet>
  );
};
