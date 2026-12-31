import type { SetPlace } from '@setvik/shared/workout';
import { Fragment, type ReactNode } from 'react';
import { View } from 'react-native';

import { PART_TEST_ID, UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

import { useNameInUnit } from '../hooks/use-name-in-unit';
import { plannedPlace } from '../lib/planned-place';
import { columnsOf, haveSides, type ListedSet, type SetFieldLook } from '../lib/set-fields';
import { SetColumns } from './set-columns';
import { SetRow } from './set-row';

type Props<S extends ListedSet> = {
  readonly sets: readonly S[];
  /** The numbers of a set, in the order of the columns; the same list for every set of its kind. */
  readonly looksOf: (set: S) => readonly SetFieldLook[];
  /** The index of the open set; none has it when no set is open. */
  readonly open: number;
  readonly isDone?: (set: S) => boolean;
  /** Its place among those of its kind, where there are warm-ups too; without it they are of a plan. */
  readonly placeOf?: (set: S) => Pick<SetPlace, 'isWarmUp' | 'number'> | null;
  readonly onOpen: (index: number) => void;
  /** The open set, in its place among the rows. */
  readonly children: ReactNode;
  readonly testID: string;
};

/** The sets of an exercise one under another: the names of the columns, and a row for each but the open one. */
export const SetList = <S extends ListedSet>({
  sets,
  looksOf,
  open,
  isDone = () => false,
  placeOf = () => null,
  onOpen,
  children,
  testID,
}: Props<S>) => {
  const nameIn = useNameInUnit();
  const { setList } = useTheme().theme.layout;
  const columnName = (text: string) => (
    <UiText size="column" weight="bold" tone="textSecondary">
      {text}
    </UiText>
  );
  const columns = columnsOf(sets.map(looksOf));
  return (
    <View testID={testID}>
      <SetColumns
        minHeight={setList.headMinHeight}
        first={columnName('#')}
        cells={columns.map(({ column, unit }) => columnName(nameIn(column, unit)))}
      />
      {sets.map((set, index) => {
        const { isWarmUp, number } = placeOf(set) ?? plannedPlace(index);
        const looks = looksOf(set);
        return index === open ? (
          // Another set is another gesture: nothing typed or held goes over to it.
          <Fragment key={set.id}>{children}</Fragment>
        ) : (
          <SetRow
            key={set.id}
            testID={PART_TEST_ID.row(testID, index)}
            set={set}
            index={index}
            isWarmUp={isWarmUp}
            number={number}
            looks={looks}
            areSidesJoined={haveSides(looks) && !haveSides(columns)}
            isDone={isDone(set)}
            onOpen={onOpen}
          />
        );
      })}
    </View>
  );
};
