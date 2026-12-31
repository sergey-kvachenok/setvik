import { MESSAGE_KEY, programCircleMessage } from '@setvik/shared/i18n';
import {
  isActiveProgram,
  type Program,
  PROGRAM_NAME_MAX_LENGTH,
  PROGRAM_TEST_ID,
} from '@setvik/shared/model';
import { StyleSheet, View } from 'react-native';

import { Icon, ICON, TapArea, TitleField, typeStyle, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useProgramGestures } from '../hooks/use-program-gestures';
import { selectProgramCount, selectWorkoutIds } from '../lib/read-programs';
import { InactiveNote } from './inactive-note';

type Props = {
  readonly program: Program;
  /** Its name is a field: «Переименовать», or a new program. */
  readonly isRenaming: boolean;
  readonly onRenamed: () => void;
  /** A tap on the name: «Мои программы». */
  readonly onList: () => void;
};

/** What stands over the workouts of a program (requirements 6.1): its name, how many there are, and whether it is active. */
export const ProgramHead = ({ program, isRenaming, onRenamed, onList }: Props) => {
  const { id, name } = program;
  const t = useMessages();
  const format = useFormatMessage();
  const { colors, layout, type } = useTheme().theme;
  const { head } = layout.program;
  const { rename } = useProgramGestures();
  const workouts = useAppStore((state) => selectWorkoutIds(state, id).length);
  const others = useAppStore(selectProgramCount) - 1;
  return (
    <View style={{ gap: head.gap, paddingHorizontal: head.side, paddingBottom: head.bottom }}>
      {isRenaming ? (
        <TitleField
          key={id}
          testID={PROGRAM_TEST_ID.NameField}
          label={t(MESSAGE_KEY.ProgramName)}
          initial={name}
          maxLength={PROGRAM_NAME_MAX_LENGTH}
          onTyped={(typed) => {
            const isTaken = rename(id, typed);
            onRenamed();
            return isTaken;
          }}
        />
      ) : (
        <TapArea
          testID={PROGRAM_TEST_ID.Name}
          accessibilityLabel={`${name}. ${t(MESSAGE_KEY.ProgramsMine)}`}
          onPress={onList}
          drawnHeight={typeStyle(type.title).lineHeight}
          style={[styles.name, { gap: head.nameGap }]}
        >
          <UiText size="title" weight="heading" style={styles.words}>
            {name}
          </UiText>
          <View style={{ marginTop: head.arrowTop }}>
            <Icon name={ICON.Unfold} color={colors.text} />
          </View>
        </TapArea>
      )}
      <UiText testID={PROGRAM_TEST_ID.Circle} size="caption" tone="textSecondary">
        {format(programCircleMessage(workouts, others))}
      </UiText>
      {isActiveProgram(program) ? null : <InactiveNote id={id} />}
    </View>
  );
};

const styles = StyleSheet.create({
  name: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  // A word longer than the line breaks.
  words: { flexShrink: 1, minWidth: 0 },
});
