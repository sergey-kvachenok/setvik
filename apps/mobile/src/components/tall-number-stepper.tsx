import type { ReactNode } from 'react';

import { TallStepper } from '@/components/ui';
import { useLocale } from '@/lib/i18n/use-messages';

import { type NumberEntry, useNumberEntry } from './use-number-entry';

type Props = Omit<NumberEntry, 'onTyping' | 'isRequired'> & {
  readonly label: string;
  /** Between the − and the +. */
  readonly children?: ReactNode;
  readonly testID: string;
};

/** A big number over its − and + by its rules; one that is not there is shown as 0. */
export const TallNumberStepper = ({ label, children, testID, ...entry }: Props) => {
  const locale = useLocale();
  return (
    <TallStepper
      testID={testID}
      label={label}
      empty={entry.rules.kind.format(locale, 0)}
      {...useNumberEntry(entry)}
    >
      {children}
    </TallStepper>
  );
};
