import { WORKOUT_TEST_ID, type WorkoutExercise, type WorkoutSet } from '@tally/shared/model';
import type { ComponentRef, RefObject } from 'react';
import { View } from 'react-native';

import { NumberStepper } from '@/components/number-stepper';
import { TallNumberStepper } from '@/components/tall-number-stepper';
import { UiText } from '@/components/ui';
import { OpenFrame, type SetFieldLook, useNameInUnit, useSetTitle } from '@/features/exercise';
import { useTheme } from '@/lib/theme/use-theme';

import { useSetGestures } from '../hooks/use-set-gestures';
import { TimerModeSwitch } from './timer-mode-switch';

type Props = {
  readonly card: WorkoutExercise;
  readonly set: WorkoutSet;
  readonly index: number;
  readonly looks: readonly SetFieldLook[];
  /** As that of CurrentSet. */
  readonly frame: RefObject<ComponentRef<typeof View> | null>;
};

/**
 * The open set of an exercise with a time, until it is done (requirements 5.4): its time, big, what the timer
 * does at 0, and the other numbers of cardio as rows. Once done it is an ordinary one (CurrentSet).
 */
export const TimedSet = ({ card, set, index, looks, frame }: Props) => {
  const titleOf = useSetTitle();
  const nameIn = useNameInUnit();
  const { change } = useSetGestures(card, set.id);
  const { timed } = useTheme().theme.layout.workout;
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
        <UiText size="caption" weight="bold" tone="textSecondary">
          {titleOf(index, false)}
        </UiText>
        {looks
          .filter(({ field }) => field === 'timeSec')
          .map(({ field, label, unit, rules }) => (
            <TallNumberStepper
              key={field}
              testID={`${WORKOUT_TEST_ID.Set}-${field}`}
              label={nameIn(label, unit)}
              rules={rules}
              value={set[field]}
              onChange={(value) => change(field, value)}
            />
          ))}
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
