import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { FittedNumber } from './fitted-number';
import { StepButtons } from './step-buttons';
import { type StepperRules, useStepperValue } from './use-stepper-value';

type Props = StepperRules & {
  readonly label: string;
  /** What − and + do, for TalkBack. */
  readonly lessLabel: string;
  readonly moreLabel: string;
  /** Stands for a number that is not there. */
  readonly empty: string;
  /** Between the − and the +. */
  readonly children?: ReactNode;
  readonly testID: string;
};

/** A big number over its − and +: it is stepped or held, never typed. */
export const TallStepper = ({
  label,
  lessLabel,
  moreLabel,
  empty,
  children,
  testID,
  ...rules
}: Props) => {
  const { tallGap } = useTheme().theme.layout.stepper;
  const number = useStepperValue(rules);
  const text = number.text === '' ? empty : number.text;
  return (
    <>
      <View
        testID={testID}
        accessible
        accessibilityLabel={`${label}: ${text}`}
        style={{ alignSelf: 'stretch' }}
      >
        <FittedNumber text={text} tone="text" size="timer" weight="numbers" />
      </View>
      <StepButtons
        testID={testID}
        label={label}
        lessLabel={lessLabel}
        moreLabel={moreLabel}
        number={number}
        gap={tallGap}
      >
        {children}
      </StepButtons>
    </>
  );
};
