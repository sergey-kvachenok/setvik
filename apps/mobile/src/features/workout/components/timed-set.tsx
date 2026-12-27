import { MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@tally/shared/model';
import { canBeStarted, timedRunOf } from '@tally/shared/workout';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import { NumberStepper } from '@/components/number-stepper';
import { TallNumberStepper } from '@/components/tall-number-stepper';
import { ActionPill, ICON } from '@/components/ui';
import {
  DeleteSet,
  OpenFrame,
  type SetFieldLook,
  useNameInUnit,
  useSetTitle,
} from '@/features/exercise';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useIsDeleteInCorner } from '../hooks/use-is-delete-in-corner';
import { useRunGestures } from '../hooks/use-run-gestures';
import { useSetGestures } from '../hooks/use-set-gestures';
import { selectTimerOfSet } from '../lib/read-workout';
import { RunningTime } from './running-time';
import { TimedHead } from './timed-head';
import { TimerModeSwitch } from './timer-mode-switch';

type Props = {
  readonly card: WorkoutExercise;
  readonly set: WorkoutSet;
  readonly index: number;
  /** How many sets the card has; the only one stays. */
  readonly count: number;
  readonly looks: readonly SetFieldLook[];
  /** As that of CurrentSet. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * The open set of an exercise with a time, until it is done (requirements 5.4): its time, big, with «Старт», and
 * while it runs with «Стоп»; what the timer does at 0; and the other numbers of cardio as rows. Once done it is
 * an ordinary one (CurrentSet).
 */
export const TimedSet = ({ card, set, index, count, looks, frame }: Props) => {
  const t = useMessages();
  const titleOf = useSetTitle();
  const nameIn = useNameInUnit();
  const { change, remove } = useSetGestures(card, set.id);
  const { start, stop } = useRunGestures(card.id, set.id);
  const run = timedRunOf(
    useAppStore((state) => selectTimerOfSet(state, set.id)),
    set,
    card,
  );
  const isInCorner = useIsDeleteInCorner();
  const { timed } = useTheme().theme.layout.workout;
  const title = titleOf(index, false);
  const { top, right } = timed.remove;
  // It stays while the set runs: a tap then says to stop the set first.
  const deletes =
    count === 1 ? null : (
      <DeleteSet
        testID={WORKOUT_TEST_ID.Set}
        title={title}
        onPress={remove}
        // At the right also where a large font moves it to a line of its own.
        style={isInCorner ? { position: 'absolute', top, right } : { marginLeft: 'auto' }}
      />
    );
  return (
    <View ref={frame} collapsable={false} pointerEvents="box-none">
      <OpenFrame
        testID={WORKOUT_TEST_ID.Set}
        style={{
          alignItems: 'center',
          gap: timed.gap,
          paddingVertical: timed.vertical,
          paddingHorizontal: timed.side,
        }}
      >
        {run === null ? (
          <TimedHead name={title}>{deletes}</TimedHead>
        ) : (
          <RunningTime run={run} number={index + 1} count={count}>
            {deletes}
          </RunningTime>
        )}
        {run === null ? (
          looks
            .filter(({ field }) => field === 'timeSec')
            .map(({ field, label, unit, rules }) => (
              <TallNumberStepper
                key={field}
                testID={`${WORKOUT_TEST_ID.Set}-${field}`}
                label={nameIn(label, unit)}
                rules={rules}
                value={set[field]}
                onChange={(value) => change(field, value)}
              >
                <ActionPill
                  testID={WORKOUT_TEST_ID.StartTimer}
                  icon={ICON.Play}
                  label={t(MESSAGE_KEY.TimerStart)}
                  accessibilityLabel={`${t(MESSAGE_KEY.TimerStart)}: ${title}`}
                  look="accentSecondary"
                  isInactive={!canBeStarted(set)}
                  onPress={start}
                />
              </TallNumberStepper>
            ))
        ) : (
          <ActionPill
            testID={WORKOUT_TEST_ID.StopTimer}
            icon={ICON.Stop}
            label={t(MESSAGE_KEY.TimerStop)}
            accessibilityLabel={`${t(MESSAGE_KEY.TimerStop)}: ${title}`}
            look="accent"
            onPress={stop}
          />
        )}
        <TimerModeSwitch card={card} />
        {looks
          .filter(({ field }) => field !== 'timeSec')
          .map(({ field, label, unit, rules }) => (
            <View key={field} style={{ alignSelf: 'stretch' }}>
              <NumberStepper
                testID={`${WORKOUT_TEST_ID.Set}-${field}`}
                label={nameIn(label, unit)}
                rules={rules}
                value={set[field]}
                onChange={(value) => change(field, value)}
                isLast
              />
            </View>
          ))}
      </OpenFrame>
    </View>
  );
};
