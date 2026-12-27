import { Stepper } from '@/components/ui';

import { type NumberEntry, useNumberEntry } from './use-number-entry';

type Props = NumberEntry & {
  readonly label: string;
  /** The last row of its group has no line under it. */
  readonly isLast?: boolean;
  readonly testID: string;
};

/** A row "label, −, number, +" by the rules of its number; a refused text is said and changes nothing. */
export const NumberStepper = ({ label, isLast = false, testID, ...entry }: Props) => (
  <Stepper
    testID={testID}
    label={label}
    keyboardType={entry.rules.kind.keyboardType}
    isLast={isLast}
    {...useNumberEntry(entry)}
  />
);
