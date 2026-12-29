import type { Program } from '@tally/shared/model';
import { useCallback, useState } from 'react';

import { useOnTab } from '@/lib/navigation/use-on-tab';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectActiveProgram } from '../lib/read-programs';

type ShownProgram = {
  /** The one that was opened, or the active one; null: there is no program. */
  readonly program: Program | null;
  /** Its name is a field. */
  readonly isRenaming: boolean;
  readonly open: (id: string) => void;
  readonly rename: (id: string) => void;
  readonly endRenaming: () => void;
};

/**
 * Which program the tab shows. An opened one stays opened when it is made active and when it is deleted, so
 * «Отменить» brings back what was seen; a tap on a tab returns the screen to the active one (requirements 6.1).
 */
export const useShownProgram = (): ShownProgram => {
  const [openedId, open] = useState<string | null>(null);
  const [renamedId, rename] = useState<string | null>(null);
  const program = useAppStore(
    (state) =>
      (openedId === null ? undefined : state.programs[openedId]) ?? selectActiveProgram(state),
  );
  const endRenaming = useCallback(() => {
    rename(null);
  }, []);
  useOnTab(
    useCallback(() => {
      open(null);
      rename(null);
    }, []),
  );
  const isRenaming = program !== null && renamedId === program.id;
  return { program, isRenaming, open, rename, endRenaming };
};
