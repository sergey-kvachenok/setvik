import type { ReactNode } from 'react';
import { View } from 'react-native';

import { STEP } from '@/lib/number-entry/step-direction';

import { ICON } from './icon-shapes';
import { PART_TEST_ID } from './part-test-ids';
import { StepperButton } from './stepper-button';
import type { useStepperValue } from './use-stepper-value';

type Props = {
  readonly label: string;
  /** What − and + do, for TalkBack. */
  readonly lessLabel: string;
  readonly moreLabel: string;
  /** The number they change. */
  readonly number: Pick<ReturnType<typeof useStepperValue>, 'step' | 'settle'>;
  readonly gap: number;
  /** Between them. */
  readonly children?: ReactNode;
  readonly testID: string;
};

/** The − and the + of a number, and what stands between them. */
export const StepButtons = ({
  label,
  lessLabel,
  moreLabel,
  number: { step, settle },
  gap,
  children,
  testID,
}: Props) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap, maxWidth: '100%' }}>
    <StepperButton
      testID={PART_TEST_ID.less(testID)}
      icon={ICON.Minus}
      accessibilityLabel={`${label}: ${lessLabel}`}
      onStep={() => {
        step(STEP.Down);
      }}
      onRelease={settle}
    />
    {children}
    <StepperButton
      testID={PART_TEST_ID.more(testID)}
      icon={ICON.Plus}
      accessibilityLabel={`${label}: ${moreLabel}`}
      onStep={() => {
        step(STEP.Up);
      }}
      onRelease={settle}
    />
  </View>
);
