import type { KeyboardTypeOptions } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { LabelRow } from './label-row';
import { NumberField } from './number-field';
import { StepButtons } from './step-buttons';
import { type StepperRules, useStepperValue } from './use-stepper-value';

type Props = StepperRules & {
  readonly label: string;
  /** What − and + do, for TalkBack. */
  readonly lessLabel: string;
  readonly moreLabel: string;
  readonly keyboardType: KeyboardTypeOptions;
  /** The last row of its group has no line under it. */
  readonly isLast?: boolean;
  readonly testID: string;
};

/** Stands for a number that is not there. */
export const NO_NUMBER = '—';

/** A row "label, −, number, +": the number is stepped, held or typed. */
export const Stepper = ({
  label,
  lessLabel,
  moreLabel,
  keyboardType,
  isLast = false,
  testID,
  ...rules
}: Props) => {
  const { theme } = useTheme();
  const { stepper, hairline } = theme.layout;
  const number = useStepperValue(rules);
  return (
    <LabelRow
      testID={testID}
      label={label}
      labelLeast={stepper.labelLeast}
      style={{ borderBottomWidth: isLast ? 0 : hairline, borderBottomColor: theme.colors.line }}
    >
      <StepButtons
        testID={testID}
        label={label}
        lessLabel={lessLabel}
        moreLabel={moreLabel}
        number={number}
        gap={stepper.gap}
      >
        <NumberField
          testID={`${testID}-field`}
          accessibilityLabel={label}
          value={number.text}
          onChangeText={number.type}
          placeholder={NO_NUMBER}
          onLeave={number.finishTyping}
          keyboardType={keyboardType}
        />
      </StepButtons>
    </LabelRow>
  );
};
