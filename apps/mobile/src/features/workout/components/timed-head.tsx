import type { ReactNode } from 'react';
import { View } from 'react-native';

import { UiText } from '@/components/ui';

import { useIsDeleteInCorner } from '../hooks/use-is-delete-in-corner';

type Props = {
  readonly name: string;
  /** «Удалить», if the set has it. */
  readonly children: ReactNode;
};

/** The top of a set that is timed: its name in the middle; without room for that a line as of an ordinary set. */
export const TimedHead = ({ name, children }: Props) => {
  const isInCorner = useIsDeleteInCorner();
  const label = (
    <UiText size="caption" weight="bold" tone="textSecondary">
      {name}
    </UiText>
  );
  if (isInCorner || children === null) {
    return (
      <>
        {label}
        {children}
      </>
    );
  }
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        alignSelf: 'stretch',
      }}
    >
      {label}
      {children}
    </View>
  );
};
