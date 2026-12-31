import {
  finishDoneMessage,
  finishLeftMessage,
  finishRunningMessage,
  MESSAGE_KEY,
} from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';
import { useContext } from 'react';

import { ConfirmSheet, ICON, OneAtATimeContext, useCloseThen } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';
import { useAppStore } from '@/lib/store/use-app-store';

import { readWorkoutProgress, selectIsOfProgram } from '../lib/read-workout';

type Props = {
  /** The time a set that still runs is recorded with, in seconds; null: none is. */
  readonly leftSec: number | null;
  readonly onCancel: () => void;
  /** The sheet is gone by then. */
  readonly onFinish: () => void;
};

/**
 * What will happen to the workout, as it is now: a set may end by its timer under the sheet (requirements 5.5). Its
 * «Завершить» may come under the finger that opened it: a second fast tap answers nothing.
 */
export const FinishSheet = ({ leftSec, onCancel, onFinish }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const oneAtATime = useContext(OneAtATimeContext);
  const closeThen = useCloseThen(onCancel);
  const done = useAppStore((state) => readWorkoutProgress(state).done) + (leftSec === null ? 0 : 1);
  const count = useAppStore((state) => readWorkoutProgress(state).count);
  const isOfProgram = useAppStore(selectIsOfProgram);
  const left = finishLeftMessage({ done, count });
  return (
    <ConfirmSheet
      testID={WORKOUT_TEST_ID.FinishSheet}
      title={t(MESSAGE_KEY.WorkoutFinishTitle)}
      lines={[
        { icon: ICON.Check, text: format(finishDoneMessage({ done, count })) },
        ...(left === null ? [] : [{ icon: ICON.Close, text: format(left) }]),
        ...(leftSec === null
          ? []
          : [
              {
                icon: ICON.Stopwatch,
                text: format(finishRunningMessage(formatMinutesSeconds(leftSec))),
              },
            ]),
        {
          icon: ICON.History,
          text: t(
            isOfProgram ? MESSAGE_KEY.WorkoutFinishNextTime : MESSAGE_KEY.WorkoutFinishHistory,
          ),
        },
      ]}
      cancelLabel={t(MESSAGE_KEY.Cancel)}
      onCancel={() => {
        oneAtATime(onCancel);
      }}
      action={{
        label: t(MESSAGE_KEY.Finish),
        onPress: () => {
          closeThen(onFinish);
        },
      }}
    />
  );
};
