import { leavesProgramsMessage, leavesWorkoutMessage, MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_TEST_ID } from '@setvik/shared/model';
import { useRef, useState } from 'react';

import { ConfirmSheet, ICON, OutlinedButton, dropFocusedField } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { selectDoneInRunning } from '@/lib/store/selectors';
import { useAppStore } from '@/lib/store/use-app-store';

import { useProgramsWith } from '../hooks/use-programs-with';

type Props = {
  /** Of the user's own exercise. */
  readonly id: string;
  /** The name the exercise is stored under. */
  readonly name: string;
  /** False when it could not be deleted: the form stays. */
  readonly onDelete: () => boolean;
};

/** «Удалить упражнение» and the sheet that says what will happen (requirements 4.7). */
export const DeleteButton = ({ id, name, onDelete }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const doneInWorkout = useAppStore((state) => selectDoneInRunning(state, id));
  const leavesPrograms = leavesProgramsMessage(useProgramsWith(id));
  const [isAsking, setAsking] = useState(false);
  /** Takes what was being typed when the sheet came: into the form that stays, or with its message. */
  const takeTyped = useRef<() => boolean>(() => true);
  return (
    <>
      <OutlinedButton
        testID={EXERCISE_TEST_ID.Delete}
        label={t(MESSAGE_KEY.ExerciseDelete)}
        icon={ICON.Trash}
        tone="warning"
        onPress={() => {
          takeTyped.current = dropFocusedField();
          setAsking(true);
        }}
      />
      {isAsking ? (
        <ConfirmSheet
          testID={EXERCISE_TEST_ID.DeleteSheet}
          title={format({ key: MESSAGE_KEY.DeleteTitle, params: { name } })}
          lines={[
            { icon: ICON.Trash, text: t(MESSAGE_KEY.ExerciseDeleteForever) },
            ...(leavesPrograms === null
              ? []
              : [{ icon: ICON.Lines, text: format(leavesPrograms) }]),
            ...(doneInWorkout === null
              ? []
              : [{ icon: ICON.Clock, text: format(leavesWorkoutMessage(doneInWorkout)) }]),
            ...(doneInWorkout !== null && doneInWorkout > 0
              ? []
              : [{ icon: ICON.History, text: t(MESSAGE_KEY.ExerciseDeleteHistory) }]),
          ]}
          cancelLabel={t(MESSAGE_KEY.Cancel)}
          onCancel={() => {
            setAsking(false);
            takeTyped.current();
          }}
          action={{
            label: t(MESSAGE_KEY.Delete),
            isWarning: true,
            onPress: () => {
              setAsking(false);
              if (!onDelete()) takeTyped.current();
            },
          }}
        />
      ) : null}
    </>
  );
};
