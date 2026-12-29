import { MESSAGE_KEY } from '@tally/shared/i18n';
import { TAB, tabScreenTestId } from '@tally/shared/model';
import { useState } from 'react';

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

type OverProgram = 'menu' | 'list' | 'delete' | null;

/** The tab «Программа» (requirements 6.1): the active program, or another one opened from «Мои программы». */
export const ProgramScreen = () => {
  const t = useMessages();
  const { content } = useTheme().theme.layout;
  const shown = useShownProgram();
  const { program } = shown;
  const [over, setOver] = useState<OverProgram>(null);
  const { create } = useProgramGestures();
  // A second fast tap would make another program, or fall on what came under the finger.
  const oneAtATime = useOneAtATime();
  const show = (next: OverProgram) => {
    oneAtATime(() => {
      if (takeFocusedField()) setOver(next);
    });
  };
  const close = () => {
    setOver(null);
  };
  const createOne = () => {
    oneAtATime(() => {
      close();
      const id = create();
      if (id === null) return;
      shown.open(id);
      shown.rename(id);
    });
  };
  const menu = {
    label: t(MESSAGE_KEY.MenuOpen),
    onPress: () => {
      show('menu');
    },
  };
  return (
    <OneAtATimeContext value={oneAtATime}>
      <Screen
        testID={tabScreenTestId(TAB.Program)}
        title={t(TAB_TITLE[TAB.Program])}
        {...(program === null ? {} : { menu })}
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
                  show('list');
                }}
              />
              <ProgramWorkouts programId={program.id} />
            </>
          )}
        </FormScroll>
      </Screen>
      {over === 'list' && program !== null ? (
        <ProgramList
          onClose={close}
          onOpen={(id) => {
            oneAtATime(() => {
              close();
              shown.open(id);
            });
          }}
          onCreate={createOne}
        />
      ) : null}
      {over === 'menu' && program !== null ? (
        <ProgramMenu
          name={program.name}
          onClose={close}
          onRename={() => {
            oneAtATime(() => {
              close();
              shown.rename(program.id);
            });
          }}
          onCreate={createOne}
          onDelete={() => {
            show('delete');
          }}
        />
      ) : null}
      {over === 'delete' && program !== null ? (
        <DeleteProgram program={program} onClose={close} />
      ) : null}
    </OneAtATimeContext>
  );
};
