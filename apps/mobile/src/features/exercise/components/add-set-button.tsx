import { hasRoomForSet } from '@setvik/shared/exercise';
import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_SETS_MAX } from '@setvik/shared/model';
import { View } from 'react-native';

import { type AddAction, AddButtons, PART_TEST_ID, useIsReadOnly } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import type { ListedSet } from '../lib/set-fields';

type Props = {
  /** The sets over it, and the place of the open one. */
  readonly sets: readonly ListedSet[];
  readonly open: number;
  /** What else may be added, by a button beside it; null: nothing. */
  readonly beside?: AddAction | null;
  readonly onPress: () => void;
  /** Of the list of the sets. */
  readonly testID: string;
};

/** «+ Подход» under the list of the sets, inactive once there are as many as there may be, and what stands beside it. */
export const AddSetButton = ({ sets, open, beside = null, onPress, testID }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const isReadOnly = useIsReadOnly();
  const { add: around, open: openSet } = useTheme().theme.layout.setList;
  if (isReadOnly) return null;
  const hasRoom = hasRoomForSet(sets);
  // The margin under the open set is part of the space over the button, but not over two of them.
  const isInMargin = beside === null && open === sets.length - 1;
  const add: AddAction = {
    testID: PART_TEST_ID.add(testID),
    label: t(MESSAGE_KEY.SetAdd),
    accessibilityLabel: t(MESSAGE_KEY.SetAddLabel),
    reason: hasRoom
      ? null
      : format({ key: MESSAGE_KEY.SetsLimit, params: { max: EXERCISE_SETS_MAX } }),
    onPress,
  };
  const actions = beside === null ? [add] : [add, beside];
  const hasReason = actions.some(({ reason = null }) => reason !== null);
  return (
    <View
      style={{
        paddingTop: around.top - (isInMargin ? openSet.vertical : 0),
        paddingBottom: hasReason ? around.hintBottom : around.bottom,
      }}
    >
      <AddButtons place="card" actions={actions} />
    </View>
  );
};
