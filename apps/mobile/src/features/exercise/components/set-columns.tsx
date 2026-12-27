import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly first: ReactNode;
  /** One per number of a set. */
  readonly cells: readonly ReactNode[];
  readonly minHeight: number;
  /** In the room at the end. */
  readonly end?: ReactNode;
};

/** A line of the list of sets: the set's number, its numbers in equal columns, and the room at the end. */
export const SetColumns = ({ first, cells, minHeight, end }: Props) => {
  const { setList } = useTheme().theme.layout;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight }}>
      {/* With a large font the number of a set may need more, and is not broken for it. */}
      <View style={{ minWidth: setList.first }}>{first}</View>
      {cells.map((cell, index) => (
        <View
          key={index}
          style={{ flex: 1, alignItems: 'center', paddingHorizontal: setList.apart }}
        >
          {cell}
        </View>
      ))}
      <View style={{ width: setList.end, alignItems: 'center' }}>{end}</View>
    </View>
  );
};
