import { levelMessage, MESSAGE_KEY } from '@setvik/shared/i18n';
import {
  ALL_LEVELS,
  PROGRAM_LEVEL,
  PROGRAM_TEST_ID,
  type ProgramLevel,
  type ReadyProgram,
} from '@setvik/shared/model';
import { useCallback, useState } from 'react';
import { View } from 'react-native';

import { type Choice, ChoiceChips, Sheet, useCloseThen } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useProgramGestures } from '../hooks/use-program-gestures';
import { readyProgramsOf } from '../lib/ready-programs';
import { ProgramSheetHead } from './program-sheet-head';
import { ReadyProgramRow } from './ready-program-row';

type Level = ProgramLevel | typeof ALL_LEVELS;

type Props = {
  /** A stable function. */
  readonly onClose: () => void;
  /** A program was taken and is the active one; the sheet is gone by then. A stable function. */
  readonly onTaken?: () => void;
};

/** «Готовые программы» (requirements 6.5), of the first start, of the tab without a program and of «Мои программы». */
export const ReadyPrograms = ({ onClose, onTaken }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { ready } = useTheme().theme.layout.program;
  const { take } = useProgramGestures();
  // «Все» again whenever the sheet opens.
  const [level, setLevel] = useState<Level>(ALL_LEVELS);
  const closeThen = useCloseThen(onClose);
  const takeOne = useCallback(
    (program: ReadyProgram) => {
      closeThen(() => {
        if (take(program)) onTaken?.();
      });
    },
    [closeThen, onTaken, take],
  );
  const choices: readonly Choice<Level>[] = [
    { value: ALL_LEVELS, label: t(MESSAGE_KEY.ReadyProgramsAll) },
    ...Object.values(PROGRAM_LEVEL).map((value) => ({ value, label: format(levelMessage(value)) })),
  ];
  const programs = readyProgramsOf(level === ALL_LEVELS ? null : level);
  return (
    <Sheet testID={PROGRAM_TEST_ID.Ready} closeLabel={t(MESSAGE_KEY.Close)} onClose={onClose}>
      <ProgramSheetHead
        title={t(MESSAGE_KEY.ReadyPrograms)}
        hint={t(MESSAGE_KEY.ReadyProgramsHint)}
      />
      <View style={{ marginBottom: ready.chipsBottom }}>
        <ChoiceChips
          testID={PROGRAM_TEST_ID.ReadyLevel}
          place="section"
          choices={choices}
          selected={level}
          onChoose={setLevel}
        />
      </View>
      {programs.map((program, at) => (
        <ReadyProgramRow
          key={program.slug}
          program={program}
          isLast={at === programs.length - 1}
          onTake={takeOne}
        />
      ))}
    </Sheet>
  );
};
