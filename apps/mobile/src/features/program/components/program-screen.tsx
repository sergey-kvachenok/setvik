import { MESSAGE_KEY } from '@tally/shared/i18n';
import { TAB, tabScreenTestId } from '@tally/shared/model';
import { useCallback } from 'react';

import {
  FormScroll,
  OneAtATimeContext,
  Screen,
  takeFocusedField,
  useOneAtATime,
} from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { TAB_TITLE } from '@/lib/navigation/tab-titles';
import { useTheme } from '@/lib/theme/use-theme';

import { useProgramGestures } from '../hooks/use-program-gestures';
import { useShownProgram } from '../hooks/use-shown-program';
import { DeleteProgram } from './delete-program';
import { NoPrograms } from './no-programs';
import { ProgramHead } from './program-head';
import { ProgramList } from './program-list';
import { ProgramMenu } from './program-menu';
import { ProgramWorkouts } from './program-workouts';

/** The tab «Программа» (requirements 6.1): the active program, or another one opened from «Мои программы». */
export const ProgramScreen = () => {
  const t = useMessages();
  const { content } = useTheme().theme.layout;
  const shown = useShownProgram();
  const { program, sheet, open, openSheet, closeSheet } = shown;
  const { create } = useProgramGestures();
  // A second fast tap would make another program, or fall on what came under the finger.
  const oneAtATime = useOneAtATime();
  const show = (...asked: Parameters<typeof openSheet>) => {
    oneAtATime(() => {
      if (takeFocusedField()) openSheet(...asked);
    });
  };
  const createOne = () => {
    oneAtATime(() => {
      closeSheet();
      const id = create();
      if (id === null) return;
      open(id);
      shown.rename(id);
    });
  };
  const openFromList = useCallback(
    (id: string) => {
      oneAtATime(() => {
        closeSheet();
        open(id);
      });
    },
    [oneAtATime, closeSheet, open],
  );
  const menuOf = (id: string) => ({
    label: t(MESSAGE_KEY.MenuOpen),
    onPress: () => {
      show('menu', id);
    },
  });
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen
        testID={tabScreenTestId(TAB.Program)}
        title={t(TAB_TITLE[TAB.Program])}
        {...(program === null ? {} : { menu: menuOf(program.id) })}
      >
        <FormScroll
          // Another program begins at its top.
          key={program?.id}
          contentContainerStyle={{
            paddingTop: content.top,
            paddingHorizontal: content.side,
            paddingBottom: content.bottom,
          }}
        >
          {program === null ? (
            <NoPrograms onCreate={createOne} />
          ) : (
            <>
              <ProgramHead
                program={program}
                isRenaming={shown.isRenaming}
                onRenamed={shown.endRenaming}
                onList={() => {
                  show('list', program.id);
                }}
              />
              <ProgramWorkouts programId={program.id} />
            </>
          )}
        </FormScroll>
      </Screen>
      {sheet?.kind === 'list' ? (
        <ProgramList onClose={closeSheet} onOpen={openFromList} onCreate={createOne} />
      ) : null}
      {sheet?.kind === 'menu' ? (
        <ProgramMenu
          name={sheet.program.name}
          onClose={closeSheet}
          onRename={() => {
            oneAtATime(() => {
              closeSheet();
              shown.rename(sheet.program.id);
            });
          }}
          onCreate={createOne}
          onDelete={() => {
            show('delete', sheet.program.id);
          }}
        />
      ) : null}
      {sheet?.kind === 'delete' ? (
        <DeleteProgram program={sheet.program} onClose={closeSheet} />
      ) : null}
    </OneAtATimeContext>
  );
};
