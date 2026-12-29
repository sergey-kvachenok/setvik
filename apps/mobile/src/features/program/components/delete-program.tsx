import { MESSAGE_KEY, programDeleteMessage } from '@tally/shared/i18n';
import { type Program, PROGRAM_TEST_ID } from '@tally/shared/model';
import { activeWithout } from '@tally/shared/program';
import { useContext } from 'react';

import { ConfirmSheet, ICON, OneAtATimeContext } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppRows, useAppStore } from '@/lib/store/use-app-store';

import { useProgramGestures } from '../hooks/use-program-gestures';
import { readPrograms, selectWorkoutIds } from '../lib/read-programs';

type Props = {
  readonly program: Program;
  readonly onClose: () => void;
};

/** What is asked before a program is deleted (requirements 6.1): what goes, what stays, and which one becomes active. */
export const DeleteProgram = ({ program: { id, name, isActive }, onClose }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { remove } = useProgramGestures();
  const oneAtATime = useContext(OneAtATimeContext);
  const workouts = useAppStore((state) => selectWorkoutIds(state, id).length);
  const programs = useAppRows(readPrograms);
  const next = isActive ? activeWithout(programs, id) : null;
  const goes = { icon: ICON.Trash, text: format(programDeleteMessage(workouts)) };
  const stays = { icon: ICON.History, text: t(MESSAGE_KEY.ProgramDeleteHistory) };
  const becomesActive = ({ name: other }: Program) => ({
    icon: ICON.Check,
    text: format({ key: MESSAGE_KEY.ProgramDeleteActive, params: { name: other } }),
  });
  return (
    <ConfirmSheet
      testID={PROGRAM_TEST_ID.DeleteSheet}
      title={format({ key: MESSAGE_KEY.DeleteTitle, params: { name } })}
      lines={[goes, stays, ...(next === null ? [] : [becomesActive(next)])]}
      cancelLabel={t(MESSAGE_KEY.Cancel)}
      onCancel={onClose}
      action={{
        label: t(MESSAGE_KEY.Delete),
        isWarning: true,
        onPress: () => {
          oneAtATime(() => {
            onClose();
            remove(id);
          });
        },
      }}
    />
  );
};
