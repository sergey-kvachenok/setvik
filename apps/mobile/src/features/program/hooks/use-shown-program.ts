import { type Program, TAB } from '@setvik/shared/model';
import { useCallback, useState } from 'react';

import { useOnOtherTab } from '@/lib/navigation/use-on-other-tab';
import { useAppStore } from '@/lib/store/use-app-store';

import { selectActiveProgram } from '../lib/read-programs';

type SheetKind = 'menu' | 'list' | 'delete';

type ShownProgram = {
  /** The one that was opened, or the active one; null: there is no program. */
  readonly program: Program | null;
  /** Its name is a field. */
  readonly isRenaming: boolean;
  /** What is open over the tab, with the program it was opened for, whichever one the tab shows. */
  readonly sheet: { readonly kind: SheetKind; readonly program: Program } | null;
  readonly open: (id: string) => void;
  readonly rename: (id: string) => void;
  readonly endRenaming: () => void;
  readonly openSheet: (kind: SheetKind, programId: string) => void;
  readonly closeSheet: () => void;
};

/**
 * Which program the tab shows, and what is open over it. An opened one stays opened when it is made active and
 * when it is deleted, so «Отменить» brings back what was seen; another tab returns the screen to the active one
 * (requirements 6.1) and closes the sheet, which was about the one before. A workout opened from it does not.
 */
export const useShownProgram = (): ShownProgram => {
  const [openedId, open] = useState<string | null>(null);
  const [renamedId, rename] = useState<string | null>(null);
  const [over, setOver] = useState<{ kind: SheetKind; programId: string } | null>(null);
  const program = useAppStore(
    (state) =>
      (openedId === null ? undefined : state.programs[openedId]) ?? selectActiveProgram(state),
  );
  const about = useAppStore(({ programs }) =>
    over === null ? undefined : programs[over.programId],
  );
  const endRenaming = useCallback(() => {
    rename(null);
  }, []);
  const openSheet = useCallback((kind: SheetKind, programId: string) => {
    setOver({ kind, programId });
  }, []);
  const closeSheet = useCallback(() => {
    setOver(null);
  }, []);
  useOnOtherTab(
    TAB.Program,
    useCallback(() => {
      open(null);
      rename(null);
      setOver(null);
    }, []),
  );
  const isRenaming = program !== null && renamedId === program.id;
  const sheet = over === null || about === undefined ? null : { kind: over.kind, program: about };
  return { program, isRenaming, sheet, open, rename, endRenaming, openSheet, closeSheet };
};
