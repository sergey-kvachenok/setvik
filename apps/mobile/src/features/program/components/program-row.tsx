import { programRowMessage } from '@setvik/shared/i18n';
import { isActiveProgram, PROGRAM_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';
import { View } from 'react-native';

import { ICON, SignBox } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { selectWorkoutIds } from '../lib/read-programs';
import { NamedLine } from './named-line';

type Props = {
  readonly id: string;
  readonly onOpen: (id: string) => void;
  /** «⋯»: opens the program, and its menu. */
  readonly onMenu: (id: string) => void;
};

/** A program in «Мои программы», with ✓ on the active one. */
export const ProgramRow = memo(function ProgramRow({ id, onOpen, onMenu }: Props) {
  const format = useFormatMessage();
  const { colors, layout } = useTheme().theme;
  const workouts = useAppStore((state) => selectWorkoutIds(state, id).length);
  const program = useAppStore(({ programs }) => programs[id]);
  if (program === undefined) return null;
  const { name } = program;
  const isActive = isActiveProgram(program);
  const note = format(programRowMessage(workouts, isActive));
  return (
    <View
      style={{
        flexDirection: 'row',
        borderBottomWidth: layout.hairline,
        borderBottomColor: colors.line,
      }}
    >
      <NamedLine
        testID={PROGRAM_TEST_ID.program(id)}
        accessibilityLabel={`${name}, ${note}`}
        lead={<SignBox sign={ICON.Lines} />}
        name={name}
        note={note}
        mark={isActive ? ICON.Check : null}
        onOpen={() => {
          onOpen(id);
        }}
        menuTestID={PROGRAM_TEST_ID.programMenu(id)}
        onMenu={() => {
          onMenu(id);
        }}
      />
    </View>
  );
});
