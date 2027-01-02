import { hasRoomForSet, isOnlySet } from '@setvik/shared/exercise';
import type { PlannedSet, SetValues } from '@setvik/shared/model';
import { useCallback } from 'react';
import { View } from 'react-native';

import { PART_TEST_ID, takeFocusedField, useIsReadOnly } from '@/components/ui';
import { useSetTitle } from '../hooks/use-set-title';
import { plannedPlace } from '../lib/planned-place';
import type { PlannedFieldLook } from '../lib/set-fields';
import { AddSetButton } from './add-set-button';
import { OpenSet } from './open-set';
import { SetList } from './set-list';

type Props = {
  readonly sets: readonly PlannedSet[];
  /** The numbers of each set, in the order of the columns. */
  readonly looks: readonly PlannedFieldLook[];
  /** The index of the open set. */
  readonly open: number;
  readonly onOpen: (index: number) => void;
  readonly onChange: (index: number, values: Partial<SetValues>) => void;
  readonly onAdd: () => void;
  readonly onRemove: (index: number) => void;
  readonly testID: string;
};

/**
 * The list of planned sets (requirements 4.6 «Подходы»), one of them open, and «+ Подход». What a change
 * does to the other sets is the caller's.
 */
export const SetEditor = ({
  sets,
  looks,
  open,
  onOpen,
  onChange,
  onAdd,
  onRemove,
  testID,
}: Props) => {
  const isReadOnly = useIsReadOnly();
  const titleOf = useSetTitle();
  const openRow = useCallback(
    (index: number) => {
      if (takeFocusedField()) onOpen(index);
    },
    [onOpen],
  );
  const openSet = sets[open];
  return (
    <View>
      <SetList testID={testID} sets={sets} looksOf={() => looks} open={open} onOpen={openRow}>
        {openSet === undefined ? null : (
          <OpenSet
            testID={PART_TEST_ID.open(testID)}
            set={openSet}
            title={titleOf(plannedPlace(open), false)}
            looks={looks}
            onChange={(look, value) => {
              onChange(open, look.valuesOf(value));
              return true;
            }}
            onRemove={
              isOnlySet(sets) || isReadOnly
                ? undefined
                : () => {
                    if (takeFocusedField()) onRemove(open);
                  }
            }
          />
        )}
      </SetList>
      <AddSetButton
        testID={testID}
        hasRoom={hasRoomForSet(sets)}
        isUnderOpen={open === sets.length - 1}
        onPress={() => {
          if (takeFocusedField()) onAdd();
        }}
      />
    </View>
  );
};
